import "server-only";
import {createServiceClient} from "@/lib/supabase/server";
import {safeMediaUrl} from "./media-url";
import {sourceFormats,formatSourceIds,publishedMediaUuid,publishedMediaMimeAllowed} from "./detail/published-media";
import {nativeReferenceInScope} from "./detail/native-reference-scope";
type Row=Record<string,any>;
const list=(v:unknown):Row[]=>Array.isArray(v)?v.filter(x=>x&&typeof x==="object"):[];
const unique=(v:string[])=>[...new Set(v)];
const chunks=(v:string[])=>Array.from({length:Math.ceil(v.length/100)},(_,i)=>v.slice(i*100,i*100+100));
type Memo=Map<string,Promise<Row|null>>;
export const createFormatProjectionCache=()=>({releases:new Map<string,Promise<Row|null>>(),media:new Map<string,Promise<Row|null>>()});
export type FormatProjectionCache=ReturnType<typeof createFormatProjectionCache>;
/** One cache per public page request, never global or shared across tenants. */
async function cachedRows(ids:string[],memo:Memo,fetchRows:(batch:string[])=>Promise<Row[]>):Promise<Map<string,Row>>{
 const result=new Map<string,Row>(),waiting=new Map<string,Promise<Row|null>>();
 const fresh=unique(ids).filter(id=>!memo.has(id));
 for(const id of ids){const existing=memo.get(id);if(existing)waiting.set(id,existing);}
 for(const candidate of chunks(fresh)){
  const batch=candidate.filter(id=>{const hit=memo.get(id);if(hit){waiting.set(id,hit);return false;}return true;});
  if(!batch.length)continue;
  const work=fetchRows(batch).then(rows=>new Map(rows.map(r=>[r.id,r])));
  const pending=batch.map(id=>{
   const promise=work.then(map=>map.get(id)||null);
   waiting.set(id,promise);
   if(memo.size<8000)memo.set(id,promise);
   void promise.catch(()=>{if(memo.get(id)===promise)memo.delete(id)});
   return promise;
  });
  // At most one batch in flight per page. Parent catalogue pages are also bounded.
  await Promise.all(pending);
 }
 const entries=await Promise.all([...waiting].map(async([id,promise])=>[id,await promise] as const));
 for(const [id,row] of entries)if(row)result.set(id,row);
 return result;
}

/** Only call with server-side rows returned by the existing scoped public RPC.
 * No browser-provided release IDs; no raw snapshot/media metadata is returned to the client.
 * Resolve the same active vault MIME and rights checks as getDetail, in bounded batches. */
export async function verifiedCardFormats(db:Awaited<ReturnType<typeof createServiceClient>>,input:unknown,locale:string,cache:FormatProjectionCache=createFormatProjectionCache()):Promise<Row[]>{
 const rows=list(input),ids=unique(rows.map(r=>r.release_id).filter(publishedMediaUuid));
 if(!ids.length)return rows.map(r=>({...r,verifiedFormats:[]}));
 try{
  const releases=await cachedRows(ids,cache.releases,async batch=>{
   const result=await db.from("ac_dce_releases").select("id,record_id,tenant_id,territory_id,manifest").eq("state","published").in("id",batch);
   if(result.error)throw Error("RELEASE_FORMAT_PROJECTION_FAILED");
   return result.data||[];
  });
  const matched=rows.map(row=>{
   const z=releases.get(row.release_id),m=z?.manifest,d=m?.definition;
   return z&&m&&d&&z.record_id===row.id&&m.family===row.family&&m.editionLocale===(row.contentLocale||locale)&&["free","public"].includes(d.visibility||"free")?z:null;
  });
  const sourceIds=matched.map(z=>z?formatSourceIds(z.manifest.family,z.manifest.definition):[]);
  const mediaIds=unique(sourceIds.flatMap(ids=>ids.length<=1000?ids:[]));
  const media=await cachedRows(mediaIds,cache.media,async batch=>{
   const result=await db.from("angelcare_marketplace_media_assets").select("*").in("id",batch);
   if(result.error)throw Error("VAULT_FORMAT_PROJECTION_FAILED");
   return (result.data||[]).map(a=>({id:a.id,mime_type:a.mime_type,status:a.status,public_url:a.public_url,desktop_url:a.desktop_url,rights_expires_at:a.rights_expires_at,tenant_id:a.tenant_id,territory_id:a.territory_id,metadata:{status:a.metadata?.status,pages:a.metadata?.pages}}));
  });
  return rows.map((row,i)=>{
   const z=matched[i];if(!z||sourceIds[i].length>1000)return {...row,verifiedFormats:[]};
   const m=z.manifest,bindings:Record<string,Row>={};
   for(const id of sourceIds[i]){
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
