import {randomUUID} from 'node:crypto'
import {createServiceClient} from '@/lib/supabase/server'
import {countryForHeaders} from '../visitor-country/lookup'
import {MarketplaceError} from '../server/errors'
import {publicRouteR18,dimensionR18,hostR18,kindsR18,kidflixCategoriesR18,type RowR18,type SnapshotR18} from './unified-policy-r18'
const obj=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{}
const str=(v:unknown)=>typeof v==='string'?v:''
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
function hostname(r:Request){return hostR18(r.headers.get('x-forwarded-host')?.split(',')[0]||r.headers.get('host')||new URL(r.url).hostname)}
export async function recordUnifiedR18(input:Record<string,unknown>,r:Request){
 if(!Array.isArray(input.events)||!input.events.length||input.events.length>50)throw new MarketplaceError('VALIDATION_ERROR','Expected 1–50 telemetry events.')
 const country=await countryForHeaders(r.headers),host=hostname(r)
 const rows:RowR18[]=input.events.flatMap(value=>{const e=obj(value),route=publicRouteR18(str(e.pathname));if(!route||!uuid.test(str(e.id))||!kindsR18.has(str(e.kind))||e.kind==='document_request')return []
 const key=(v:unknown)=>/^[a-z0-9-]{1,100}$/i.test(str(v))?str(v):null
 return [{id:str(e.id),world:route.world,hostname:host,pathname:route.path,category:route.world==='kidflix'&&Boolean(route.resource)&&kidflixCategoriesR18.has(str(e.category))?str(e.category):route.category,resource:route.resource||dimensionR18(e.resource,100),kind:str(e.kind),country:country.code||'??',source:dimensionR18(e.source)||'Direct',medium:dimensionR18(e.medium),campaign:dimensionR18(e.campaign),qr:dimensionR18(e.qr),platform:['android-app','android-browser','android-webview','ios-browser','desktop-browser'].includes(str(e.platform))?str(e.platform):'unknown',session_key:route.world==='kidflix'?null:key(e.session_key),visitor_key:route.world==='kidflix'?null:key(e.visitor_key)}]})
 const db=await createServiceClient(),{data,error}=await db.rpc('angelcare_xray_ingest_r18',{p_events:rows,p_received:input.events.length})
 if(error)throw new MarketplaceError('CONFIGURATION_ERROR','X-Ray R18 ingestion unavailable. Apply the R18 SQL package.',{cause:error,retryable:true})
 return {...obj(data),acknowledged:input.events.length}
}
export async function recordUnifiedOriginR18(r:Request){const route=publicRouteR18(new URL(r.url).pathname);if(!route)return;const country=await countryForHeaders(r.headers),db=await createServiceClient();const {error}=await db.rpc('angelcare_xray_ingest_r18',{p_received:1,p_events:[{id:randomUUID(),world:route.world,hostname:hostname(r),pathname:route.path,category:route.category,resource:route.resource,kind:'document_request',country:country.code||'??',source:'Origin',medium:'',campaign:'',qr:'',platform:'server',session_key:null,visitor_key:null}]});if(error)throw Error('X-Ray R18 origin ingestion unavailable: '+error.code)}
export async function getUnifiedR18(r:Request):Promise<SnapshotR18>{const q=new URL(r.url).searchParams,minutes=Number(q.get('window')||1440),world=q.get('world')||'',country=q.get('country')||'',before=q.get('beforeAt')||null,id=q.get('beforeId')||null
 if(!Number.isFinite(minutes)||minutes<5||minutes>43200||world&&!['angelcare','kidflix','jobkix','sanila'].includes(world)||country&&!/^(?:[A-Z]{2}|\?\?)$/.test(country)||Boolean(before)!==Boolean(id)||before&&!Number.isFinite(Date.parse(before))||id&&!uuid.test(id))throw new MarketplaceError('VALIDATION_ERROR','Invalid X-Ray filters or register cursor.')
 const db=await createServiceClient(),{data,error}=await db.rpc('angelcare_xray_snapshot_r18',{p_minutes:Math.round(minutes),p_world:world,p_host:hostR18(q.get('host')||''),p_country:country,p_campaign:dimensionR18(q.get('campaign')||''),p_before_at:before,p_before_id:id});if(error)throw new MarketplaceError('CONFIGURATION_ERROR','X-Ray R18 authority unavailable. Apply the R18 SQL package.',{cause:error,retryable:true});return data as SnapshotR18
}
