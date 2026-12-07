import {requireMarketplaceApiContext} from '@/angelcare-marketplace/auth/context'
import {assertAdminLoginSameOrigin} from '@/angelcare-marketplace/auth/admin/admin-auth'
import {canPromo} from '@/angelcare-marketplace/promo-studio/access'
import {createServiceClient} from '@/lib/supabase/server'
import {MarketplaceError} from '@/angelcare-marketplace/server/errors'
import {apiFailure} from '@/angelcare-marketplace/server/request'
import {customerEmailDefinitions,composeCustomerEmail,type CustomerEmailEvent} from '@/angelcare-marketplace/customer-commerce/customer-email-design/catalog'
import {isWorld,type Panel,type Row,type Resource,type World} from '@/angelcare-marketplace/emailing-center/model'
import {sanitizeRichHtml,nativeWrapper,applyNativeWrapper} from '@/angelcare-marketplace/emailing-center/rich-html'
export const dynamic='force-dynamic'
async function context(){
 const c=await requireMarketplaceApiContext('marketplace.admin.access')
 if(!canPromo(c)||process.env.ANGELCARE_EMAILING_CENTER_R7_ENABLED!=='true')throw new MarketplaceError('FORBIDDEN','Accès plateforme requis.')
 return c
}
const ok=(data:unknown)=>Response.json({data},{headers:{'cache-control':'private, no-store'}})
const empty=(error:string):Panel=>({rows:[],total:null,error})
function panel(r:{data:unknown;error:unknown;count?:number|null}):Panel{
 if(r.error)return empty('Autorité indisponible')
 return {rows:Array.isArray(r.data)?r.data as Row[]:[],total:r.count??null,error:null}
}
const uuid=(v:unknown)=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v)
function optionalId(v:unknown){if(v===null||v===undefined)return null;if(!uuid(v))throw new MarketplaceError('VALIDATION_ERROR','Identifiant invalide.');return v as string}
const invalid=()=>new MarketplaceError('VALIDATION_ERROR','Paramètres invalides.')
const mapped=new Set(['welcome','profile_updated','order_received','order_preparing','order_cancelled','booking_received','booking_cancelled','booking_confirmed','recurring_received','recurring_schedule','service_started','service_completed','enrollment_received','enrollment_confirmed','course_completed','certificate_ready','project_received','payment_pending','payment_received','payment_failed','refund_started','refund_recorded','wallet_credit','wallet_debit','preferences_updated','loyalty_updated'])
export async function GET(request:Request){
 try{
  const actor=(await context()).actor.id
  const url=new URL(request.url),world=url.searchParams.get('world')
  if(!isWorld(world))throw invalid()
  const db=await createServiceClient()
  if(url.searchParams.get('op')==='draft'){
   const r=await db.from('ac_ec_r7_editor_drafts').select('payload,updated_at').eq('world_id',world).eq('actor',actor).maybeSingle()
   if(r.error)throw new MarketplaceError('CONFIGURATION_ERROR','Brouillons indisponibles.')
   return ok(r.data)
  }
  if(url.searchParams.get('op')==='page'){
   const dataset=url.searchParams.get('dataset'),size=Number(url.searchParams.get('size')||25),offset=Number(url.searchParams.get('offset')||0)
   if(![25,50,100,500,1000].includes(size)||!Number.isSafeInteger(offset)||offset<0)throw invalid()
   const defs:Record<string,[string,string,string,boolean]>={
    campaigns:['ac_ec_r7_campaigns','id,name,resource_id,template_id,state,scheduled_at,created_at,audience_kind,source_home_id','created_at',true],
    series:['ac_ec_r7_series','id,name,frequency,next_at,state,occurrences,last_result,last_campaign_id','next_at',true],
    deliveries:['ac_ec_r7_deliveries','id,campaign_id,contact_id,state,attempts,error_code,open_count,first_open_at,last_open_at,updated_at','updated_at',true],
    campaignTemplates:['ac_ec_r7_campaign_templates','id,name,locale,revision,subject,created_at','created_at',true],
    contacts:['ac_ec_r7_memberships','contact_id,locale,country,region,marketing_state,tracking_allowed,ac_ec_r7_contacts(email)','created_at',true],
    imports:['ac_ec_r7_imports','request_id,resource_id,created_at,result','created_at',true]
   }
   if(world==='angelcare'){defs.customers=['angelcare_marketplace_customer_accounts','id,email,display_name,preferred_locale,status,email_verified_at','id',false];defs.operations=['ac_customer_mail_r2','id,event_type,customer_id,state,attempts,error_code,created_at','created_at',false]}
   if(world==='sanila'){defs.customers=['angelcare360_operator_clients','id,client_code,display_name,primary_contact_email,status,client_type,city','display_name',false];defs.templates=['angelcare360_operator_email_templates','id,template_code,name,purpose,language,status,version_number','name',false];defs.automations=['angelcare360_operator_email_automation_rules','id,rule_code,name,status,trigger_event,template_id,execution_count,failure_count','id',false];defs.operations=defs.correspondence=['angelcare360_operator_email_messages','id,message_reference,direction,subject,status,delivery_state,created_at,opened_at','created_at',false]}
   if(world==='kidflix')defs.customers=['ac_kidflix_documents_subscriptions','id,email,locale,status,consented_at,updated_at','updated_at',false]
   if(world==='jobkix'&&dataset==='customers'){const native=await db.rpc('ac_ec_r7_jobkix_directory',{p_limit:size,p_offset:offset});return ok(native.error||!native.data?empty('Autorité indisponible'):{...native.data,error:null})}
   if(world==='jobkix')defs.operations=['jobkix_outbox','id,template_key,locale,state,attempts,last_error_code,created_at','created_at',false]
   const spec=dataset&&Object.hasOwn(defs,dataset)?defs[dataset]:null
   if(!spec)throw invalid()
   let q=db.from(spec[0]).select(spec[1],{count:'exact'})
   if(spec[3])q=q.eq('world_id',world)
   if(world==='jobkix'&&dataset==='operations')q=q.eq('channel','email')
   const r=await q.order(spec[2],{ascending:false}).order(dataset==='contacts'?'contact_id':dataset==='imports'?'request_id':'id',{ascending:true}).range(offset,offset+size-1)
   if(r.error)return ok(empty('Autorité indisponible'))
   const rows=(r.data||[]) as unknown as Record<string,any>[]
   if(dataset==='contacts')return ok({total:r.count,error:null,rows:rows.map(x=>({id:x.contact_id,email:(Array.isArray(x.ac_ec_r7_contacts)?x.ac_ec_r7_contacts[0]?.email:x.ac_ec_r7_contacts?.email)||null,locale:x.locale,country:x.country,region:x.region,marketing_state:x.marketing_state,tracking:x.tracking_allowed?'Autorisé':'Non autorisé'}))})
   if(dataset==='imports')return ok({total:r.count,error:null,rows:rows.map(x=>({id:x.request_id,date:x.created_at,valides:Number(x.result?.valid||0),doublons:Number(x.result?.duplicates||0),invalides:Number(x.result?.invalid||0)}))})
   return ok(panel(r))
  }
  if(url.searchParams.get('op')==='attachment'){
   const id=url.searchParams.get('id'),index=Number(url.searchParams.get('index')||0);if(world!=='sanila'||!uuid(id)||!Number.isSafeInteger(index)||index<0||index>100)throw invalid()
   const r=await db.from('angelcare360_operator_email_messages').select('attachments,metadata,direction').eq('id',id).maybeSingle()
   const item=Array.isArray(r.data?.attachments)?r.data.attachments[index]:null
   if(r.error||!item)throw new MarketplaceError('NOT_FOUND','Pièce jointe indisponible.')
   let data:Blob
   if(r.data?.direction==='outbound'&&r.data?.metadata?.source==='r7_reply'&&typeof item.contentBase64==='string'&&item.contentBase64.length<=1500000){data=new Blob([Uint8Array.from(Buffer.from(item.contentBase64,'base64'))])}
   else if(r.data?.direction==='inbound'&&r.data?.metadata?.source==='email_os_core'&&item.storageBucket==='email-os-attachments'&&typeof item.storageKey==='string'&&!item.storageKey.startsWith('/')&&!item.storageKey.split('/').includes('..')){
    const file=await db.storage.from('email-os-attachments').download(item.storageKey)
    if(file.error||!file.data)throw new MarketplaceError('NOT_FOUND','Pièce jointe indisponible.')
    data=file.data
   }else throw new MarketplaceError('NOT_FOUND','Pièce jointe indisponible.')
   const filename=String(item.filename||'attachment').replace(/[\r\n\u0000-\u001f"]/g,'_').slice(0,160)
   return new Response(data,{headers:{'content-type':'application/octet-stream','content-disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(filename),'x-content-type-options':'nosniff','cache-control':'private, no-store'}})
  }
  if(url.searchParams.get('op')==='thread'){
   const id=url.searchParams.get('id');if(world!=='sanila'||!uuid(id))throw invalid()
   const item=await db.from('angelcare360_operator_email_messages').select('id,thread_key').eq('id',id).maybeSingle()
   if(item.error||!item.data)throw new MarketplaceError('NOT_FOUND','Message indisponible.')
   let q=db.from('angelcare360_operator_email_messages').select('id,thread_key,subject,body_text,sender_email,recipient_emails,direction,status,created_at,attachments,provider_message_id')
   q=item.data.thread_key?q.eq('thread_key',item.data.thread_key):q.eq('id',id)
   const result=await q.order('created_at').limit(100)
   if(result.error)throw new MarketplaceError('CONFIGURATION_ERROR','Conversation indisponible.')
   return ok(result.data)
  }
  if(url.searchParams.get('op')==='resource'){
   const id=url.searchParams.get('id');if(!uuid(id))throw invalid()
   const resource=await db.from('ac_ec_r7_resources').select('id,name,kind,archived_at').eq('world_id',world).eq('id',id).maybeSingle()
   if(resource.error||!resource.data||resource.data.kind!=='csv'||resource.data.archived_at)throw new MarketplaceError('NOT_FOUND','Liste indisponible.')
   const offset=Number(url.searchParams.get('offset')||0)
   if(!Number.isInteger(offset)||offset<0||offset>10000)throw invalid()
   const result=await db.from('ac_ec_r7_file_memberships').select('contact_id,ac_ec_r7_contacts(email)',{count:'exact'}).eq('world_id',world).eq('resource_id',id).order('contact_id').range(offset,offset+499)
   // Some PostgREST versions cannot traverse the indirect membership FK. Fail explicitly rather than return another world's contacts.
   if(result.error){
    const refs=await db.from('ac_ec_r7_file_memberships').select('contact_id',{count:'exact'}).eq('world_id',world).eq('resource_id',id).order('contact_id').range(offset,offset+499)
    if(refs.error)throw new MarketplaceError('CONFIGURATION_ERROR','Liste indisponible.')
    const ids=(refs.data||[]).map(x=>x.contact_id)
    const records=ids.length?await db.from('ac_ec_r7_contacts').select('id,email').in('id',ids):{data:[],error:null}
    if(records.error)throw new MarketplaceError('CONFIGURATION_ERROR','Liste indisponible.')
    return ok({rows:records.data,total:refs.count})
   }
   return ok({rows:(result.data||[]).map(x=>{const rel=x.ac_ec_r7_contacts as unknown as {email?:string}|{email?:string}[]|null;return {id:x.contact_id,email:Array.isArray(rel)?rel[0]?.email:rel?.email}}),total:result.count})
  }
  if(url.searchParams.get('op')==='preview'){
   const key=url.searchParams.get('key')||''
   if(world!=='angelcare'||!Object.hasOwn(customerEmailDefinitions,key))throw invalid()
   const event=key as CustomerEmailEvent,d=customerEmailDefinitions[event],locale=url.searchParams.get('locale')
   let mail=composeCustomerEmail(event,{locale:locale==='ar'||locale==='en'?locale:'fr',origin:'https://my.angelcarehub.com',state:d.states[0],name:'Client Démo',reference:'DEMO-R7',evidenceReference:'DEMO-EVIDENCE',amount:150,currency:'MAD',scheduledAt:'2026-12-20T10:00:00+01:00',timeZone:'Africa/Casablanca',customerReply:'Exemple de réponse.'})
   const latest=await db.from('ac_ec_r7_native_templates').select('subject,body_html,body_text,revision').eq('event_key',event).eq('locale',mail.locale).order('revision',{ascending:false}).limit(1).maybeSingle()
   if(latest.error)throw new MarketplaceError('CONFIGURATION_ERROR','Version native indisponible.')
   if(latest.data)mail=applyNativeWrapper(mail,latest.data)
   return ok({subject:mail.subject,html:mail.html,text:mail.text,demo:true,revision:latest.data?.revision||0,wrapper:latest.data?.body_html||'<div>{{native_content}}</div>',wrapperText:latest.data?.body_text||'{{native_content}}'})
  }
  if(url.searchParams.get('op')==='overview'){
   const result=await Promise.all(['angelcare','kidflix','sanila','jobkix'].map(async id=>{
    const [contacts,resources]=await Promise.all([
     db.from('ac_ec_r7_memberships').select('contact_id',{count:'exact',head:true}).eq('world_id',id),
     db.from('ac_ec_r7_resources').select('id',{count:'exact',head:true}).eq('world_id',id).is('archived_at',null)
    ])
    return {world:id,contacts:contacts.error?null:contacts.count,resources:resources.error?null:resources.count}
   }))
   return ok(result)
  }
  const [resources,memberRows,imports,campaignTemplates,campaigns,deliveries,statistics,heartbeats,series]=await Promise.all([
   db.from('ac_ec_r7_resources').select('id,parent_id,kind,name,locale,country,region,archived_at,updated_at',{count:'exact'}).eq('world_id',world).order('name').limit(1000),
   db.from('ac_ec_r7_memberships').select('contact_id,locale,country,region,marketing_state,tracking_allowed,ac_ec_r7_contacts(email)',{count:'exact'}).eq('world_id',world).order('created_at',{ascending:false}).limit(100),
   db.from('ac_ec_r7_imports').select('request_id,resource_id,created_at,result',{count:'exact'}).eq('world_id',world).order('created_at',{ascending:false}).limit(30),
   db.from('ac_ec_r7_campaign_templates').select('id,name,locale,revision,subject,created_at',{count:'exact'}).eq('world_id',world).order('created_at',{ascending:false}).limit(100),
   db.from('ac_ec_r7_campaigns').select('id,name,resource_id,template_id,state,scheduled_at,created_at,audience_kind,source_home_id',{count:'exact'}).eq('world_id',world).order('created_at',{ascending:false}).limit(100),
   db.from('ac_ec_r7_deliveries').select('id,campaign_id,contact_id,state,attempts,error_code,open_count,first_open_at,last_open_at,updated_at',{count:'exact'}).eq('world_id',world).order('updated_at',{ascending:false}).limit(100),
   db.rpc('ac_ec_r7_metrics',{p_world:world}),
   db.from('ac_ec_r7_heartbeats').select('lane,state,observed_at,diagnostic').eq('world_id',world),
   db.from('ac_ec_r7_series').select('id,name,frequency,next_at,state,occurrences,last_result,last_campaign_id',{count:'exact'}).eq('world_id',world).order('next_at').limit(100)
  ])
  if(resources.error||memberRows.error||imports.error)throw new MarketplaceError('CONFIGURATION_ERROR','Migration R7 non disponible.')
  const contacts:Panel={rows:(memberRows.data||[]).map(x=>{const relation=x.ac_ec_r7_contacts as unknown as {email?:string}|{email?:string}[]|null;return {id:x.contact_id,email:(Array.isArray(relation)?relation[0]?.email:relation?.email)||null,locale:x.locale,country:x.country,region:x.region,marketing_state:x.marketing_state,tracking:x.tracking_allowed?'Autorisé':'Non autorisé'}}),total:memberRows.count,error:null}
  let newsletterHomes: {home_id:string;locale:string;subscribers:number}[]=[]
  let customers=empty('Adaptateur natif à certifier'),templates=empty('Registre natif à réconcilier'),automations=empty('Mappage natif à certifier'),operations=empty('Journal natif à réconcilier'),correspondence=empty('Correspondance entrante non raccordée')
  if(world==='angelcare'){
   const rows=Object.entries(customerEmailDefinitions).map(([key,d])=>({id:key,nom:d.title[0],famille:d.family,langues:'FR / EN / AR',version:'Dépôt',état:'Natif'}))
   templates={rows,total:rows.length,error:null}
   const mapping=rows.map(x=>({événement:x.id,modèle:x.nom,état:mapped.has(x.id)?'Déclaré R7':'À raccorder'}))
   automations={rows:mapping,total:mapping.length,error:null}
   const [accounts,outbox]=await Promise.all([
    db.from('angelcare_marketplace_customer_accounts').select('id,email,display_name,preferred_locale,status,email_verified_at',{count:'exact'}).limit(100),
    db.from('ac_customer_mail_r2').select('id,event_type,customer_id,state,attempts,error_code,created_at',{count:'exact'}).order('created_at',{ascending:false}).limit(100)
   ])
   customers=panel(accounts);operations=panel(outbox)
  }else if(world==='sanila'){
   const [t,r,m,c]=await Promise.all([
    db.from('angelcare360_operator_email_templates').select('id,template_code,name,purpose,language,status,version_number',{count:'exact'}).order('name').limit(100),
    db.from('angelcare360_operator_email_automation_rules').select('id,rule_code,name,status,trigger_event,template_id,execution_count,failure_count',{count:'exact'}).limit(100),
    db.from('angelcare360_operator_email_messages').select('id,message_reference,direction,subject,status,delivery_state,created_at,opened_at',{count:'exact'}).order('created_at',{ascending:false}).limit(100),
    db.from('angelcare360_operator_clients').select('id,client_code,display_name,primary_contact_email,status,client_type,city',{count:'exact'}).order('display_name').limit(100)
   ])
   templates=panel(t);automations=panel(r);operations=panel(m);correspondence=panel(m);customers=panel(c)
  }else if(world==='kidflix'){
   const homes=await db.rpc('ac_ec_r7_newsletter_homes');if(!homes.error&&Array.isArray(homes.data))newsletterHomes=homes.data
   customers=panel(await db.from('ac_kidflix_documents_subscriptions').select('id,email,locale,status,consented_at,updated_at',{count:'exact'}).order('updated_at',{ascending:false}).limit(100))
  }else if(world==='jobkix'){
   const native=await db.rpc('ac_ec_r7_jobkix_directory',{p_limit:100,p_offset:0})
   if(!native.error&&native.data)customers={rows:native.data.rows,total:native.data.total,error:null}
   operations=panel(await db.from('jobkix_outbox').select('id,template_key,locale,state,attempts,last_error_code,created_at',{count:'exact'}).eq('channel','email').order('created_at',{ascending:false}).limit(100))
  }
  const health:Row[]=[
   {composant:'Transport Email OS',configuration:process.env.EMAIL_OS_BRIDGE_URL&&process.env.EMAIL_OS_BRIDGE_TOKEN?'Présente':'Absente',preuve:'Test réel requis'},
   {composant:'Worker natif',configuration:world==='angelcare'?(process.env.ANGELCARE_CUSTOMER_MAIL_R2_ENABLED==='true'?'Activé par configuration':'Non activé'):world==='jobkix'?(process.env.JOBKIX_WORKER_SECRET?'Secret configuré':'Secret absent'):world==='sanila'?(process.env.EMAIL_COMMAND_WORKER_TOKEN?'Secret configuré':'Secret absent'):'Non raccordé',preuve:'Exécution non certifiée'},
   {composant:'Langue',configuration:world==='jobkix'?'EN uniquement (imports R7)':'FR / EN / AR',preuve:'Règle R7'},
   {composant:'Campagnes',configuration:process.env.ANGELCARE_EMAILING_CENTER_R7_CAMPAIGNS_ENABLED==='true'?'Activées par configuration':'Non activées',preuve:'Éligibilité et transport à certifier'}
  ]
  for(const h of heartbeats.data||[]){const fresh=Date.now()-Date.parse(h.observed_at)<180000;health.push({composant:h.lane,configuration:fresh?h.state:'Heartbeat ancien',preuve:h.observed_at,diagnostic:h.diagnostic})}
  return ok({world,resources:resources.data as Resource[],resourceTotal:resources.count??0,contacts,customers,templates,automations,operations,correspondence,health,imports:{rows:(imports.data||[]).map(x=>({id:x.request_id,date:x.created_at,valides:Number(x.result?.valid||0),doublons:Number(x.result?.duplicates||0),invalides:Number(x.result?.invalid||0)})),total:imports.count,error:null},campaignTemplates:panel(campaignTemplates),campaigns:panel(campaigns),newsletterHomes,series:panel(series),deliveries:panel(deliveries),statistics:statistics.error?null:statistics.data,campaignEnabled:process.env.ANGELCARE_EMAILING_CENTER_R7_CAMPAIGNS_ENABLED==='true',counts:{contacts:contacts.total,customers:customers.total,templates:templates.total,automations:automations.total,operations:operations.total,campaigns:campaigns.error?null:campaigns.count}})
 }catch(e){return apiFailure(e)}
}
export async function POST(request:Request){
 try{
  const c=await context()
  if(!request.headers.get('origin')||!assertAdminLoginSameOrigin(request)||request.headers.get('sec-fetch-site')==='cross-site')throw new MarketplaceError('FORBIDDEN','Origine interdite.')
  const raw=await request.text();if(raw.length>2000000)throw invalid()
  let b;try{b=JSON.parse(raw)}catch{throw invalid()}
  if(!b||!isWorld(b.world))throw invalid()
  const db=await createServiceClient(),actor=c.actor.id
  const nameValid=(v:unknown,max:number)=>typeof v==='string'&&v.trim().length>0&&v.length<=max
  if(b.op==='save-draft'){
   if(!b.payload||typeof b.payload!=='object'||Array.isArray(b.payload)||JSON.stringify(b.payload).length>200000)throw invalid()
   const allowed=['templateName','subject','body','campaignName','campaignResource','campaignTemplate','campaignAt','frequency','previewLocale','richBody','newsletterHome']
   if(Object.keys(b.payload).some(k=>!allowed.includes(k)||typeof b.payload[k]!=='string'))throw invalid()
   const r=await db.from('ac_ec_r7_editor_drafts').upsert({world_id:b.world,actor,payload:b.payload,updated_at:new Date().toISOString()},{onConflict:'world_id,actor'})
   if(r.error)throw new MarketplaceError('CONFIGURATION_ERROR','Brouillon non sauvegardé.')
   return ok(true)
  }
  if(b.op==='sanila-reply'){
   if(b.world!=='sanila'||!uuid(b.id)||!uuid(b.requestId)||!nameValid(b.body,20000))throw invalid()
   const r=await db.from('angelcare360_operator_email_messages').select('id,thread_key,direction,sender_email,subject,client_id,contact_id,tenant_id,provider_message_id').eq('id',b.id).eq('direction','inbound').maybeSingle()
   if(r.error||!r.data||!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(r.data.sender_email))throw invalid()
   const attachments=Array.isArray(b.attachments)?b.attachments:[]
   if(attachments.length>5||attachments.some((x:any)=>!x||!nameValid(x.filename,160)||!['application/pdf','image/png','image/jpeg','text/plain'].includes(x.contentType)||typeof x.contentBase64!=='string'||!/^[A-Za-z0-9+/]+={0,2}$/.test(x.contentBase64))||attachments.reduce((n:number,x:any)=>n+x.contentBase64.length,0)>1500000)throw invalid()
   const msg=r.data,reference='R7-REPLY-'+b.requestId
   if(!msg.thread_key){const patched=await db.from('angelcare360_operator_email_messages').update({thread_key:'R7-THREAD-'+msg.id}).eq('id',msg.id).is('thread_key',null);if(patched.error)throw new MarketplaceError('CONFLICT','Fil de discussion indisponible.')}
   const reply=await db.from('angelcare360_operator_email_messages').upsert({message_reference:reference,direction:'outbound',thread_key:msg.thread_key||'R7-THREAD-'+msg.id,in_reply_to:msg.provider_message_id,mailbox_key:'IT_SUPPORT',mailbox_email:'it.support@angelcarehub.ma',sender_email:'it.support@angelcarehub.ma',recipient_emails:[msg.sender_email],subject:('Re: '+msg.subject).replace(/[\r\n]/g,' ').slice(0,180),body_text:b.body,client_id:msg.client_id,contact_id:msg.contact_id,tenant_id:msg.tenant_id,status:'queued',delivery_state:'queued',attachments:attachments.map((x:any)=>({filename:x.filename,contentType:x.contentType,contentBase64:x.contentBase64})),metadata:{source:'r7_reply'},created_by:actor},{onConflict:'message_reference',ignoreDuplicates:true})
   if(reply.error)throw new MarketplaceError('CONFLICT','Réponse non enregistrée.')
   return ok(true)
  }
  if(b.op==='bulk-directory'){
   if(!['move','archive','restore','duplicate'].includes(b.action)||!Array.isArray(b.ids)||b.ids.length<1||b.ids.length>1000||!b.ids.every(uuid))throw invalid()
   const r=await db.rpc('ac_ec_r7_bulk_directory',{p_world:b.world,p_actor:actor,p_op:b.action,p_ids:b.ids,p_parent:optionalId(b.parent)})
   if(r.error)throw new MarketplaceError('CONFLICT','Lot non modifié. Vérifiez les dossiers et la destination.')
   return ok(r.data)
  }
  if(b.op==='reschedule'){
   if(!uuid(b.id)||typeof b.at!=='string'||!Number.isFinite(Date.parse(b.at)))throw invalid()
   const r=await db.rpc('ac_ec_r7_reschedule',{p_world:b.world,p_actor:actor,p_id:b.id,p_at:new Date(b.at).toISOString()})
   if(r.error)throw new MarketplaceError('CONFLICT','La campagne est déjà démarrée ou la date est invalide.')
   return ok(r.data)
  }
  if(b.op==='retry'){
   if(!Array.isArray(b.ids)||b.ids.length<1||b.ids.length>1000||!b.ids.every(uuid))throw invalid()
   const r=await db.rpc('ac_ec_r7_retry',{p_world:b.world,p_actor:actor,p_ids:b.ids})
   if(r.error)throw new MarketplaceError('CONFLICT','Relance indisponible.')
   return ok(r.data)
  }
  if(b.op==='consent'){
   if(!uuid(b.contact)||!['opt_in','opt_out'].includes(b.state)||!nameValid(b.evidence,500)||typeof b.tracking!=='boolean')throw invalid()
   const r=await db.rpc('ac_ec_r7_consent',{p_world:b.world,p_actor:actor,p_contact:b.contact,p_state:b.state,p_evidence:b.evidence,p_tracking:b.tracking})
   if(r.error)throw new MarketplaceError('CONFLICT','Consentement non enregistré ou suppression existante.')
   return ok(r.data)
  }
  if(b.op==='native-publish'){
   if(b.world!=='angelcare'||typeof b.event!=='string'||!Object.hasOwn(customerEmailDefinitions,b.event)||!['fr','en','ar'].includes(b.locale)||!nameValid(b.subject,180)||!nameValid(b.html,50000)||!nameValid(b.body,50000)||b.body.split('{{native_content}}').length!==2||/[\r\n]/.test(b.subject))throw invalid()
   let html;try{html=nativeWrapper(b.html)}catch{throw invalid()}
   const r=await db.rpc('ac_ec_r7_native_publish',{p_event:b.event,p_locale:b.locale,p_subject:b.subject,p_html:html,p_text:b.body,p_actor:actor})
   if(r.error)throw new MarketplaceError('CONFLICT','Version native non publiée.')
   return ok(r.data)
  }
  if(b.op==='template'){
   if(!nameValid(b.name,160)||!nameValid(b.subject,180)||!nameValid(b.body,50000)||!['fr','en','ar'].includes(b.locale)||/[\r\n]/.test(b.subject))throw invalid()
   let html:string|null=null;if(typeof b.html==='string'&&b.html.trim()){try{html=sanitizeRichHtml(b.html)}catch{throw invalid()}}
   const r=await db.rpc('ac_ec_r7_template_html',{p_world:b.world,p_actor:actor,p_name:b.name,p_locale:b.locale,p_subject:b.subject,p_body:b.body,p_html:html})
   if(r.error)throw new MarketplaceError('CONFLICT','Version non enregistrée.')
   return ok(r.data)
  }
  if(b.op==='newsletter-draft'){
   if(b.world!=='kidflix'||!nameValid(b.name,160)||!uuid(b.home)||!uuid(b.template)||typeof b.at!=='string'||!Number.isFinite(Date.parse(b.at)))throw invalid()
   const r=await db.rpc('ac_ec_r7_newsletter_prepare',{p_actor:actor,p_name:b.name,p_home:b.home,p_template:b.template,p_at:new Date(b.at).toISOString()})
   if(r.error)throw new MarketplaceError('CONFLICT','Newsletter non enregistrée.')
   return ok(r.data)
  }
  if(b.op==='series-create'){
   if(!nameValid(b.name,160)||!uuid(b.resource)||!uuid(b.template)||!['daily','weekly'].includes(b.frequency)||typeof b.at!=='string'||!Number.isFinite(Date.parse(b.at)))throw invalid()
   const r=await db.rpc('ac_ec_r7_series_prepare',{p_world:b.world,p_actor:actor,p_name:b.name,p_resource:b.resource,p_template:b.template,p_frequency:b.frequency,p_next:new Date(b.at).toISOString()})
   if(r.error)throw new MarketplaceError('CONFLICT','Série non enregistrée. Vérifiez la date et les références.')
   return ok(r.data)
  }
  if(b.op==='series-action'){
   if(!uuid(b.id)||!['pause','resume','cancel'].includes(b.action))throw invalid()
   const r=await db.rpc('ac_ec_r7_series_action',{p_world:b.world,p_actor:actor,p_id:b.id,p_action:b.action})
   if(r.error)throw new MarketplaceError('CONFLICT','État de la série incompatible.')
   return ok(r.data)
  }
  if(b.op==='campaign-draft'){
   if(!nameValid(b.name,160)||!uuid(b.resource)||!uuid(b.template)||typeof b.at!=='string'||!Number.isFinite(Date.parse(b.at)))throw invalid()
   const r=await db.rpc('ac_ec_r7_campaign_prepare',{p_world:b.world,p_actor:actor,p_id:optionalId(b.id),p_name:b.name,p_resource:b.resource,p_template:b.template,p_at:new Date(b.at).toISOString()})
   if(r.error)throw new MarketplaceError('CONFLICT','Brouillon non enregistré.')
   return ok(r.data)
  }
  if(b.op==='campaign-action'){
   if(!uuid(b.id)||!['schedule','pause','resume','cancel'].includes(b.action))throw invalid()
   if(['schedule','resume'].includes(b.action)&&process.env.ANGELCARE_EMAILING_CENTER_R7_CAMPAIGNS_ENABLED!=='true')throw new MarketplaceError('FEATURE_DISABLED','Envoi non activé.')
   const r=await db.rpc('ac_ec_r7_campaign_action',{p_world:b.world,p_actor:actor,p_id:b.id,p_op:b.action})
   if(r.error)throw new MarketplaceError('CONFLICT','État incompatible ou aucun destinataire éligible.')
   return ok(r.data)
  }
  if(b.op==='import-batch'){
   if(!Array.isArray(b.files)||b.files.length<1||b.files.length>30||!b.files.every((f:any)=>f&&uuid(f.requestId)&&nameValid(f.name,200)&&Array.isArray(f.emails)&&f.emails.length>=1&&f.emails.every((x:unknown)=>typeof x==='string'&&x.length<=2000))||b.files.reduce((n:number,f:any)=>n+f.emails.length,0)>10000)throw invalid()
   if(b.locale!=null&&!['fr','en','ar'].includes(b.locale)||b.country!=null&&!/^[A-Z]{2}$/.test(b.country)||b.region!=null&&(typeof b.region!=='string'||b.region.length>120))throw invalid()
   const r=await db.rpc('ac_ec_r7_import_batch',{p_world:b.world,p_actor:actor,p_parent:optionalId(b.parent),p_locale:b.locale??null,p_country:b.country??null,p_region:b.region??null,p_files:b.files})
   if(r.error)throw new MarketplaceError('CONFLICT','Lot non enregistré. Aucun fichier partiel créé.')
   return ok(r.data)
  }
  if(b.op==='import'){
   if(!uuid(b.requestId)||typeof b.name!=='string'||b.name.trim().length<1||b.name.length>200||!Array.isArray(b.emails)||b.emails.length<1||b.emails.length>10000||!b.emails.every((x:unknown)=>typeof x==='string'&&x.length<=2000))throw invalid()
   if(b.locale!=null&&!['fr','en','ar'].includes(b.locale)||b.country!=null&&!/^[A-Z]{2}$/.test(b.country)||b.region!=null&&(typeof b.region!=='string'||b.region.length>120))throw invalid()
   const r=await db.rpc('ac_ec_r7_import',{p_world:b.world,p_actor:actor,p_request:b.requestId,p_parent:optionalId(b.parent),p_name:b.name,p_locale:b.locale??null,p_country:b.country??null,p_region:b.region??null,p_emails:b.emails})
   if(r.error)throw new MarketplaceError('CONFLICT','Import non enregistré. Vérifiez le dossier et le lot.')
   return ok(r.data)
  }
  if(!['create','move','rename','archive','restore'].includes(b.op))throw invalid()
  if(['create','rename'].includes(b.op)&&(typeof b.name!=='string'||!b.name.trim()||b.name.length>200))throw invalid()
  if(b.op!=='create'&&!uuid(b.id))throw invalid()
  const r=await db.rpc('ac_ec_r7_directory',{p_world:b.world,p_actor:actor,p_op:b.op,p_id:optionalId(b.id),p_parent:optionalId(b.parent),p_name:typeof b.name==='string'?b.name:null})
  if(r.error)throw new MarketplaceError('CONFLICT','Opération non enregistrée. Vérifiez le dossier, son contenu et son état.')
  return ok(r.data)
 }catch(e){return apiFailure(e)}
}
