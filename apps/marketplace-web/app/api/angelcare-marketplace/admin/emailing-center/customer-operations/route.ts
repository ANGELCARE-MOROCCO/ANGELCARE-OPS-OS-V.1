import {requireMarketplaceApiContext} from '@/angelcare-marketplace/auth/context'
import {assertAdminLoginSameOrigin} from '@/angelcare-marketplace/auth/admin/admin-auth'
import {canPromo} from '@/angelcare-marketplace/promo-studio/access'
import {createServiceClient} from '@/lib/supabase/server'
import {MarketplaceError} from '@/angelcare-marketplace/server/errors'
import {apiFailure,parseJsonObject} from '@/angelcare-marketplace/server/request'
import {customerCallbackUrl} from '@/angelcare-marketplace/customer-commerce/customer-auth-links'
import {localeValue} from '@/angelcare-marketplace/customer-commerce/validation'
import {customerEmailDefinitions,composeCustomerEmail,type CustomerEmailEvent} from '@/angelcare-marketplace/customer-commerce/customer-email-design/catalog'
import {applyNativeWrapper} from '@/angelcare-marketplace/emailing-center/rich-html'
import {processCustomerMail} from '@/angelcare-marketplace/customer-commerce/communication-r2/worker'
import {isWorld} from '@/angelcare-marketplace/emailing-center/model'
import {actionEligibility,templateClass,uuid} from '@/angelcare-marketplace/emailing-center/r8-contract'
export const runtime='nodejs'
export const dynamic='force-dynamic'
const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff'}
const ok=(data:unknown)=>Response.json({data},{headers})
const invalid=()=>new MarketplaceError('VALIDATION_ERROR','Paramètres R8 invalides.')
type DB=Awaited<ReturnType<typeof createServiceClient>>
const accountFields='id,auth_user_id,public_reference,account_kind,status,display_name,email,phone,preferred_locale,email_verified_at,created_at,updated_at'
const mailFields='id,event_type,state,attempts,error_code,provider_message_id,created_at,updated_at,available_at,r8_recipient_at_dispatch,r8_template_revision,r8_dispatch_locale'
const commandFields='id,actor,operation,reason,recipient,previous_recipient,state,mail_id,result_code,created_at,updated_at'
const safeCode=(v:unknown)=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(v)?v:'AUTH_RESULT_UNCERTAIN'
async function identity(db:DB,id:string){
 const c=await db.from('angelcare_marketplace_customer_accounts').select(accountFields).eq('id',id).maybeSingle()
 if(c.error)throw new MarketplaceError('CONFIGURATION_ERROR','Compte indisponible.')
 if(!c.data)throw new MarketplaceError('NOT_FOUND','Compte introuvable.')
 const auth=c.data.auth_user_id?await db.auth.admin.getUserById(c.data.auth_user_id):null
 const u=auth?.data?.user
 const a=u?{id:u.id,email:u.email||null,verifiedAt:u.email_confirmed_at||null,lastSignInAt:u.last_sign_in_at||null,providers:(u.identities||[]).map(i=>i.provider),locale:localeValue(u.user_metadata?.locale),bannedUntil:(u as unknown as {banned_until?:string}).banned_until||null,pendingEmailChange:Boolean((u as unknown as {new_email?:string}).new_email)}:null
 return {account:c.data,auth:a,authState:u?'resolved':auth?.error?'unavailable':'missing'}
}
async function dossier(db:DB,id:string,offset=0){
 const ident=await identity(db,id)
 const [mail,commands,health,revisions,authHistory,changes]=await Promise.all([
 db.from('ac_customer_mail_r2').select(mailFields,{count:'exact'}).eq('customer_id',id).order('created_at',{ascending:false}).order('id').range(offset,offset+49),
 db.from('ac_ec_r8_commands').select(commandFields,{count:'exact'}).eq('customer_id',id).order('created_at',{ascending:false}).order('id').range(offset,offset+49),
 db.from('ac_ec_r7_heartbeats').select('lane,state,observed_at,diagnostic').eq('world_id','angelcare'),
 db.from('ac_ec_r7_native_templates').select('event_key,locale,revision').order('revision',{ascending:false}).limit(1000),db.rpc('ac_ec_r8_auth_history',{p_customer:id,p_offset:offset}),db.from('ac_ec_r8_email_changes').select('id,previous_email,proposed_email,state,result_code,created_at,updated_at,expires_at').eq('customer_id',id).order('created_at',{ascending:false}).limit(20)])
 const matrix=Object.entries(customerEmailDefinitions).map(([key,d])=>({key,family:d.family,classification:templateClass(key),state:d.states[0],revision:revisions.error?null:revisions.data?.find(r=>r.event_key===key&&r.locale===ident.account.preferred_locale)?.revision??0}))
 return {...ident,eligibility:actionEligibility(ident.account,ident.auth),mail:mail.error?null:mail.data,mailTotal:mail.count,commands:commands.error?null:commands.data,commandTotal:commands.count,authHistory:authHistory.error?null:authHistory.data?.rows??null,authTotal:authHistory.error?null:authHistory.data?.total??null,emailChanges:changes.error?null:changes.data,health:health.error?null:health.data,matrix,transport:{customerWorkerEnabled:process.env.ANGELCARE_CUSTOMER_MAIL_R2_ENABLED==='true',bridgeConfigured:Boolean(process.env.EMAIL_OS_BRIDGE_URL&&process.env.EMAIL_OS_BRIDGE_TOKEN),authInlineEnabled:process.env.ANGELCARE_AUTH_EMAIL_INLINE_ENABLED==='true',providerProof:'not_observed'}}
}
export async function POST(request:Request){
 const rid=crypto.randomUUID()
 try{
 const context=await requireMarketplaceApiContext('marketplace.admin.access')
 if(!canPromo(context)||process.env.ANGELCARE_EMAILING_CENTER_R7_ENABLED!=='true'||!request.headers.get('origin')||!assertAdminLoginSameOrigin(request))throw new MarketplaceError('FORBIDDEN','Accès plateforme ou origine non autorisés.')
 const body=await parseJsonObject(request),world=body.world
 if(!isWorld(world))throw invalid()
 const db=await createServiceClient(),op=body.op
 if(op==='resolve'){
 const q=typeof body.query==='string'?body.query.trim():'',offset=Number(body.offset??0)
 if(q.length<3||q.length>320||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid()
 const r=await db.rpc('ac_ec_r8_resolve',{p_world:world,p_query:q,p_offset:offset})
 if(r.error)throw new MarketplaceError('CONFIGURATION_ERROR','Répertoire natif indisponible.')
 return ok(r.data)
 }
 if(world!=='angelcare')throw new MarketplaceError('FORBIDDEN','Les commandes Auth Marketplace ne sont pas autorisées dans ce monde.')
 const id=body.customerId
 if(!uuid(id))throw invalid()
 if(op==='dossier'){const offset=Number(body.offset??0);if(!Number.isInteger(offset)||offset<0||offset>10000)throw invalid();return ok(await dossier(db,id,offset))}
 if(op==='preview'){
 const key=body.key
 if(key!=='welcome'&&key!=='profile_reminder')throw invalid()
 const ident=await identity(db,id),elig=actionEligibility(ident.account,ident.auth)
 if(!elig[key])throw new MarketplaceError('CONFLICT','Compte non éligible.')
 const locale=localeValue(ident.account.preferred_locale)
 let mail=composeCustomerEmail(key as CustomerEmailEvent,{locale,origin:'https://my.angelcarehub.com',state:customerEmailDefinitions[key as CustomerEmailEvent].states[0],reference:ident.account.public_reference,name:ident.account.display_name})
 const r=await db.from('ac_ec_r7_native_templates').select('subject,body_html,body_text,revision').eq('event_key',key).eq('locale',locale).order('revision',{ascending:false}).limit(1).maybeSingle()
 if(r.error)throw new MarketplaceError('CONFIGURATION_ERROR','Version native indisponible.')
 if(r.data)mail=applyNativeWrapper(mail,r.data)
 return ok({subject:mail.subject,html:mail.html,text:mail.text,locale,revision:r.data?.revision??0,recipient:ident.account.email,sender:'supports@angelcarehub.ma'})
 }
 if(op!=='execute'||!uuid(body.requestId)||typeof body.action!=='string'||!['recover','resend','magic','welcome','profile_reminder','reconcile','locale','cancel','dispatch','review','suspend','restore','sync_auth_locale','request_email_change','cancel_email_change'].includes(body.action)||typeof body.reason!=='string'||body.reason.trim().length<3||body.reason.trim().length>500)throw invalid()
 const action=body.action,rawArgument=typeof body.argument==='string'?body.argument.trim():'',argument=action==='request_email_change'?rawArgument.toLowerCase():rawArgument
 if(['cancel','dispatch','review','cancel_email_change'].includes(action)&&!uuid(argument)||action==='request_email_change'&&!/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(argument)||['locale','sync_auth_locale'].includes(action)&&!['fr','en','ar'].includes(argument)||argument.length>320)throw invalid()
 const result=await db.rpc('ac_ec_r8_command',{p_id:body.requestId,p_customer:id,p_actor:context.actor.id,p_operation:action,p_reason:body.reason.trim(),p_argument:argument})
 if(result.error)throw new MarketplaceError('CONFLICT',/^R8_[A-Z_]+$/.test(result.error.message)?result.error.message:'Commande indisponible; consulter le journal.')
 const r=result.data
 if(!r||!r.id)throw new MarketplaceError('CONFIGURATION_ERROR','Reçu indisponible.')
 if(r.execute&&['recover','resend','magic','sync_auth_locale','request_email_change'].includes(action)){
 let state='unknown',code='AUTH_RESULT_UNCERTAIN'
 try{
 const ident=await identity(db,id),eligible=actionEligibility(ident.account,ident.auth)
 if(!ident.auth||!ident.auth.email||!eligible[action]||ident.auth.email.toLowerCase()!==String(r.recipient).toLowerCase()||ident.auth.id!==r.auth_user_id){state='auth_rejected';code='R8_IDENTITY_CHANGED'}
 else if(action==='sync_auth_locale'){
 if(ident.account.preferred_locale!==argument){state='auth_rejected';code='R8_PROFILE_LOCALE_CHANGED'}else{const changed=await db.auth.admin.updateUserById(ident.auth.id,{user_metadata:{locale:argument}});state=changed.error?(changed.error.status&&changed.error.status>=400&&changed.error.status<500?'auth_rejected':'unknown'):changed.data.user?.user_metadata?.locale===argument?'applied':'unknown';code=changed.error?safeCode(changed.error.code):state==='applied'?'AUTH_LOCALE_SYNCHRONIZED':'AUTH_RESULT_UNCERTAIN'}
 }
 else{
 const email=ident.auth.email!,locale=ident.auth.locale
 const callback=customerCallbackUrl(new Request('https://my.angelcarehub.com'),locale,action==='recover'?'recovery':action==='resend'?'signup':'magic',action==='request_email_change'?'/angelcare-marketplace/'+locale+'/account/email-correction':null)
 if(new URL(callback).origin!=='https://my.angelcarehub.com')throw Error('R8_ORIGIN_MISMATCH')
 const reply=action==='recover'?await db.auth.resetPasswordForEmail(email,{redirectTo:callback}):action==='resend'?await db.auth.resend({type:'signup',email,options:{emailRedirectTo:callback}}):await db.auth.signInWithOtp({email,options:{shouldCreateUser:false,emailRedirectTo:callback}})
 state=reply.error?(reply.error.status&&reply.error.status>=400&&reply.error.status<500?'auth_rejected':'unknown'):'auth_accepted';code=reply.error?safeCode(reply.error.code):'AUTH_REQUEST_ACCEPTED'
 }
 }catch{/* an ambiguous network response cannot be retried automatically */}
 const finished=await db.rpc('ac_ec_r8_finish_auth',{p_id:r.id,p_actor:context.actor.id,p_state:state,p_code:code})
 if(finished.error)throw new MarketplaceError('CONFIGURATION_ERROR','Reçu non finalisé; ne pas renvoyer. Actualiser le journal.')
 return ok({receipt:finished.data,mail:null,deliveryVerified:false})
 }
 let diagnostic:string|null=null
 if(r.execute&&r.mail_id&&r.state==='queued'){
 if(process.env.ANGELCARE_CUSTOMER_MAIL_R2_ENABLED==='true'&&process.env.EMAIL_OS_BRIDGE_URL&&process.env.EMAIL_OS_BRIDGE_TOKEN){try{await processCustomerMail(String(r.mail_id))}catch{diagnostic='NATIVE_WORKER_UNAVAILABLE'}}
 else diagnostic='NATIVE_WORKER_NOT_ENABLED'
 }
 const mail=r.mail_id?await db.from('ac_customer_mail_r2').select(mailFields).eq('id',r.mail_id).eq('customer_id',id).maybeSingle():null
 return ok({receipt:{id:r.id,state:r.state,operation:r.operation,result_code:r.result_code,replayed:r.replayed},mail:mail?.data||null,diagnostic,deliveryVerified:false})
 }catch(e){const response=apiFailure(e,rid);response.headers.set('cache-control','private, no-store');return response}
}
