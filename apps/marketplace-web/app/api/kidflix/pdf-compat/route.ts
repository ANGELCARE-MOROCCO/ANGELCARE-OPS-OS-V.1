import {getDetail} from "@/angelcare-marketplace/kidflix/detail/service";
import {publishedMediaUuid} from "@/angelcare-marketplace/kidflix/detail/published-media";
import {pdfViewingSource,pdfDownloadOutput,pdfFilename} from "@/angelcare-marketplace/kidflix/detail/pdf-policy";
import {publicHost} from "@/angelcare-marketplace/kidflix/server";
import {isLocale} from "@/angelcare-marketplace/kidflix/catalogue";
import {fetchPublishedDocumentBinary} from "@/angelcare-marketplace/kidflix/documents/delivery";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex"};
const failure=(status:number,error:string)=>Response.json({error},{status,headers});
export async function GET(request:Request){
 const u=new URL(request.url),locale=u.searchParams.get("locale")||"",key=u.searchParams.get("key")||"",release=u.searchParams.get("release")||"",id=u.searchParams.get("asset")||"";
 // All devices use the same published PDF authority. Download permission is checked independently.
 const download=u.searchParams.get("mode")==="download",output=u.searchParams.get("output")||"";
 if(!isLocale(locale)||!/^[a-z0-9][a-z0-9._-]{1,119}$/.test(key)||!publishedMediaUuid(release)||!publishedMediaUuid(id)||request.headers.get("sec-fetch-site")==="cross-site"||(u.searchParams.has("mode")&&!download)||(download&&(!output||output.length>120)))return failure(400,"INVALID_PDF_REQUEST");
 let stage="publication";
 try{
  const host=publicHost(request.headers.get("host")||u.host);
  // Viewing a published file must not depend on analytics configuration or newsletter budgets.
  const detail=await getDetail(host,locale,key);
  const select=(m:Record<string,any>)=>download?pdfDownloadOutput(m,id,output)?.asset:pdfViewingSource(m,id);
  const source=detail&&detail.releaseId===release?select(detail.manifest):null;
  if(!source)return failure(404,"PDF_NOT_PUBLISHED");
  // Reuse the bounded, validated existing native binary authority. One fetch, not one full fetch per range.
  stage="binary";
  const bytes=await fetchPublishedDocumentBinary(id,source.url,"application/pdf",host);
  stage="revalidation";
  const current=await getDetail(host,locale,key);
  const confirmed=current&&current.releaseId===release?select(current.manifest):null;
  if(!confirmed||confirmed.url!==source.url)return failure(409,"PDF_SOURCE_CHANGED");
  return new Response(bytes as BodyInit,{headers:{...headers,"Content-Type":"application/pdf","Content-Length":String(bytes.byteLength),"Content-Disposition":download?"attachment; filename*=UTF-8''"+encodeURIComponent(pdfFilename(detail!.manifest.title||key)):"inline","Content-Security-Policy":"default-src 'none'; frame-ancestors 'none'"}});
 }catch(error){console.error("KIDFLIX_PDF_DELIVERY_FAILED",{stage,key,release,asset:id,code:error instanceof Error?error.message:"UNKNOWN"});return failure(503,stage==="binary"?"PDF_BINARY_UNAVAILABLE":"PDF_PUBLICATION_UNAVAILABLE");}
}
