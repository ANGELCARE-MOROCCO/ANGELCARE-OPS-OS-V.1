import {requireMarketplaceApiContext} from '@/angelcare-marketplace/auth/context'
import {scopeKey} from '@/angelcare-marketplace/digital-customer-experience/repository'
import {kinds} from '@/angelcare-marketplace/kidflix/bd-network/registry-contract'
import {createServiceClient} from '@/lib/supabase/server'
import {apiFailure} from '@/angelcare-marketplace/server/request'
import {MarketplaceError} from '@/angelcare-marketplace/server/errors'
import {BD_FOT} from '@/angelcare-marketplace/kidflix/bd-network/fot-catalog'
import {renderBDFot,zipFiles} from '@/angelcare-marketplace/kidflix/bd-network/fot-pdf'
import type {Input,Snapshot} from '@/angelcare-marketplace/kidflix/bd-network/fot-data'
export const dynamic='force-dynamic'
export const runtime='nodejs'
const fail=(s:string):never=>{throw new MarketplaceError('VALIDATION_ERROR',s)}
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
function day(s:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return fail('Date UTC invalide');const d=new Date(s+'T00:00:00Z');if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==s)return fail('Date UTC invalide');return d.toISOString()}
export async function GET(request:Request){
 try{
 const c=await requireMarketplaceApiContext('marketplace.digital_experience.view')
 const q=new URL(request.url).searchParams,mode=q.get('mode')||'blank',id=q.get('id')||'all',kind=q.get('format')||'pdf'
 if(!['blank','native','target'].includes(mode)||!['pdf','zip'].includes(kind)||(id!=='all'&&!BD_FOT.some(x=>x.id===id)))return fail('Document / mode invalide')
 const filters:Record<string,string>={}
 for(const k of ['kind','category','reference','state','batch','manifest','entity','actor']){const x=q.get(k)?.trim();if(x){if(x.length>200)return fail('Filtre trop long');filters[k]=x}}
 if(filters.kind&&!kinds.some(k=>k===filters.kind)||filters.reference&&!['all','assigned','empty'].includes(filters.reference)||filters.state&&!['all','unconfigured','running','waiting_reference','waiting_entity','waiting_positive_base','stopped','expired','limit'].includes(filters.state)||['batch','manifest','entity','actor'].some(k=>filters[k]&&!uuid.test(filters[k])))return fail('Périmètre invalide')
 const now=new Date(),today=now.toISOString().slice(0,10),tomorrow=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()+1)).toISOString().slice(0,10)
 const from=day(q.get('from')||today),to=day(q.get('to')||tomorrow)
 if(Date.parse(to)<=Date.parse(from)||Date.parse(to)-Date.parse(from)>366*86400000)return fail('Période : 1–366 jours, fin exclusive')
 if(mode==='target'&&!Object.entries(filters).some(([k,v])=>v!=='all')&&!q.has('from'))return fail('Sélection ciblée requise')
 let snapshot:Snapshot|null=null
 if(mode!=='blank'){const db=await createServiceClient();const r=await db.rpc('ac_kidflix_bd_fot_r2',{p_scope:scopeKey(c),p_filter:filters,p_from:from,p_to:to});if(r.error)throw Error(r.error.message);snapshot=r.data as Snapshot;if(!snapshot||!Array.isArray(snapshot.rows)||typeof snapshot.revision!=='string')throw Error('BD_FOT_SNAPSHOT_INVALID')}
 const input:Input={mode:mode as Input['mode'],filters,from,to,snapshot},specs=id==='all'?BD_FOT:BD_FOT.filter(x=>x.id===id)
 const files:{name:string;data:Uint8Array}[]=[]
 if(kind==='zip')for(const spec of specs)files.push({name:spec.id+'.pdf',data:await renderBDFot([spec],input)})
 const bytes=kind==='zip'?zipFiles(files):await renderBDFot(specs,input)
 return new Response(new Uint8Array(bytes),{headers:{'content-type':kind==='zip'?'application/zip':'application/pdf','content-disposition':(kind==='zip'||q.get('download')==='1'?'attachment':'inline')+'; filename="'+(id==='all'?'KIDFLIX-BD-FOT-R02':id)+'-'+mode+'.'+kind+'"','cache-control':'private, no-store','x-content-type-options':'nosniff'}})
 }catch(e){return apiFailure(e)}
}
