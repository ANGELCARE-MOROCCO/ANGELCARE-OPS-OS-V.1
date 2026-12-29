import crypto from "node:crypto"
import { socialDb, nowIso } from "@/lib/social-command/db"
import { fetchGatewayAsset } from "@/lib/social-command/storage"
import { completeMediaAsset, verifyExistingMedia } from "@/lib/social-command/repository"
import { canonicalCollectionName, collectionMatchesFormat, isMediaUuid, parseMediaCampaignPlacement, type MediaPlacementFormat } from "@/lib/social-command/media-placement-contract"
import type { SocialCommandActor } from "@/lib/social-command/auth"

export type MediaPlacementResult = { id: string; filename: string; ok: boolean; primaryCampaignId?: string | null; collectionIds?: string[]; error?: string }
type NativeCollection = { id: string; name: string; campaign_id: string | null; status: string }
function deterministicId(campaignId: string, format?: MediaPlacementFormat) {
  const h=crypto.createHash("sha256").update(`ac-social-command-collection/v1/${campaignId}/${format || "general"}`).digest("hex")
  return `${h.slice(0,8)}-${h.slice(8,12)}-5${h.slice(13,16)}-8${h.slice(17,20)}-${h.slice(20,32)}`
}
const normalized = (name: string) => name.normalize("NFKC").trim().toLowerCase().replace(/\s+/g," ")
function pickCollection(rows: NativeCollection[], title: string, format?: MediaPlacementFormat) {
  const exact = normalized(canonicalCollectionName(title, format))
  const exactRows = rows.filter(c => normalized(c.name) === exact || (!format && normalized(c.name) === normalized(title)))
  // An exact canonical name takes priority; never repurpose an archived or ambiguous destination.
  const canonical = exactRows.filter(c => normalized(c.name) === exact)
  const candidates = canonical.length ? canonical : exactRows.length ? exactRows : format ? rows.filter(c => collectionMatchesFormat(c.name, format)) : []
  if (candidates.length > 1) throw new Error("MEDIA_ASSIGN_AMBIGUOUS_COLLECTION")
  if (candidates[0] && candidates[0].status !== "active") throw new Error("MEDIA_ASSIGN_COLLECTION_NOT_ACTIVE")
  return candidates[0] || null
}
export const missingMediaRpc = (error: any) => error?.code === "PGRST202" || error?.code === "42883"

async function ensureCollection(campaign: {id:string;title:string}, format: MediaPlacementFormat | undefined, actor: SocialCommandActor, canCreate: boolean) {
  const db=await socialDb()
  const read=async()=>{
    const {data,error}=await db.from("social_command_media_collections").select("id,name,campaign_id,status").eq("campaign_id",campaign.id)
    if(error)throw error
    return (data||[]) as NativeCollection[]
  }
  const existing=pickCollection(await read(),campaign.title,format)
  if(existing)return existing.id
  if(!canCreate)throw new Error("MEDIA_ASSIGN_COLLECTION_CREATION_PERMISSION_DENIED")
  const id=deterministicId(campaign.id,format)
  const name=canonicalCollectionName(campaign.title,format)
  if(name.length>180)throw new Error("MEDIA_ASSIGN_COLLECTION_NAME_TOO_LONG")
  const now=nowIso()
  const {error}=await db.from("social_command_media_collections").upsert({
    id,name,description:"",status:"active",campaign_id:campaign.id,sort_order:0,created_by:actor.id,created_at:now,updated_at:now
  },{onConflict:"id",ignoreDuplicates:true})
  if(error)throw error
  const created=pickCollection(await read(),campaign.title,format)
  if(!created)throw new Error("MEDIA_ASSIGN_COLLECTION_NOT_FOUND")
  return created.id
}
async function appendPlacement(id:string, collectionIds:string[], primaryCampaignId:string, actor:SocialCommandActor) {
  const db=await socialDb()
  const {data,error}=await db.rpc("ac_sc_media_assign_r8",{p_asset_id:id,p_collection_ids:collectionIds,p_primary_campaign:primaryCampaignId,p_actor:actor.id})
  if(!error) {
    const result=Array.isArray(data)?data[0]:data
    if(!result||result.id!==id)throw new Error("MEDIA_ASSIGN_INVALID_RECEIPT")
    return result.primary_campaign_id as string|null
  }
  if(!missingMediaRpc(error))throw error
  // Compatibility path prior to applying the optional atomic RPC migration.
  // Add-only, unique links, primary CAS, no deletions; retry is safe if interrupted.
  const {data:current,error:read}=await db.from("social_command_media_assets").select("id,status,lifecycle_status,campaign_id").eq("id",id).maybeSingle()
  if(read||!current||current.status!=="ready"||(current.lifecycle_status||"active")!=="active")throw new Error("MEDIA_ASSIGN_ASSET_NOT_READY")
  const {error:links}=await db.from("social_command_media_collection_items").upsert(collectionIds.map(collection_id=>({asset_id:id,collection_id,sort_order:0})),{onConflict:"asset_id,collection_id",ignoreDuplicates:true})
  if(links)throw links
  if(!current.campaign_id) {
    const {error:primary}=await db.from("social_command_media_assets").update({campaign_id:primaryCampaignId,updated_at:nowIso(),updated_by:actor.id}).eq("id",id).eq("status","ready").is("campaign_id",null).or("lifecycle_status.eq.active,lifecycle_status.is.null")
    if(primary)throw primary
  }
  const {data:receipt,error:receiptError}=await db.from("social_command_media_assets").select("id,campaign_id,status,lifecycle_status").eq("id",id).maybeSingle()
  if(receiptError||!receipt||receipt.status!=="ready"||(receipt.lifecycle_status||"active")!=="active")throw new Error("MEDIA_ASSIGN_ASSET_STATE_CHANGED_RETRY")
  return receipt.campaign_id as string|null
}

