import 'server-only'
import {createServiceClient} from '@/lib/supabase/server'
import {sendEmailOSDirect} from '@/lib/email-os-core/send-mail'
import {resolveEmailOSMailboxIdentityFromDb} from '@/lib/email-os-core/multi-mailbox-resolver'
import {composeCustomerEmail,type CustomerEmailEvent,type CustomerEmailContext} from '../customer-email-design/catalog'
import {classifyDeliveryError} from '../auth-email-native/messages'
import {applyNativeWrapper} from '../../emailing-center/rich-html'
const sender='supports@angelcarehub.ma'
export async function processCustomerMail(targetId?:string){
 const db=await createServiceClient()
 const native=await resolveEmailOSMailboxIdentityFromDb({fromEmail:sender})
 if(!native||native.smtp.user.toLowerCase()!==sender||native.smtp.from.toLowerCase()!==sender||native.credential?.status!=='active'||native.provider?.status!=='active')throw Error('CUSTOMER_MAIL_NATIVE_SENDER_UNAVAILABLE')
 const mailbox=await db.from('email_os_core_mailboxes').select('status').eq('id',native.mailboxId).maybeSingle()
 if(mailbox.error||mailbox.data?.status!=='active')throw Error('CUSTOMER_MAIL_NATIVE_MAILBOX_UNAVAILABLE')
 const claim=targetId?await db.rpc('ac_ec_r8_claim',{p_id:targetId}):await db.rpc('ac_customer_mail_claim_r2')
 if(claim.error)throw Error('CUSTOMER_MAIL_QUEUE_UNAVAILABLE')
 const job=claim.data?.[0];if(!job)return false
 let state='failed',code:string|null=null,messageId:string|null=null,startedSend=false
 try{
  const account=await db.from('angelcare_marketplace_customer_accounts').select('auth_user_id,email,email_verified_at,status,display_name,preferred_locale').eq('id',job.customer_id).maybeSingle()
  if(account.error){state='retry_wait';code='ACCOUNT_LOOKUP_FAILED'}
  else if(!account.data?.email||!account.data.email_verified_at||account.data.status!=='active'){state='cancelled';code='RECIPIENT_NOT_ELIGIBLE'}
  else{
   if(job.context?.journeyId){
    const journey=await db.from('angelcare_marketplace_journeys').select('owner_user_id').eq('id',job.context.journeyId).maybeSingle()
    if(journey.error)throw Error('CUSTOMER_MAIL_OWNERSHIP_LOOKUP_FAILED')
    if(journey.data?.owner_user_id!==account.data.auth_user_id){
     const cancelled=await db.rpc('ac_customer_mail_finish_r2',{p_id:job.id,p_lease:job.lease_token,p_state:'cancelled',p_code:'RECIPIENT_OWNERSHIP_CHANGED',p_message_id:null})
     if(cancelled.error||cancelled.data!==true)throw Error('CUSTOMER_MAIL_RESULT_NOT_RECORDED')
     return true
    }
   }
   const recipient=String(account.data.email)
   const locale=['fr','en','ar'].includes(account.data.preferred_locale)?account.data.preferred_locale:'fr'
   const context={...job.context,name:account.data.display_name,locale,origin:process.env.ANGELCARE_AUTH_EMAIL_MARKETPLACE_ORIGIN||'https://my.angelcarehub.com'} as CustomerEmailContext
   let mail=composeCustomerEmail(job.event_type as CustomerEmailEvent,context),templateRevision=0
   if(process.env.ANGELCARE_EMAILING_CENTER_R7_ENABLED==='true'){
    const revision=await db.from('ac_ec_r7_native_templates').select('subject,body_html,body_text,revision').eq('event_key',job.event_type).eq('locale',locale).order('revision',{ascending:false}).limit(1).maybeSingle()
    if(revision.error)throw Error('CUSTOMER_NATIVE_TEMPLATE_UNAVAILABLE')
    if(revision.data){mail=applyNativeWrapper(mail,revision.data);templateRevision=revision.data.revision}
   }
   if(process.env.ANGELCARE_EMAILING_CENTER_R7_ENABLED==='true'){
    const proof=await db.rpc('ac_ec_r8_prepare',{p_id:job.id,p_lease:job.lease_token,p_recipient:recipient,p_locale:locale,p_revision:templateRevision})
    if(proof.error)throw Error('CUSTOMER_MAIL_R8_PROOF_UNAVAILABLE')
    if(proof.data!==true){
     const cancelled=await db.rpc('ac_customer_mail_finish_r2',{p_id:job.id,p_lease:job.lease_token,p_state:'cancelled',p_code:'RECIPIENT_OR_ELIGIBILITY_CHANGED',p_message_id:null})
     if(cancelled.error||cancelled.data!==true)throw Error('CUSTOMER_MAIL_RESULT_NOT_RECORDED')
     return true
    }
   }
   startedSend=true
   const sent=await sendEmailOSDirect({fromEmail:sender,toEmail:recipient,subject:mail.subject,body:mail.html,bodyHtml:mail.html,bodyText:mail.text,headers:{'X-AngelCare-Customer-Delivery':job.id},attachments:[]})
   if(sent.info.bridge&&sent.info.accepted.some(x=>String(x).toLowerCase()===recipient.toLowerCase())&&!sent.info.rejected.length&&sent.info.senderIdentity.fromAddress.toLowerCase()===sender){state='provider_accepted';messageId=sent.info.messageId||null}
   else{state='delivery_unknown';code='DELIVERY_ACKNOWLEDGEMENT_UNKNOWN'}
  }
 }catch(e){if(startedSend){const x=classifyDeliveryError(e);state=x.state;code=x.code}else{state=e instanceof Error&&['CUSTOMER_MAIL_OWNERSHIP_LOOKUP_FAILED','CUSTOMER_MAIL_R8_PROOF_UNAVAILABLE'].includes(e.message)?'retry_wait':'failed';code=e instanceof Error&&e.message==='CUSTOMER_MAIL_R8_PROOF_UNAVAILABLE'?'R8_PROOF_UNAVAILABLE':e instanceof Error&&e.message==='CUSTOMER_MAIL_OWNERSHIP_LOOKUP_FAILED'?'OWNERSHIP_LOOKUP_FAILED':'CUSTOMER_MAIL_RENDER_FAILED'}}
 const result=await db.rpc('ac_customer_mail_finish_r2',{p_id:job.id,p_lease:job.lease_token,p_state:state,p_code:code,p_message_id:messageId})
 if(result.error||result.data!==true)throw Error('CUSTOMER_MAIL_RESULT_NOT_RECORDED')
 return true
}
let started=false,busy=false
export function startCustomerCommunicationR2(){
 if(started||process.env.NODE_ENV!=='production'||process.env.NEXT_RUNTIME!=='nodejs'||process.env.NEXT_PHASE==='phase-production-build'||process.env.npm_lifecycle_event==='build'||process.env.ANGELCARE_CUSTOMER_MAIL_R2_ENABLED!=='true'||!process.env.EMAIL_OS_BRIDGE_URL||!process.env.EMAIL_OS_BRIDGE_TOKEN)return
 started=true
 const tick=async()=>{if(busy)return;busy=true;try{await Promise.all(Array.from({length:Math.max(1,Math.min(8,Number(process.env.ANGELCARE_CUSTOMER_MAIL_R2_CONCURRENCY)||2))},()=>processCustomerMail()))}catch{console.warn('[CUSTOMER MAIL R2] Queue processing unavailable')}finally{busy=false}}
 const timer=setInterval(()=>void tick(),5000);timer.unref();void tick()
}
