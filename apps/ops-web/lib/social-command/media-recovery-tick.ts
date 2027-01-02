import { socialDb } from "@/lib/social-command/db"
import { recoverNativeMediaAsset } from "@/lib/social-command/repository"
import type { SocialMediaAsset } from "@/lib/social-command/types"

let busy=false
// Existing authenticated worker tick; bounded, independent of publication jobs.
export async function runMediaRecoveryTick(){
  if(busy)return {status:"busy"}
  busy=true
  try{
    const db=await socialDb()
    const {data,error}=await db.rpc("ac_sc_media_recovery_candidates_r9",{p_limit:2})
    if(error)throw error
    let verified=0,deferred=0
    for(const row of (data||[]) as SocialMediaAsset[]){
      try{await recoverNativeMediaAsset(row);verified++}catch{deferred++}
    }
    return {verified,deferred}
  }finally{busy=false}
}