const errorText=(e:unknown)=>e instanceof Error?e.message:typeof (e as any)?.message==="string"?(e as any).message:"MEDIA_ASSIGN_FAILED"
async function parallel<T,R>(items:T[],fn:(item:T)=>Promise<R>) {
  const result:R[]=[]
  let cursor=0
  await Promise.all(Array.from({length:Math.min(4,items.length)},async()=>{while(cursor<items.length){const i=cursor++;result[i]=await fn(items[i])}}))
  return result
}
function idsFrom(input:Record<string,unknown>){
  if(!Array.isArray(input.assetIds)||!input.assetIds.length||input.assetIds.length>40||input.assetIds.some(id=>!isMediaUuid(id)))throw new Error("MEDIA_ASSIGN_INVALID_BATCH")
  return [...new Set(input.assetIds as string[])]
}
async function verifyBatch(ids:string[]){
  const db=await socialDb()
  const {data,error}=await db.from("social_command_media_assets").select("*").in("id",ids)
  if(error)throw error
  const map=new Map((data||[]).map((row:any)=>[row.id,row]))
  return parallel(ids,async id=>{
    const asset:any=map.get(id)
    const filename=asset?.original_filename||id
    try {
      if(!asset||(asset.lifecycle_status||"active")!=="active"||asset.storage_provider!=="windows_node"||!["ready","queued","uploading","stored","inspecting","failed"].includes(asset.status))throw new Error("MEDIA_ASSIGN_ASSET_NOT_ELIGIBLE")
      const gateway=await fetchGatewayAsset(id)
      if(asset.status==="ready")await verifyExistingMedia(asset,gateway)
      else await completeMediaAsset(id,gateway)
      return {id,filename,ok:true} as MediaPlacementResult
    } catch(e) {return {id,filename,ok:false,error:errorText(e)} as MediaPlacementResult}
  })
}

export async function verifyMediaBatch(input:Record<string,unknown>){
  const results=await verifyBatch(idsFrom(input))
  return {results,ok:results.filter(r=>r.ok).length,failed:results.filter(r=>!r.ok).length}
}
export async function assignMediaCampaigns(input:Record<string,unknown>,actor:SocialCommandActor, canCreate:boolean){
  const ids=idsFrom(input),placement=parseMediaCampaignPlacement(input)
  const db=await socialDb()
  const {data,error}=await db.from("social_command_campaigns").select("id,title,status").in("id",placement.targets.map(t=>t.campaignId))
  if(error)throw error
  const campaigns=new Map((data||[]).map((c:any)=>[c.id,c]))
  if(placement.targets.some(t=>!campaigns.has(t.campaignId)||(campaigns.get(t.campaignId) as any).status==="archived"))throw new Error("MEDIA_ASSIGN_INVALID_CAMPAIGN")
  const verified=await verifyBatch(ids)
  const eligible=verified.filter(r=>r.ok)
  if(!eligible.length)return {results:verified,ok:0,failed:verified.length}
  const targets=new Set<string>()
  for(const spec of placement.targets){
    const campaign=campaigns.get(spec.campaignId) as {id:string;title:string}
    if(!spec.formats.length)targets.add(await ensureCollection(campaign,undefined,actor,canCreate))
    else for(const format of spec.formats)targets.add(await ensureCollection(campaign,format,actor,canCreate))
  }
  const collectionIds=[...targets]
  const results=await parallel(verified,async result=>{
    if(!result.ok)return result
    try{
      const primaryCampaignId=await appendPlacement(result.id,collectionIds,placement.primaryCampaignId,actor)
      return {...result,primaryCampaignId,collectionIds}
    }catch(e){return {...result,ok:false,error:errorText(e)}}
  })
  return {results,ok:results.filter(r=>r.ok).length,failed:results.filter(r=>!r.ok).length}
}
