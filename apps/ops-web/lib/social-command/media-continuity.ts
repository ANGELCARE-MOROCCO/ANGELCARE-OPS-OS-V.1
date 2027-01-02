import { socialDb } from "@/lib/social-command/db"
import { fetchVerifiedGatewayAsset, verifyGatewayMedia, createDeliveryUrl } from "@/lib/social-command/storage"
import type { SocialMediaAsset } from "@/lib/social-command/types"
import type { MediaFormatAssignment } from "@/lib/social-command/media-placement-contract"
import type { MediaVaultAsset } from "@/lib/social-command/media-vault-types"

type Check=NonNullable<MediaVaultAsset['binary_check']>
const absent=(e:any)=>["PGRST205","42P01","PGRST202","42883"].includes(e?.code)
export async function readMediaObservations(ids:string[]) {
  const db=await socialDb(),checks=new Map<string,Check & {storage_key:string|null;sha256:string|null;size_bytes:number|null}>(), assignments=new Map<string,MediaFormatAssignment[]>()
  let canonical=true
  for(let offset=0;offset<ids.length;offset+=60){
    const chunk=ids.slice(offset,offset+60)
    const [c,a]=await Promise.all([
      db.from("ac_sc_media_delivery_r9").select("asset_id,state,checked_at,reason,storage_key,sha256,size_bytes").in("asset_id",chunk),
      db.from("ac_sc_media_assignments_r9").select("asset_id,campaign_id,format,collection_id").in("asset_id",chunk)
    ])
    if(c.error&&!absent(c.error))throw c.error
    if(a.error){if(!absent(a.error))throw a.error;canonical=false}
    for(const r of c.data||[])checks.set(r.asset_id,{state:r.state,checked_at:r.checked_at,reason:r.reason,storage_key:r.storage_key,sha256:r.sha256,size_bytes:r.size_bytes})
    for(const r of a.data||[])assignments.set(r.asset_id,[...(assignments.get(r.asset_id)||[]),{campaign_id:r.campaign_id,format:r.format,collection_id:r.collection_id}])
  }
  return {checks,assignments:canonical?assignments:null}
}
function reason(e:unknown){const m=e instanceof Error?e.message:"MEDIA_GATEWAY_UNAVAILABLE";return /^[A-Z0-9_]{1,100}$/.test(m)?m:"MEDIA_GATEWAY_UNAVAILABLE"}
export async function recordMediaCheck(asset:SocialMediaAsset,state:Check['state'],code:string,verified?:Awaited<ReturnType<typeof verifyGatewayMedia>>){
  const db=await socialDb(); const {error}=await db.rpc("ac_sc_media_record_delivery_r9",{p_asset_id:asset.id,p_state:state,p_reason:code,p_receipt:verified||null})
  if(error)throw error
}
export async function checkNativeMedia(asset:SocialMediaAsset){
  try {
    if(asset.storage_provider!=="windows_node"||(asset.lifecycle_status||"active")!=="active")throw new Error("MEDIA_NOT_ACTIVE_NATIVE")
    const gateway=await fetchVerifiedGatewayAsset(asset)
    if(gateway?.binaryVerified!==true)throw new Error("MEDIA_GATEWAY_FULL_VERIFICATION_REQUIRED")
    const verified=await verifyGatewayMedia(asset.id,gateway)
    if(asset.sha256_hash&&asset.sha256_hash.toLowerCase()!==verified.sha256_hash)throw new Error("MEDIA_INGEST_HASH_MISMATCH")
    if(Number(asset.size_bytes)>0&&Number(asset.size_bytes)!==verified.size_bytes)throw new Error("MEDIA_INGEST_SIZE_MISMATCH")
    let resolved=asset
    if(asset.status==="ready"&&asset.mime_type!==verified.mime_type)throw new Error("MEDIA_INGEST_REGISTRY_MISMATCH")
    if(asset.status==="ready"&&(asset.storage_key!==verified.storage_key||asset.safe_filename!==verified.safe_filename)){
      const db=await socialDb(),{data,error}=await db.rpc("ac_sc_media_repair_identity_r9",{p_asset_id:asset.id,p_previous_key:asset.storage_key,p_receipt:verified})
      if(error)throw error
      const row=Array.isArray(data)?data[0]:data
      if(row?.id!==asset.id||row.storage_key!==verified.storage_key)throw new Error("MEDIA_REPAIR_RECEIPT_INVALID")
      resolved=row as SocialMediaAsset
    }
    return {gateway,verified,resolved}
  }catch(e){const code=reason(e); const state=code==="MEDIA_BINARY_NOT_FOUND"?"missing":"retry";await recordMediaCheck(asset,state,code);throw e}
}
export async function verifyAndRecordNativeMedia(asset:SocialMediaAsset){
  const {verified,resolved}=await checkNativeMedia(asset)
  await recordMediaCheck(resolved,"verified","NATIVE_BINARY_VERIFIED",verified)
  return {...resolved,preview_url:createDeliveryUrl(resolved,6*60*60*1000)}
}
