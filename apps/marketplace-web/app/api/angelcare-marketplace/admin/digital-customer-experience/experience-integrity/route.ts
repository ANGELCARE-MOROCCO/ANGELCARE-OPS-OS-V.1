import {requireMarketplaceApiContext} from "@/angelcare-marketplace/auth/context";
import {apiSuccess,apiFailure} from "@/angelcare-marketplace/server/request";
import {createServiceClient} from "@/lib/supabase/server";
import {publishedMediaIds,publishedMediaMimeAllowed} from "@/angelcare-marketplace/kidflix/detail/published-media";
import {nativeReferenceInScope} from "@/angelcare-marketplace/kidflix/detail/native-reference-scope";
import {safeMediaUrl} from "@/angelcare-marketplace/kidflix/media-url";
import {experienceSource,experienceActions} from "@/angelcare-marketplace/kidflix/detail/experience-authority";
import {readyOutputs,definition,engineFor} from "@/angelcare-marketplace/kidflix/detail/model";
import {validInteractiveReference} from "@/angelcare-marketplace/digital-customer-experience/delivery-contract";
import {scopeKey} from "@/angelcare-marketplace/digital-customer-experience/repository";
export const runtime="nodejs";export const dynamic="force-dynamic";
const privateResponse=(r:Response)=>{r.headers.set("Cache-Control","private,no-store");return r;};
export async function GET(request:Request){try{
 const c=await requireMarketplaceApiContext("marketplace.digital_experience.view"),db=await createServiceClient();
 const scope=(q:any)=>{q=c.tenantId?q.eq("tenant_id",c.tenantId):q.is("tenant_id",null);return c.territoryId?q.eq("territory_id",c.territoryId):q.is("territory_id",null);};
 const checked=async(q:PromiseLike<any>)=>{const r=await q;if(r.error)throw Error("Integrity inventory unavailable: "+r.error.message);return r;};
 const u=new URL(request.url),page=Math.max(1,Math.min(10000,Math.floor(Number(u.searchParams.get("page"))||1))),size=30;
 const editions=await checked(scope(db.from("ac_dce_editions").select("record_id,locale,state,active_release_id",{count:"exact"})).not("active_release_id","is",null).order("record_id").order("locale").range((page-1)*size,page*size-1));
 const eds=editions.data||[],ids=eds.map((e:any)=>e.active_release_id),rootIds=[...new Set<string>(eds.map((e:any)=>String(e.record_id)))];
 if(!ids.length)return privateResponse(apiSuccess({rows:[],page,size,total:editions.count||0}));
 const [rels,roots,bd]=await Promise.all([checked(scope(db.from("ac_dce_releases").select("id,record_id,state,manifest,tenant_id,territory_id")).in("id",ids)),checked(scope(db.from("ac_dce_records").select("id,key,title,family,lifecycle,kind")).in("id",rootIds)),db.from("ac_kidflix_bd_refs_r1").select("record_id,reference").eq("scope_key",scopeKey(c)).in("record_id",rootIds)]);
 const rows=[];
 for(const e of eds){
  const r=rels.data.find((x:any)=>x.id===e.active_release_id&&x.record_id===e.record_id),root=roots.data.find((x:any)=>x.id===e.record_id);
  const issues:string[]=[];
  if(!r||r.state!=="published"||!root||root.lifecycle==="archived"){rows.push({key:root?.key||e.record_id,locale:e.locale,family:root?.family||"",mode:"unavailable",files:0,download:false,classroom:null,bd:null,issues:["ACTIVE_RELEASE_INVALID"]});continue;}
  const manifest=r.manifest||{},d=definition(manifest.family,manifest.definition||{}),m={...manifest,definition:d,releaseId:r.id,bindings:{...manifest.bindings,media:{}}};
  const refs=publishedMediaIds(manifest);
  for(let i=0;i<refs.length;i+=100){const result=await checked(db.from("angelcare_marketplace_media_assets").select("*").in("id",refs.slice(i,i+100)));
   for(const a of result.data||[]){const url=a.public_url||a.desktop_url||"";
    if(nativeReferenceInScope(a,r)&&a.status==="active"&&a.metadata?.status!=="failed"&&(!a.rights_expires_at||Date.parse(a.rights_expires_at)>Date.now())&&safeMediaUrl(url)&&publishedMediaMimeAllowed(manifest,a.id,a.mime_type||""))m.bindings.media[a.id]={id:a.id,url,mime:a.mime_type,title:a.file_name,bytes:a.size_bytes,width:a.width,height:a.height};
   }
  }
  const missing=refs.filter(id=>!m.bindings.media[id]);if(missing.length)issues.push("UNAVAILABLE_MEDIA:"+missing.length);
  if(!d.coverAssetId||!m.bindings.media[d.coverAssetId])issues.push("COVER_REVIEW");
  const plan=experienceSource(m,d,engineFor(m.family,d)),actions=experienceActions(m,readyOutputs(m));
  if(plan.mode==="html"&&(!validInteractiveReference(d.interactivePackage)||d.interactivePackage.locale!==e.locale))issues.push("HTML_LANGUAGE_OR_REFERENCE_REVIEW");
  if(d.downloadAllowed===true&&!actions.download)issues.push("DOWNLOAD_ENABLED_NO_READY_OUTPUT");
  if(d.printAllowed===true&&!actions.print)issues.push("PRINT_SOURCE_REVIEW");
  if(plan.mode==="mixed")issues.push("SOURCE_ADAPTED");
  rows.push({key:root.key,locale:e.locale,family:m.family,mode:plan.mode,files:refs.length-missing.length,download:actions.download,classroom:actions.classroom,bd:bd.error?null:!!bd.data?.some(x=>x.record_id===root.id),issues});
 }
 return privateResponse(apiSuccess({rows,page,size,total:editions.count,bdAvailable:!bd.error,limitations:["Published manifest and media metadata only; effective family settings, runtime transport and public discovery require acceptance testing."]}));
 }catch(e){return privateResponse(apiFailure(e));}}
