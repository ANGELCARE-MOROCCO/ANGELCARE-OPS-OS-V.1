import 'server-only'
import {randomUUID} from 'node:crypto'
import {createServiceClient} from '@/lib/supabase/server'
import {mutate} from './server'
let started=false,running=false
export function startOneWorldFxScheduler(){
 if(started)return;started=true
 const tick=async()=>{
  if(running)return;running=true
  try{
   const db=await createServiceClient(),token=randomUUID(),day=new Date().toISOString().slice(0,10)
   const claim=await db.rpc('ac_owc_claim_fx_r5',{p_token:token})
   if(claim.error)throw claim.error
   if(!claim.data)return
   try{
    await mutate({action:'fetchRates'},'system:one-world-midnight-utc')
    const saved=await db.from('ac_owc_fx_daily_r5').update({state:'success',updated_at:new Date().toISOString(),error:null}).eq('day',day).eq('token',token)
    if(saved.error)throw saved.error
   }catch(e){
    await db.from('ac_owc_fx_daily_r5').update({state:'failed',updated_at:new Date().toISOString(),error:String(e instanceof Error?e.message:e).slice(0,1000)}).eq('day',day).eq('token',token)
    throw e
   }
  }catch(e){console.error('[ONE WORLD FX]',e)}finally{running=false}
 }
 void tick()
 const timer=setInterval(()=>void tick(),15000);timer.unref()
}
