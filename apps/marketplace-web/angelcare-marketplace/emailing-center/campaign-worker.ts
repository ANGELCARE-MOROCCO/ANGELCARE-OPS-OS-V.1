import 'server-only'
import {createServiceClient} from '@/lib/supabase/server'
import {resolveEmailOSMailboxIdentityFromDb} from '@/lib/email-os-core/multi-mailbox-resolver'
import {sendEmailOSDirect} from '@/lib/email-os-core/send-mail'
import {classifyDeliveryError,escapeHtml} from '../customer-commerce/auth-email-native/messages'
import {WORLDS,isWorld} from './model'
import {heartbeat} from './native-lanes'
import {sanitizeRichHtml} from './rich-html'
type Job={id:string;lease:string;world:string;email:string;subject:string;body:string;locale:string;tracking:boolean;trackingToken:string;unsubscribeToken:string}
const enabled=()=>process.env.ANGELCARE_EMAILING_CENTER_R7_ENABLED==='true'&&process.env.ANGELCARE_EMAILING_CENTER_R7_CAMPAIGNS_ENABLED==='true'
const ORIGIN='https://my.angelcarehub.com'
const BASE=ORIGIN+'/api/angelcare-marketplace/emailing-center'
function content(j:Job,rich:string|null){
 const w=WORLDS.find(x=>x.id===j.world)!
 const locale=j.world==='jobkix'?'en':j.locale
 if(!['fr','en','ar'].includes(locale)||locale!==j.locale)throw Error('R7_LANGUAGE_MISMATCH')
 const unsubscribe=BASE+'/unsubscribe/'+j.unsubscribeToken
 const label=locale==='ar'?'إلغاء الاشتراك':locale==='en'?'Unsubscribe':'Se désabonner'
 const body=rich?sanitizeRichHtml(rich):escapeHtml(j.body).replace(/\r?\n/g,'<br>')
 const tracking=j.tracking?'<img src="'+BASE+'/open/'+j.trackingToken+'" width="1" height="1" alt="" style="display:block;border:0"/>':''
 const html='<!doctype html><html lang="'+locale+'" dir="'+(locale==='ar'?'rtl':'ltr')+'"><body style="margin:0;background:#f5f8fc;color:#081c48;font-family:Arial,sans-serif"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:16px"><table role="presentation" width="100%" style="max-width:620px;background:white;border:1px solid #dce3ed"><tr><td style="padding:20px"><img src="'+ORIGIN+w.logo+'" alt="'+escapeHtml(w.label)+'" width="180" style="max-width:100%;height:auto"/></td></tr><tr><td style="height:4px;background:#0b2c66"></td></tr><tr><td style="padding:24px"><h1 style="font-size:22px">'+escapeHtml(j.subject)+'</h1><div style="line-height:1.6">'+body+'</div></td></tr><tr><td style="padding:16px;border-top:1px solid #dce3ed;font-size:12px"><a href="'+unsubscribe+'">'+label+'</a></td></tr></table></td></tr></table>'+tracking+'</body></html>'
 return {html,text:j.subject+'\n\n'+j.body+'\n\n'+label+': '+unsubscribe,unsubscribe}
}
export async function processR7Campaign(){
 if(!enabled())return
 if(!process.env.EMAIL_OS_BRIDGE_URL||!process.env.EMAIL_OS_BRIDGE_TOKEN||process.env.EMAIL_OS_FORCE_BRIDGE!=='true')return
 const db=await createServiceClient()
 const series=await db.rpc('ac_ec_r7_series_tick')
 if(series.error)console.warn('[EMAILING CENTER R7] Series materialization unavailable')
 const configured=Number(process.env.ANGELCARE_EMAILING_CENTER_R7_MIN_SEND_SECONDS)||60
 const claim=await db.rpc('ac_ec_r7_campaign_claim',{p_min_seconds:Math.max(30,Math.min(3600,Math.floor(configured)))})
 if(claim.error)throw Error('R7_CAMPAIGN_CLAIM_FAILED')
 if(!claim.data)return
 const job=claim.data as Job
 let state='not_sent',code:string|null=null,messageId:string|null=null,sending=false
 try{
  if(!enabled()||!isWorld(job.world)||!/^[a-z0-9._+%-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(job.email)||job.email.length>254)throw Error('R7_RECIPIENT_INVALID')
  const sender=job.world==='sanila'?'it.support@angelcarehub.ma':'supports@angelcarehub.ma'
  const identity=await resolveEmailOSMailboxIdentityFromDb({fromEmail:sender})
  if(!identity||identity.smtp.user.toLowerCase()!==sender||identity.smtp.from.toLowerCase()!==sender||identity.credential?.status!=='active'||identity.provider?.status!=='active')throw Error('R7_SENDER_UNAVAILABLE')
  const mailbox=await db.from('email_os_core_mailboxes').select('status').eq('id',identity.mailboxId).maybeSingle()
  if(mailbox.error||mailbox.data?.status!=='active')throw Error('R7_SENDER_UNAVAILABLE')
  const pinned=await db.rpc('ac_ec_r7_campaign_content',{p_id:job.id,p_lease:job.lease})
  if(pinned.error||!pinned.data)throw Error('R7_TEMPLATE_UNAVAILABLE')
  const mail=content(job,pinned.data.html||null)
  const current=await db.rpc('ac_ec_r7_campaign_recheck',{p_id:job.id,p_lease:job.lease})
  if(current.error)throw Error('R7_RECHECK_UNAVAILABLE')
  if(current.data!==true||!enabled()){code='CURRENT_ELIGIBILITY_OR_PAUSE'}
  else{
   sending=true
   const sent=await sendEmailOSDirect({fromEmail:sender,toEmail:job.email,subject:job.subject,body:mail.html,bodyHtml:mail.html,bodyText:mail.text,headers:{'X-AngelCare-R7-Delivery':job.id,'List-Unsubscribe':'<'+mail.unsubscribe+'>'},attachments:[]})
   if(sent.info.bridge&&sent.info.senderIdentity.fromAddress.toLowerCase()===sender&&sent.info.accepted.some(x=>String(x).toLowerCase()===job.email)&&!sent.info.rejected.length){state='provider_accepted';messageId=sent.info.messageId}
   else{state='delivery_unknown';code='DELIVERY_ACKNOWLEDGEMENT_UNKNOWN'}
  }
 }catch(e){
  if(sending){const classified=classifyDeliveryError(e);state=classified.state;code=classified.code}
  else{state='not_sent';code='R7_CONFIGURATION_OR_POLICY'}
 }
 const finish=await db.rpc('ac_ec_r7_campaign_finish',{p_id:job.id,p_lease:job.lease,p_state:state,p_code:code,p_message:messageId})
 if(finish.error||finish.data!==true)throw Error('R7_CAMPAIGN_ACK_FAILED')
 if(isWorld(job.world))await heartbeat(job.world,'campaign_delivery',state==='provider_accepted'?'running':'degraded',code)
}
let started=false,busy=false
export function startR7CampaignLane(){
 if(started||!enabled()||process.env.NODE_ENV!=='production'||process.env.NEXT_RUNTIME!=='nodejs'||process.env.NEXT_PHASE==='phase-production-build'||process.env.npm_lifecycle_event==='build')return
 started=true
 const tick=async()=>{if(busy)return;busy=true;try{await processR7Campaign()}catch{console.warn('[EMAILING CENTER R7] Campaign lane unavailable')}finally{busy=false}}
 const timer=setInterval(()=>void tick(),15000);timer.unref();void tick()
}
