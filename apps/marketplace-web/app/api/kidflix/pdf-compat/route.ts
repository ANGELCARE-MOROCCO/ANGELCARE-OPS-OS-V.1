import {getDetail} from "@/angelcare-marketplace/kidflix/detail/service";
import {asset,obj,rows} from "@/angelcare-marketplace/kidflix/detail/model";
import {publishedMediaUuid,publishedMediaIds,primarySourceRows,primarySourceId} from "@/angelcare-marketplace/kidflix/detail/published-media";
import {usesApkPdfCompatibility} from "@/angelcare-marketplace/kidflix/detail/apk-pdf-policy";
import {publicHost} from "@/angelcare-marketplace/kidflix/server";
import {isLocale} from "@/angelcare-marketplace/kidflix/catalogue";
import {takeBudget} from "@/angelcare-marketplace/kidflix/documents/server";
import {fetchPublishedDocumentBinary} from "@/angelcare-marketplace/kidflix/documents/delivery";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex"};
const failure=(status:number,error:string)=>Response.json({error},{status,headers});
/** Primary published viewing sources only. No download/output permission is granted here. */
function viewingSource(manifest:Record<string,any>,id:string){
 const d=obj(manifest.definition);
 const primary=primarySourceRows(manifest.family,d).some(row=>primarySourceId(row)===id);
 const back=manifest.family==="visual-cards"&&rows(d.cards).some(card=>card.backAssetId===id);
 if(!(primary||back)||!publishedMediaIds(manifest).includes(id))return null;
 const source=asset(manifest,id);
 return source?.mime==="application/pdf"?source:null;
}
export async function GET(request:Request){
 const u=new URL(request.url),locale=u.searchParams.get("locale")||"",key=u.searchParams.get("key")||"",release=u.searchParams.get("release")||"",id=u.searchParams.get("asset")||"";
 // User agent is only a rendering rollout gate; all normal publication checks remain mandatory.
 if(!usesApkPdfCompatibility(request.headers.get("user-agent")||"")||!isLocale(locale)||!/^[a-z0-9][a-z0-9._-]{1,119}$/.test(key)||!publishedMediaUuid(release)||!publishedMediaUuid(id)||request.headers.get("sec-fetch-site")==="cross-site")return failure(400,"INVALID_PDF_COMPAT_REQUEST");
 try{
  const host=publicHost(request.headers.get("host")||u.host);
  await takeBudget(request,host,locale,"delivery");
  const detail=await getDetail(host,locale,key);
  const source=detail&&detail.releaseId===release?viewingSource(detail.manifest,id):null;
  if(!source)return failure(404,"PDF_NOT_PUBLISHED");
  // Reuse the bounded, validated existing native binary authority. One fetch, not one full fetch per range.
  const bytes=await fetchPublishedDocumentBinary(id,source.url,"application/pdf",host);
  const current=await getDetail(host,locale,key);
  const confirmed=current&&current.releaseId===release?viewingSource(current.manifest,id):null;
  if(!confirmed||confirmed.url!==source.url)return failure(409,"PDF_SOURCE_CHANGED");
  return new Response(bytes as BodyInit,{headers:{...headers,"Content-Type":"application/pdf","Content-Length":String(bytes.byteLength),"Content-Disposition":"inline","Content-Security-Policy":"default-src 'none'; frame-ancestors 'none'"}});
 }catch(error){return failure(error instanceof Error&&error.message==="RATE_LIMITED"?429:503,"PDF_DELIVERY_UNAVAILABLE");}
}
