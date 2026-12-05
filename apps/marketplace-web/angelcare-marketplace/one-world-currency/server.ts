
import { createServiceClient } from '@/lib/supabase/server'
import { MarketplaceError } from '../server/errors'
import { calculateMadQuote } from './finance'
type Row=Record<string,unknown>
const txt=(v:unknown)=>String(v??'').trim()
const int=(v:unknown)=>{const n=Number(v);if(!Number.isSafeInteger(n))throw new MarketplaceError('VALIDATION_ERROR','Invalid integer');return n}
function fail(e:unknown):never{throw new MarketplaceError('INTERNAL_ERROR','ONE WORLD database operation failed',{cause:e})}
export async function snapshot(){
 const db=await createServiceClient()
 const [countries,rates,batches,margins,audit,config,markets]=await Promise.all([
  db.from('ac_owc_countries').select('*').order('name').limit(1000),
  db.from('ac_owc_rates').select('*').order('created_at',{ascending:false}).limit(1500),
  db.from('ac_owc_rate_batches').select('*').order('created_at',{ascending:false}).limit(150),
  db.from('ac_owc_margin_rules').select('*').order('updated_at',{ascending:false}).limit(500),
  db.from('ac_owc_audit').select('*').order('created_at',{ascending:false}).limit(100),
  db.from('ac_owc_configuration').select('*').eq('id',1).single(),
  db.from('ac_owc_market_projection_r4').select('*').order('name').limit(1000)
 ])
 for(const r of [countries,rates,batches,margins,audit,config,markets])if(r.error)fail(r.error)
 return {countries:countries.data||[],rates:rates.data||[],batches:batches.data||[],margins:margins.data||[],audit:audit.data||[],config:config.data,markets:markets.data||[]}
}
async function audit(db:any,actor:string,action:string,entity:string,entity_id:string,after_value:Row,reason=''){
 const r=await db.from('ac_owc_audit').insert({actor_id:actor,action,entity,entity_id,after_value,reason})
 if(r.error)fail(r.error)
}
export async function mutate(input:Row,actor:string):Promise<any>{
 const action=txt(input.action),db=await createServiceClient()
 if(action==='saveSettings'){
  const mode=txt(input.mode),safe_zone_bp=int(input.safeZoneBp),max_age_days=int(input.maxAgeDays)
  if(!['shadow','live'].includes(mode)||safe_zone_bp<0||safe_zone_bp>10000||max_age_days<1||max_age_days>90)throw new MarketplaceError('VALIDATION_ERROR','Invalid currency settings')
  const row={mode,safe_zone_bp,max_age_days,allow_stale_display:input.allowStaleDisplay===true,updated_at:new Date().toISOString()}
  const r=await db.from('ac_owc_configuration').update(row).eq('id',1).select('*').single()
  if(r.error)fail(r.error);await audit(db,actor,action,'configuration','1',row);return r.data
 }
 if(action==='setMarginEnabled'){
  const id=txt(input.id),enabled=input.enabled===true
  const r=await db.from('ac_owc_margin_rules').update({enabled,updated_by:actor,updated_at:new Date().toISOString()}).eq('id',id).select('*').single()
  if(r.error)fail(r.error);await audit(db,actor,action,'margin_rule',id,{enabled});return r.data
 }
 if(action==='saveCountry'){
  const code=txt(input.code).toUpperCase(),currency=txt(input.currency).toUpperCase()
  if(!/^[A-Z]{2}$/.test(code)||!/^[A-Z]{3}$/.test(currency))throw new MarketplaceError('VALIDATION_ERROR','Invalid ISO country/currency')
  const uplift_bp=int(input.upliftBp)
  if(uplift_bp<=-10000||uplift_bp>=100000)throw new MarketplaceError('VALIDATION_ERROR','Invalid uplift')
  const row={code,name:txt(input.name).slice(0,120),region:txt(input.region).slice(0,80),currency,uplift_bp,enabled:input.enabled!==false,updated_by:actor,updated_at:new Date().toISOString()}
  if(!row.name||!row.region)throw new MarketplaceError('VALIDATION_ERROR','Name and region required')
  const r=await db.from('ac_owc_countries').upsert(row,{onConflict:'code'}).select('*').single()
  if(r.error)fail(r.error);await audit(db,actor,action,'country',code,row);return r.data
 }
 if(action==='saveMargin'){
  const scope=txt(input.scope),key=txt(input.key),uplift_bp=int(input.upliftBp)
  if(!['global','region','country'].includes(scope)||!key||uplift_bp<=-10000||uplift_bp>=100000)throw new MarketplaceError('VALIDATION_ERROR','Invalid margin rule')
  const row={scope,scope_key:key,uplift_bp,enabled:true,created_by:actor,updated_by:actor,updated_at:new Date().toISOString()}
  const r=await db.from('ac_owc_margin_rules').upsert(row,{onConflict:'scope,scope_key'}).select('*').single()
  if(r.error)fail(r.error);await audit(db,actor,action,'margin_rule',scope+':'+key,row);return r.data
 }
 if(action==='fetchRates'){
  const status=async(ok:boolean,message:string|null)=>{const r=await db.from('ac_owc_configuration').update({last_sync_at:new Date().toISOString(),last_sync_status:ok?'success':'failed',last_sync_error:message,updated_at:new Date().toISOString()}).eq('id',1);if(r.error)fail(r.error)}
  try{
   const response=await fetch('https://api.frankfurter.dev/v2/rates?base=USD',{signal:AbortSignal.timeout(12000),cache:'no-store',headers:{accept:'application/json'}})
   if(!response.ok)throw Error('FX source unavailable: '+response.status)
   const result:unknown=await response.json()
   if(!Array.isArray(result))throw Error('Invalid FX response')
   const latest=new Map<string,Row>()
   for(const x of result as Row[]){if(x.base!=='USD'||typeof x.quote!=='string'||!/^[A-Z]{3}$/.test(x.quote)||x.quote==='USD'||typeof x.rate!=='number'||!Number.isFinite(x.rate)||x.rate<=0||!/^\d{4}-\d{2}-\d{2}$/.test(txt(x.date)))continue
    const c=x.quote,old=latest.get(c);if(!old||txt(x.date)>txt(old.observed_on))latest.set(c,{currency:c,rate:x.rate.toFixed(12),observed_on:txt(x.date)})
   }
   if(!latest.has('MAD'))throw Error('MAD anchor missing; previous rates retained')
   const result2=await mutate({action:'publishRates',source:'frankfurter',label:'Frankfurter USD reference '+new Date().toISOString().slice(0,10),rows:[...latest.values()]},actor)
   await status(true,null);return result2
  }catch(e){await status(false,e instanceof Error?e.message:String(e));throw e}
 }
 if(action==='stageRates'||action==='publishRates'){
  const source=txt(input.source)
  if(!['manual','csv','frankfurter'].includes(source))throw new MarketplaceError('VALIDATION_ERROR','Invalid rate source')
  if(!Array.isArray(input.rows)||input.rows.length===0||input.rows.length>300)throw new MarketplaceError('VALIDATION_ERROR','1-300 rates required')
  const seen=new Set<string>(),rows:Row[]=[]
  for(const x of input.rows as Row[]){
   const c=txt(x.currency).toUpperCase(),r=txt(x.rate),day=txt(x.observed_on)
   if(!/^[A-Z]{3}$/.test(c)||seen.has(c)||!/^\d+(\.\d{1,12})?$/.test(r)||Number(r)<=0||!/^\d{4}-\d{2}-\d{2}$/.test(day))throw new MarketplaceError('VALIDATION_ERROR','Invalid/duplicate currency, rate or date')
   if(c==='USD')throw new MarketplaceError('VALIDATION_ERROR','USD identity rate is immutable')
   if(new Date(day+'T00:00:00Z').getTime()>Date.now())throw new MarketplaceError('VALIDATION_ERROR','Future observed date')
   seen.add(c);rows.push({currency:c,rate:r,observed_on:day,source,status:'staged'})
  }
  if(action==='publishRates'){
   const r=await db.rpc('ac_owc_publish_rates_r4',{p_rows:rows,p_source:source,p_label:txt(input.label)||source+' batch',p_actor:actor})
   if(r.error)fail(r.error);return r.data
  }
  const b=await db.from('ac_owc_rate_batches').insert({source,label:txt(input.label)||source+' batch',created_by:actor}).select('*').single()
  if(b.error||!b.data)fail(b.error)
  const inserted=await db.from('ac_owc_rates').insert(rows.map(x=>({...x,batch_id:b.data.id})))
  if(inserted.error)fail(inserted.error)
  await audit(db,actor,action,'rate_batch',b.data.id,{source,count:rows.length})
  return {batch:b.data,count:rows.length}
 }
 if(action==='approveRates'){
  const id=txt(input.batchId)
  if(!/^[\da-f-]{36}$/i.test(id))throw new MarketplaceError('VALIDATION_ERROR','Invalid batch ID')
  const b=await db.from('ac_owc_rate_batches').select('*').eq('id',id).single()
  if(b.error||!b.data)fail(b.error)
  // Same authorized administrator may activate a staged rate batch.
  const r=await db.rpc('ac_owc_activate_batch',{p_batch:id,p_actor:actor})
  if(r.error)fail(r.error)
  return {activated:Number(r.data)}
 }
 if(action==='simulate'){
  const code=txt(input.country).toUpperCase()
  const p=await db.from('ac_owc_market_projection_r4').select('*').eq('code',code).eq('enabled',true).maybeSingle()
  if(p.error)fail(p.error);if(!p.data)throw new MarketplaceError('NOT_FOUND','Enabled country not configured')
  const c=p.data,mad=txt(input.mad)
  const [anchor,target]=c.currency==='MAD'?[{data:{rate:1}},{data:{rate:1}}]:await Promise.all([
   db.from('ac_owc_rates').select('rate').eq('currency','MAD').eq('status','active').maybeSingle(),
   db.from('ac_owc_rates').select('rate').eq('currency',c.currency).eq('status','active').maybeSingle()
  ])
  if(!anchor.data||!target.data)throw new MarketplaceError('NOT_READY','Missing active FX reference')
  const upliftBp=Number(c.margin_bp)+Number(c.buffer_bp)
  const quote=calculateMadQuote({mad,madPerUsd:String(anchor.data.rate),targetPerUsd:String(target.data.rate),currency:c.currency,upliftBp})
  const snap={country_code:code,operator_id:actor,base_mad:mad,base_usd:c.currency==='MAD'?quote.usd:quote.usd,display_currency:c.currency,rate:String(c.mad_rate),uplift_bp:upliftBp,result_minor:quote.minor,rate_id:c.rate_id}
  // Legacy base_usd is retained for history. For domestic simulations calculate the USD equivalent if available.
  if(c.currency==='MAD'){const a=await db.from('ac_owc_rates').select('rate').eq('currency','MAD').eq('status','active').maybeSingle();if(a.data)snap.base_usd=calculateMadQuote({mad,madPerUsd:String(a.data.rate),targetPerUsd:'1',currency:'USD',upliftBp:0}).usd;else snap.base_usd='N/A'}
  const saved=await db.from('ac_owc_simulations').insert(snap).select('id').single()
  if(saved.error)fail(saved.error)
  return {...quote,country:code,mad,rate:String(c.mad_rate),upliftBp,simulationId:saved.data?.id,mode:c.mode,stale:c.stale}

 }
 throw new MarketplaceError('VALIDATION_ERROR','Unknown operation')
}
