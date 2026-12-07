import 'server-only'
import {createServiceClient} from '@/lib/supabase/server'
import {processOperationalMail,processScheduledOperations} from '../jobkix/server/operational-worker'
import type {World} from './model'
import {dispatchDueEmailCommandMessages} from '@/lib/angelcare360/operator/email-command'
export async function heartbeat(world:World,lane:string,state:'running'|'idle'|'degraded',diagnostic:string|null=null){
 try{const db=await createServiceClient();await db.from('ac_ec_r7_heartbeats').upsert({world_id:world,lane,state,observed_at:new Date().toISOString(),diagnostic},{onConflict:'world_id,lane'})}catch{/* monitoring cannot interrupt native delivery */}
}
let started=false,deliveryBusy=false,scheduleBusy=false,sanilaBusy=false
export function startR7NativeLanes(){
 if(started||process.env.ANGELCARE_EMAILING_CENTER_R7_ENABLED!=='true'||process.env.NODE_ENV!=='production'||process.env.NEXT_RUNTIME!=='nodejs'||process.env.NEXT_PHASE==='phase-production-build'||process.env.npm_lifecycle_event==='build')return
 started=true
 // Existing JobKix claim/recheck/finish and scheduled RPCs already use database row locks.
 const delivery=async()=>{if(deliveryBusy)return;deliveryBusy=true
 try{
  if(!process.env.EMAIL_OS_BRIDGE_URL||!process.env.EMAIL_OS_BRIDGE_TOKEN||!process.env.JOBKIX_PUBLIC_ORIGIN){await heartbeat('jobkix','recruitment_delivery','degraded','NATIVE_TRANSPORT_CONFIGURATION');return}
  const result=await processOperationalMail();await heartbeat('jobkix','recruitment_delivery',result.state==='idle'?'idle':result.state==='provider_accepted'?'running':'degraded',result.code||null)
 }catch{await heartbeat('jobkix','recruitment_delivery','degraded','NATIVE_DELIVERY_UNAVAILABLE')}finally{deliveryBusy=false}}
 const schedule=async()=>{if(scheduleBusy)return;scheduleBusy=true
 try{await processScheduledOperations();await heartbeat('jobkix','recruitment_schedule','running')}
 catch{await heartbeat('jobkix','recruitment_schedule','degraded','NATIVE_SCHEDULE_UNAVAILABLE')}finally{scheduleBusy=false}}
 const sanila=async()=>{if(sanilaBusy)return;sanilaBusy=true
 try{if(!process.env.EMAIL_OS_BRIDGE_URL||!process.env.EMAIL_OS_BRIDGE_TOKEN){await heartbeat('sanila','native_delivery','degraded','NATIVE_TRANSPORT_CONFIGURATION');return}
 const db=await createServiceClient();const inbound=await db.rpc('ac_ec_r7_sanila_inbound_sync');await heartbeat('sanila','inbound_projection',inbound.error||inbound.data===null?'degraded':inbound.data?'running':'idle',inbound.error||inbound.data===null?'NATIVE_INBOX_UNAVAILABLE':null)
 const r=await dispatchDueEmailCommandMessages(5);await heartbeat('sanila','native_delivery',r.ok?(r.processed?'running':'idle'):'degraded',r.ok?null:'NATIVE_DISPATCH_UNAVAILABLE')
 }catch{await heartbeat('sanila','native_delivery','degraded','NATIVE_DISPATCH_UNAVAILABLE')}finally{sanilaBusy=false}}
 const a=setInterval(()=>void delivery(),15000),b=setInterval(()=>void schedule(),60000),c=setInterval(()=>void sanila(),15000);a.unref();b.unref();c.unref()
 void delivery();void schedule();void sanila()
}
