import 'server-only'
import {createServiceClient} from '@/lib/supabase/server'
import type {SanilaAdminRow} from './types'

const requestCols='id,public_reference,full_name,email,phone,organization,city,status,source_route,message,source_metadata,admin_notes,linked_customer_account_id,linked_journey_id,created_at,updated_at'
const grantCols='id,config_id,public_inquiry_id,requester_name,requester_email,requester_phone,approval_state,policy_type,max_uses,activation_duration_minutes,absolute_expires_at,status,pin_last4,used_count,activated_at,effective_expires_at,last_access_at,notes,created_at,updated_at'
const sessionCols='id,grant_id,school_id,activated_at,effective_expires_at,last_seen_at,revoked_at,created_at'
const eventCols='id,grant_id,public_inquiry_id,event_type,severity,metadata,created_at'
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const choices={
 requests:['new','triaged','in_progress','qualified','closed','spam'],
 grants:['draft','ready','active','suspended','revoked','expired','used','exhausted'],
 prospects:['draft','ready','active','suspended','revoked','expired','used','exhausted'],
 sessions:['unexpired','expired','revoked'],
 audit:['info','notice','warning','error','critical'],
} as const
export type SanilaRecordKind=keyof typeof choices
const text=(r:SanilaAdminRow,k:string)=>String(r[k]??'')
const list=(x:unknown):SanilaAdminRow[]=>Array.isArray(x)?x as SanilaAdminRow[]:[]
export async function readSanilaRecords(params:URLSearchParams){
 const kind=params.get('kind') as SanilaRecordKind
 if(!Object.hasOwn(choices,kind))throw Error('Registre SANILA invalide.')
 const page=Math.max(1,Math.min(100000,Math.floor(Number(params.get('page'))||1)))
 const rawSize=Number(params.get('size')),size=[25,50,100].includes(rawSize)?rawSize:50
 const from=(page-1)*size,status=params.get('status')||'all'
 if(status!=='all'&&!(choices[kind] as readonly string[]).includes(status))throw Error('Filtre invalide.')
 const raw=(params.get('q')||'').trim().slice(0,120),q=raw.replace(/[(),.%_*"\\]/g,' ').trim()
 const db=await createServiceClient()
 let config:SanilaAdminRow|null=null
 if(kind!=='requests'){
  const r=await db.from('sanila_demo_configs').select('id,active,access_status,safety_status').eq('classification','master_demo').eq('active',true).maybeSingle()
  if(r.error)throw r.error
  config=r.data
  if(!config)return {rows:[],total:0,page,size,choices:choices[kind],eventCoverage:'none'}
 }
 let query=kind==='requests'?db.from('angelcare_marketplace_public_inquiries').select(requestCols,{count:'exact'}).like('source_route','/angelcare-marketplace/fr/sanila/%'):
 kind==='sessions'?db.from('sanila_demo_sessions').select(sessionCols,{count:'exact'}).eq('config_id',config!.id):
 kind==='audit'?db.from('sanila_demo_access_events').select(eventCols,{count:'exact'}).eq('config_id',config!.id):
 db.from('sanila_demo_access_grants').select(grantCols,{count:'exact'}).eq('config_id',config!.id)
 if(kind==='requests'&&params.get('demo')==='1')query=query.eq('source_route','/angelcare-marketplace/fr/sanila/demonstration')
 if(kind==='sessions'){
  if(status==='revoked')query=query.not('revoked_at','is',null)
  if(status==='expired')query=query.is('revoked_at',null).lte('effective_expires_at',new Date().toISOString())
  if(status==='unexpired')query=query.is('revoked_at',null).gt('effective_expires_at',new Date().toISOString())
 }else if(status!=='all')query=query.eq(kind==='audit'?'severity':'status',status)
 if(raw){
  if(uuid.test(raw))query=kind==='sessions'||kind==='audit'?query.or('id.eq.'+raw+',grant_id.eq.'+raw):query.eq('id',raw)
  else if(q){
   const searchCols=kind==='requests'?['public_reference','organization','full_name','email','phone','city']:kind==='audit'?['event_type','severity']:kind==='sessions'?[]:['requester_name','requester_email','requester_phone']
   if(searchCols.length)query=query.or(searchCols.map(k=>k+'.ilike.%'+q+'%').join(','))
   else return {rows:[],total:0,page,size,choices:choices[kind],eventCoverage:'none'}
  }
 }
 const r=await query.order('created_at',{ascending:false}).order('id',{ascending:false}).range(from,from+size-1)
 if(r.error)throw r.error
 let rows=list(r.data),eventCoverage='none'
 if(kind==='sessions')rows=rows.map(v=>({...v,state:v.revoked_at?'Révoquée':Date.parse(text(v,'effective_expires_at'))<=Date.now()?'Expirée':'Non expirée'}))
 if(kind==='prospects'&&rows.length){
  const ids=rows.map(v=>String(v.id)),events:SanilaAdminRow[]=[]
  // Load actual events for this page, with an explicit coverage marker if a large event history is truncated.
  for(let offset=0;offset<10000;offset+=1000){
   const e=await db.from('sanila_demo_access_events').select(eventCols).eq('config_id',config!.id).in('grant_id',ids).order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+999)
   if(e.error)throw e.error
   const batch=list(e.data);events.push(...batch);if(batch.length<1000){eventCoverage='complete';break}eventCoverage='limited'
  }
  rows=rows.map(g=>{
   const timeline=events.filter(e=>e.grant_id===g.id),modules=new Set<string>(),favorites=new Set<string>(),questions:string[]=[],priorities=new Set<string>(),journeys=new Set<string>();let intent=''
   for(const e of [...timeline].reverse()){
    const m=e.metadata&&typeof e.metadata==='object'?e.metadata as Record<string,unknown>:{},id=String(m.module_id||'')
    if(e.event_type==='experience_module_visited'&&id)modules.add(id)
    if(e.event_type==='experience_favorite_set'&&id){if(m.enabled)favorites.add(id);else favorites.delete(id)}
    if(e.event_type==='experience_question_added'&&m.question)questions.push(String(m.question))
    if(e.event_type==='experience_priority_set'&&m.priority){if(m.enabled)priorities.add(String(m.priority));else priorities.delete(String(m.priority))}
    if(e.event_type==='experience_journey_selected'&&m.journey_id)journeys.add(String(m.journey_id))
    if(e.event_type==='experience_conversion_intent')intent=String(m.intent||'')
   }
   return {...g,modules:modules.size,favorites:favorites.size,questions:questions.length,intent,question_list:questions,modules_list:[...modules],favorite_list:[...favorites],priority_list:[...priorities],journey_list:[...journeys],timeline:timeline.slice(0,100)}
  })
 }
 return {rows,total:r.count??rows.length,page,size,choices:choices[kind],eventCoverage}
}
