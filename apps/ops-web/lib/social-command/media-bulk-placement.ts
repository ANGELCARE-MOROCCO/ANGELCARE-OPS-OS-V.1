import crypto from "node:crypto"
import { socialDb, nowIso } from "@/lib/social-command/db"
import { recoverNativeMediaAsset } from "@/lib/social-command/repository"
import { canonicalCollectionName, collectionFormat, isMediaUuid, parseMediaCampaignPlacement, type MediaPlacementFormat } from "@/lib/social-command/media-placement-contract"
import type { SocialCommandActor } from "@/lib/social-command/auth"

export type MediaPlacementResult = { id: string; filename: string; ok: boolean; primaryCampaignId?: string | null; collectionIds?: string[]; error?: string }
type NativeCollection = { id: string; name: string; campaign_id: string | null; status: string; format?: string | null }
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
  const candidates = canonical.length ? canonical : exactRows.length ? exactRows : format ? rows.filter(c => collectionFormat(c) === format) : []
  if (candidates.length > 1) throw new Error("MEDIA_ASSIGN_AMBIGUOUS_COLLECTION")
  if (candidates[0] && candidates[0].status !== "active") throw new Error("MEDIA_ASSIGN_COLLECTION_NOT_ACTIVE")
  return candidates[0] || null
}
export const missingMediaRpc = (error: any) => error?.code === "PGRST202" || error?.code === "42883"

async function ensureCollection(campaign: {id:string;title:string}, format: MediaPlacementFormat | undefined, actor: SocialCommandActor, canCreate: boolean) {
  const db=await socialDb()
  const read=async()=>{
    const {data,error}=await db.from("social_command_media_collections").select("*").eq("campaign_id",campaign.id)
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
async function applyPlacement(id:string, collectionIds:string[], placement:ReturnType<typeof parseMediaCampaignPlacement>, actor:SocialCommandActor, remove:boolean) {
  const db=await socialDb()
  const {data,error}=await db.rpc("ac_sc_media_assign_r9",{p_asset_id:id,p_collection_ids:collectionIds,p_targets:placement.targets,p_primary_campaign:placement.primaryCampaignId,p_actor:actor.id,p_remove:remove})
  if(error)throw error
  if(!data||data.id!==id)throw new Error("MEDIA_ASSIGN_INVALID_RECEIPT")
  return data.primary_campaign_id as string|null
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
      await recoverNativeMediaAsset(asset)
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
  const remove=input.action==="remove-campaign-formats"
  if(remove&&placement.targets.some(t=>!t.formats.length))throw new Error("MEDIA_REMOVE_SELECT_EXPLICIT_FORMATS")
  const {data:rows,error:readError}=await db.from("social_command_media_assets").select("id,original_filename,status,lifecycle_status,storage_provider").in("id",ids)
  if(readError)throw readError
  const byId=new Map((rows||[]).map(a=>[a.id,a]))
  const verified=ids.map(id=>{const a=byId.get(id);const ok=Boolean(a&&a.storage_provider==="windows_node"&&(a.lifecycle_status||"active")==="active"&&["ready","queued","uploading","stored","inspecting","failed"].includes(a.status));return {id,filename:a?.original_filename||id,ok,error:ok?undefined:"MEDIA_ASSIGN_ASSET_NOT_ACTIVE"} as MediaPlacementResult})
  const targets=new Set<string>()
  if(!remove)for(const spec of placement.targets){
    const campaign=campaigns.get(spec.campaignId) as {id:string;title:string}
    if(!spec.formats.length)targets.add(await ensureCollection(campaign,undefined,actor,canCreate))
    else for(const format of spec.formats)targets.add(await ensureCollection(campaign,format,actor,canCreate))
  }
  const collectionIds=[...targets]
  const results=await parallel(verified,async result=>{
    if(!result.ok)return result
    try{
      const primaryCampaignId=await applyPlacement(result.id,collectionIds,placement,actor,remove)
      return {...result,primaryCampaignId,collectionIds}
    }catch(e){return {...result,ok:false,error:errorText(e)}}
  })
  return {results,ok:results.filter(r=>r.ok).length,failed:results.filter(r=>!r.ok).length}
}

