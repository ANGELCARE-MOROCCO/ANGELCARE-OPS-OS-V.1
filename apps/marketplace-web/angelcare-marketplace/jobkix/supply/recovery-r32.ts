import 'server-only';
import {lookup} from 'node:dns/promises';
import {request} from 'node:https';
import {BlockList,isIP} from 'node:net';
import {createHash} from 'node:crypto';
import {createServiceClient} from '@/lib/supabase/server';
import {normalizeSourceCountry} from './country-normalization-r28';
import {prepareRobotSource} from './robot/prepare-r3';
type Row=Record<string,unknown>;
const obj=(x:unknown):Row=>x!==null&&typeof x==='object'&&!Array.isArray(x)?x as Row:{};
const str=(x:unknown)=>typeof x==='string'?x.trim():'';
const missing=(x:unknown)=>!str(x)||['unknown','n/a','null','confidential','undisclosed'].includes(str(x).toLowerCase());
const blocked=new BlockList();
for(const [ip,bits] of [['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],['169.254.0.0',16],['172.16.0.0',12],['192.0.0.0',24],['192.0.2.0',24],['192.168.0.0',16],['198.18.0.0',15],['198.51.100.0',24],['203.0.113.0',24],['224.0.0.0',3]] as const)blocked.addSubnet(ip,bits,'ipv4');
const publicV6=new BlockList();publicV6.addSubnet('2000::',3,'ipv6');
const blockedV6=new BlockList();for(const [ip,bits] of [['2001::',23],['2001:db8::',32],['2002::',16]] as const)blockedV6.addSubnet(ip,bits,'ipv6');
function permittedUrl(value:string,endpoint:string):URL{
 const u=new URL(value),s=new URL(endpoint);
 if(u.protocol!=='https:'||s.protocol!=='https:'||u.hostname!==s.hostname||u.username||u.password||u.port&&u.port!=='443'||isIP(u.hostname)||!u.hostname.includes('.')||/\.(local|internal|localhost)$/i.test(u.hostname))throw Error('DIRECT_SOURCE_SCOPE_UNAVAILABLE');
 return u;
}
// Only approved source origin; public IP pinned; no credentials or redirects.
async function fetchPage(u:URL):Promise<string>{
 const addresses=await Promise.race([lookup(u.hostname,{all:true}),new Promise<never>((_,reject)=>{const timer=setTimeout(()=>reject(Error('DNS_TIMEOUT')),3000);timer.unref()})]);
 if(!addresses.length||addresses.some(a=>a.family===4?blocked.check(a.address,'ipv4'):!publicV6.check(a.address,'ipv6')||blockedV6.check(a.address,'ipv6')))throw Error('UNSAFE_DNS');
 const a=addresses.find(x=>x.family===4)||addresses[0];
 return new Promise((resolve,reject)=>{
  const req=request(u,{method:'GET',headers:{Accept:'text/html,application/json','User-Agent':'JobKix-Recovery/1.0'},lookup:(_h,o,cb)=>o.all?cb(null,[a]):cb(null,a.address,a.family)},res=>{
   const status=res.statusCode||0;if(status<200||status>=300){res.resume();reject(Error('SOURCE_HTTP_'+status));return}
   if(!/text\/html|application\/(?:ld\+)?json/i.test(String(res.headers['content-type']||''))){res.resume();reject(Error('UNSUPPORTED_CONTENT'));return}
   let size=0;const chunks:Buffer[]=[];res.on('data',(b:Buffer)=>{size+=b.length;if(size>1500000)res.destroy(Error('SOURCE_TOO_LARGE'));else chunks.push(b)});
   res.on('end',()=>resolve(Buffer.concat(chunks).toString('utf8')));res.on('error',reject);
  });
  const timer=setTimeout(()=>req.destroy(Error('SOURCE_TIMEOUT')),8000);
  req.on('error',reject);req.on('close',()=>clearTimeout(timer));req.end();
 });
}
function postings(input:unknown):Row[]{
 const out:Row[]=[];let budget=500;
 function visit(x:unknown,depth:number){if(--budget<0||depth>8)return;if(Array.isArray(x)){for(const y of x)visit(y,depth+1);return}const r=obj(x),t=r['@type'];if(t==='JobPosting'||Array.isArray(t)&&t.includes('JobPosting'))out.push(r);if(r['@graph'])visit(r['@graph'],depth+1);if(r.mainEntity)visit(r.mainEntity,depth+1);if(r.itemListElement)visit(r.itemListElement,depth+1);if(r.item)visit(r.item,depth+1)}
 visit(input,0);return out;
}
function exactUrl(a:unknown,b:string){if(!str(a))return false;try{const x=new URL(str(a),b),y=new URL(b);x.hash='';y.hash='';return x.href===y.href}catch{return false}}
export function extractJobPage(html:string,url:string):Row{
 let found:Row[]=[];
 try{found.push(...postings(JSON.parse(html)))}catch{}
 for(const m of html.matchAll(/<script\b[^>]*\btype\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi)){if(found.length>30)break;try{found.push(...postings(JSON.parse(m[1])))}catch{}}
 const exact=found.filter(p=>exactUrl(p.url,url)||exactUrl(obj(p.mainEntityOfPage)['@id'],url)||exactUrl(p['@id'],url));
 if(exact.length!==1)return {};
 const p=exact[0],org=obj(p.hiringOrganization),locations=Array.isArray(p.jobLocation)?p.jobLocation:[p.jobLocation];
 const addresses=locations.map(x=>obj(obj(x).address));
 const codes=[...new Set(addresses.map(a=>normalizeSourceCountry(typeof a.addressCountry==='object'?obj(a.addressCountry).name:a.addressCountry)).filter(Boolean))];
 const cities=[...new Set(addresses.map(a=>str(a.addressLocality)).filter(Boolean))];
 return {title:str(p.title),company:str(org.name),country:codes.length===1?codes[0]:'',city:codes.length===1&&cities.length===1?cities[0]:'',description:str(p.description).replace(/<[^>]*>/g,' ').slice(0,12000)};
}
function localEvidence(v:Row):Row{
 const raw=obj(v.raw),url=str(v.canonical_url);
 if(!exactUrl(raw.url||raw.canonical_url||raw.canonicalUrl,url))return {};
 const p=obj(raw._r32_original),org=obj(p.hiringOrganization),address=obj(obj(p.jobLocation).address);
 const proof=obj(obj(raw._provenance).country);
 const observed=proof.observed===true&&exactUrl(proof.url,url);
 const originalMatches=exactUrl(p.url||p['@id'],url);
 return {title:str(raw.title),company:str(raw.company)||str(obj(raw.company).name)||str(obj(raw.hiringOrganization).name)||(originalMatches?str(org.name):''),
 country:observed?normalizeSourceCountry(raw.country):originalMatches?normalizeSourceCountry(typeof address.addressCountry==='object'?obj(address.addressCountry).name:address.addressCountry):'',city:str(raw.city),description:str(raw.description)};
}
const repairable=new Set(['IDENTITY_INCOMPLETE','SOURCE_COUNTRY_REQUIRED','CHILD_SECTOR_EVIDENCE_REQUIRED','SOURCE_OBSERVATION_STALE','APPLICATION_DESTINATION_REQUIRED']);
export async function processRecoveryR32(){
 const db=await createServiceClient(),claim=await db.rpc('jobkix_r32_claim',{p_limit:4});if(claim.error)throw Error('R32_CLAIM_UNAVAILABLE');
 const items=Array.isArray(claim.data)?claim.data.map(obj):[];
 const taxonomy=items.length?await db.from('jobkix_taxonomy').select('kind,key,source_name_en,localized_names,synonyms,status').eq('status','published'):null;
 let processed=0;
 await Promise.all(items.map(async item=>{
  const id=str(item.vacancy_id),job=str(item.job_id),token=str(item.token);
  let version=0,patch:Row={},error:string|null=null,retry=false;
  try{
   const row=await db.from('jobkix_supply_vacancies').select('*').eq('id',id).single();if(row.error||!row.data)throw Error('VACANCY_UNAVAILABLE');
   const v=obj(row.data);version=Number(v.version);const n=obj(v.normalized);
   if(item.mode==='publish'||item.mode==='recover'){
    const assessment=await db.rpc('jobkix_supply_r4_assess',{p_id:id});if(assessment.error)throw Error('ASSESSMENT_UNAVAILABLE');
    const reasons=Array.isArray(assessment.data?.reasons)?assessment.data.reasons.map(String):[];
    if(reasons.length&&reasons.every((r:string)=>repairable.has(r))){
     const source=await db.from('jobkix_supply_sources').select('endpoint,approved,enabled,archived_at,publication_mode,config').eq('id',v.source_id).single();if(source.error||!source.data)throw Error('SOURCE_UNAVAILABLE');
     const s=obj(source.data);
     if(s.approved!==true||s.enabled!==true||s.archived_at||!['full','metadata'].includes(str(s.publication_mode)))throw Error('SOURCE_UNAUTHORIZED');
     const local=localEvidence(v);let page:Row={};
     // Direct source access must be explicitly enabled for the source and comply with its access policy.
     if(obj(s.config).r32DirectRecovery===true){try{page=extractJobPage(await fetchPage(permittedUrl(str(v.canonical_url),str(s.endpoint))),str(v.canonical_url))}catch(e){error=e instanceof Error?e.message:'DIRECT_SOURCE_FAILED'}}
     const combined:Row={};
     for(const field of ['title','company','country','city','description']){
      const a=str(local[field]),b=str(page[field]);if(a&&b&&a.toLowerCase()!==b.toLowerCase())continue;combined[field]=b||a;
     }
     const fields:Row={};
     for(const key of ['title','company','city'])if(missing(v[key])&&!missing(combined[key]))fields[key]=combined[key];
     if(n.countryEvidence!=='source'&&normalizeSourceCountry(combined.country))fields.country=normalizeSourceCountry(combined.country);
     // Classify only specific role titles and explicit institutional context; never infer
     // sector relevance from arbitrary keyword matches in the description alone.
     const title=str(fields.title)||str(v.title),employer=str(fields.company)||str(v.company);
     const specific=/early years|early childhood|preschool|kindergarten|montessori|nanny|childcare|primary school|secondary school|special education|special needs|pediatric|paediatric|school counsello?r|école primaire|petite enfance/i.test(title);
     const institutional=/\b(school|kindergarten|preschool|nursery|école|collège|crèche)\b/i.test(employer)&&/\b(teacher|educator|teaching assistant|counsell?or|psychologist|nurse|principal|enseignant|éducateur)\b/i.test(title);
     if(specific||institutional){
      const prepared=prepareRobotSource({title,company:employer,description:institutional?employer:''},(taxonomy?.data||[]) as Row[]);
      for(const key of ['settingId','occupationId'])if(missing(n[key])&&!missing(prepared[key]))fields[key]=prepared[key];
     }
     patch={evidenceUrl:v.canonical_url,strategy:Object.keys(page).length?'exact-jsonld':'stored-source-taxonomy',fields};
     retry=true;
     if(Number(item.attempts)===1){
      const key=createHash('md5').update(job+':'+id+':r28').digest('hex');const uuid=key.slice(0,8)+'-'+key.slice(8,12)+'-'+key.slice(12,16)+'-'+key.slice(16,20)+'-'+key.slice(20);
      const recovery=await db.rpc('jobkix_robot_recovery_launch_r28',{p_actor:item.actor,p_key:uuid,p_filter:{},p_items:[{id,version}]});
      if(recovery.error||recovery.data?.ok===false)error=error||'R28_RECOVERY_UNAVAILABLE';
     }
    }
   }
  }catch(e){error=e instanceof Error?e.message:'RECOVERY_FAILED';retry=true}
  try{
   const result=await db.rpc('jobkix_r32_finish',{p_job:job,p_vacancy:id,p_token:token,p_version:version,p_patch:patch,p_error:error,p_retry:retry});
   if(!result.error&&result.data?.ok===true)processed++;
  }catch{/* lease expiry makes the item recoverable */}
 }));
 return {claimed:items.length,processed};
}
