import { socialDb } from "@/lib/social-command/db"
import { isMediaUuid, MEDIA_FORMATS, type MediaPlacementFormat } from "@/lib/social-command/media-placement-contract"
import { verifyAndRecordNativeMedia } from "@/lib/social-command/media-continuity"
import type { SocialMediaAsset } from "@/lib/social-command/types"

// Only server-approved, exact reserved IDs from the same campaign/format.
// A failure never substitutes an asset behind the native reservation authority.
export async function resolveAssignedMedia(input:Record<string,unknown>){
  const {campaignId,format,assetIds,dispatchId}=input
  if(!isMediaUuid(dispatchId)||!isMediaUuid(campaignId)||!MEDIA_FORMATS.includes(format as MediaPlacementFormat)||!Array.isArray(assetIds)||assetIds.length<1||assetIds.length>10||assetIds.some(id=>!isMediaUuid(id))||new Set(assetIds).size!==assetIds.length)throw new Error("MEDIA_RESOLVE_INVALID_REQUEST")
  const db=await socialDb()
  const [a,m]=await Promise.all([db.from("social_command_media_assets").select("*").in("id",assetIds),db.rpc("ac_sc_media_verify_reservation_r9",{p_dispatch_id:dispatchId,p_campaign_id:campaignId,p_format:format,p_asset_ids:assetIds})])
  if(a.error||m.error)throw a.error||m.error
  if(m.data!==true)throw new Error("MEDIA_RESERVATION_NOT_AUTHORIZED")
  const map=new Map((a.data||[]).map(r=>[r.id,r as SocialMediaAsset]))
  const assets=[] as {id:string;mime_type?:string;size_bytes?:number;preview_url?:string|null;reason?:string}[]
  for(const id of assetIds as string[]){
    const asset=map.get(id)
    if(!asset||asset.status!=="ready"||(asset.lifecycle_status||"active")!=="active"){assets.push({id,reason:"MEDIA_ASSIGNMENT_NOT_READY"});continue}
    try{const verified=await verifyAndRecordNativeMedia(asset);assets.push({id,mime_type:asset.mime_type,size_bytes:asset.size_bytes,preview_url:verified.preview_url})}
    catch{assets.push({id,reason:"MEDIA_NATIVE_DELIVERY_DEFERRED"})}
  }
  return {assets}
}
