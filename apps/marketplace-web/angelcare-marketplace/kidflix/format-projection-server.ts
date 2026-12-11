import "server-only";
import {createServiceClient} from "@/lib/supabase/server";
import {safeMediaUrl} from "./media-url";
import {sourceFormats,formatSourceIds,publishedMediaUuid,publishedMediaMimeAllowed} from "./detail/published-media";
import {nativeReferenceInScope} from "./detail/native-reference-scope";
type Row=Record<string,any>;
const list=(v:unknown):Row[]=>Array.isArray(v)?v.filter(x=>x&&typeof x==="object"):[];
const unique=(v:string[])=>[...new Set(v)];
const chunks=(v:string[])=>Array.from({length:Math.ceil(v.length/100)},(_,i)=>v.slice(i*100,i*100+100));
/** Only call with server-side rows returned by the existing scoped public RPC.
 * No browser-provided release IDs; no raw snapshot/media metadata is returned to the client.
 * Resolve the same active vault MIME and rights checks as getDetail, in bounded batches. */
export async function verifiedCardFormats(db:Awaited<ReturnType<typeof createServiceClient>>,input:unknown,locale:string):Promise<Row[]>{
 const rows=list(input),ids=unique(rows.map(r=>r.release_id).filter(publishedMediaUuid));
 if(!ids.length)return rows.map(r=>({...r,verifiedFormats:[]}));
 try{
  const releases=new Map<string,Row>();
  for(const batch of chunks(ids)){
   const result=await db.from("ac_dce_releases").select("id,record_id,tenant_id,territory_id,manifest").eq("state","published").in("id",batch);
   if(result.error)throw Error("RELEASE_FORMAT_PROJECTION_FAILED");
   for(const z of result.data||[])releases.set(z.id,z);
  }
  const matched=rows.map(row=>{
   const z=releases.get(row.release_id),m=z?.manifest,d=m?.definition;
   return z&&m&&d&&z.record_id===row.id&&m.family===row.family&&m.editionLocale===(row.contentLocale||locale)&&["free","public"].includes(d.visibility||"free")?z:null;
  });
  const mediaIds=unique(matched.flatMap(z=>z?formatSourceIds(z.manifest.family,z.manifest.definition):[]));
  const media=new Map<string,Row>();
  for(const batch of chunks(mediaIds)){
   const result=await db.from("angelcare_marketplace_media_assets").select("*").in("id",batch);
   if(result.error)throw Error("VAULT_FORMAT_PROJECTION_FAILED");
   for(const a of result.data||[])media.set(a.id,a);
  }
  return rows.map((row,i)=>{
   const z=matched[i];if(!z)return {...row,verifiedFormats:[]};
   const m=z.manifest,bindings:Record<string,Row>={};
   for(const id of formatSourceIds(m.family,m.definition)){
    const a=media.get(id),url=a?.public_url||a?.desktop_url||"";
    if(a&&nativeReferenceInScope(a,z)&&a.status==="active"&&a.metadata?.status!=="failed"&&(!a.rights_expires_at||Date.parse(a.rights_expires_at)>Date.now())&&safeMediaUrl(url)&&publishedMediaMimeAllowed(m,id,a.mime_type||""))bindings[id]={mime:a.mime_type,url,pages:a.metadata?.pages};
   }
   return {...row,verifiedFormats:sourceFormats({...m,bindings:{media:bindings}})};
  });
 }catch(error){
  // Catalogue remains available; never manufacture a format after a failed lookup.
  console.error("KIDFLIX_FORMAT_PROJECTION_UNAVAILABLE",{count:rows.length});
  return rows.map(r=>({...r,verifiedFormats:[]}));
 }
}
