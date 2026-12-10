import { getDetail } from "@/angelcare-marketplace/kidflix/detail/service";
import { publishedMediaUuid } from "@/angelcare-marketplace/kidflix/detail/published-media";
import { publicHost } from "@/angelcare-marketplace/kidflix/server";
import { isLocale } from "@/angelcare-marketplace/kidflix/catalogue";
import { fetchPublishedDocumentBinary } from "@/angelcare-marketplace/kidflix/documents/delivery";
import { takeBudget } from "@/angelcare-marketplace/kidflix/documents/server";
import { visualDownloadPlan,visualFilename,VISUAL_MAX_BYTES,VISUAL_MAX_FILE_BYTES } from "@/angelcare-marketplace/kidflix/detail/visual-collection";
import { visualZip } from "@/angelcare-marketplace/kidflix/detail/visual-zip";
export const dynamic="force-dynamic";
export const runtime="nodejs";
// Keep aggregate generation bounded per worker; do not block original image delivery.
let packRequests=0;
const MAX_PACK_REQUESTS=2;
function imagePixels(b:Uint8Array,mime:string){
 const view=new DataView(b.buffer,b.byteOffset,b.byteLength);
 if(mime==="image/png"){if(b.length<24)return Infinity;return view.getUint32(16)*view.getUint32(20);}
 let i=2;while(i+8<b.length){if(b[i]!==255)return Infinity;const marker=b[i+1];if(marker===255){i++;continue;}if(marker===216||marker===1||(marker>=208&&marker<=215)){i+=2;continue;}if(marker===217||marker===218)return Infinity;const size=view.getUint16(i+2);if(size<2||i+2+size>b.length)return Infinity;if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)&&size>=7)return view.getUint16(i+5)*view.getUint16(i+7);i+=2+size;}return Infinity;
}
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex","Content-Security-Policy":"sandbox; default-src 'none'"};
const error=(status:number)=>Response.json({error:"VISUAL_COLLECTION_UNAVAILABLE"},{status,headers});
export async function GET(request:Request){
 const u=new URL(request.url),locale=u.searchParams.get("locale")||"",key=u.searchParams.get("key")||"",release=u.searchParams.get("release")||"",format=u.searchParams.get("format")||"",id=u.searchParams.get("asset")||"";
 if(!isLocale(locale)||!/^[a-z0-9][a-z0-9._-]{1,119}$/.test(key)||!publishedMediaUuid(release)||!["image","zip","pdf","print"].includes(format)||(format==="image"?!publishedMediaUuid(id):!!id)||request.headers.get("sec-fetch-site")==="cross-site")return error(400);
 const aggregate=format!=="image";
 if(aggregate&&packRequests>=MAX_PACK_REQUESTS)return error(429);
 if(aggregate)packRequests++;
 try{
  const host=publicHost(request.headers.get("host")||u.host);
  await takeBudget(request,host,locale,"delivery");
  const detail=await getDetail(host,locale,key);
  if(!detail||detail.releaseId!==release)return error(404);
  const manifest={...detail.manifest,releaseId:release,key},plan=visualDownloadPlan(manifest);
  const files=format==="image"?plan.files.filter(f=>f.id===id):plan.files;
  if(!files.length||(format!=="image"&&!plan.complete)||((format==="pdf"||format==="print")&&!plan.print))return error(403);
  let total=0,pixels=0;const entries:{name:string;bytes:Uint8Array;mime:string}[]=[],deadline=Date.now()+100000;
  for(let i=0;i<files.length;i+=3){
   if(request.signal.aborted||Date.now()>deadline)throw Error("VISUAL_TIMEOUT");
   const batch=await Promise.all(files.slice(i,i+3).map(async(f,j)=>{
    const bytes=await fetchPublishedDocumentBinary(f.id,f.url,f.mime,host);
    const signature=f.mime==="image/png"?[137,80,78,71,13,10,26,10]:[255,216,255];
    if(!signature.every((b,k)=>bytes[k]===b)||bytes.length>VISUAL_MAX_FILE_BYTES)throw Error("VISUAL_FILE_INVALID");
    return {bytes,name:visualFilename(f.name,f.mime,format==="image"?undefined:i+j),mime:f.mime};
   }));
   for(const entry of batch){total+=entry.bytes.length;if(total>VISUAL_MAX_BYTES)throw Error("VISUAL_TOO_LARGE");if(format==="pdf"||format==="print"){const n=imagePixels(entry.bytes,entry.mime);pixels+=n;if(n<=0||n>16000000||pixels>80000000)throw Error("VISUAL_PIXEL_BUDGET");}entries.push(entry);}
  }
  // Revalidate current release and permissions after transport, before releasing bytes.
  const current=await getDetail(host,locale,key);
  if(!current||current.releaseId!==release)return error(409);
  const fresh=visualDownloadPlan({...current.manifest,releaseId:release,key});
  const confirmed=format==="image"?fresh.files.filter(f=>f.id===id):fresh.files;
  if(JSON.stringify(confirmed)!==JSON.stringify(files)||(format!=="image"&&!fresh.complete)||((format==="pdf"||format==="print")&&!fresh.print))return error(409);
  let bytes:Uint8Array,mime:string,name:string;
  if(format==="image"){({bytes,mime,name}=entries[0]);}
  else if(format==="zip"){bytes=visualZip(entries);mime="application/zip";name=visualFilename(String(detail.manifest.title||key),mime);}
  else{
   const {PDFDocument}=await import("pdf-lib"),pdf=await PDFDocument.create();
   for(const entry of entries){
    const image=entry.mime==="image/png"?await pdf.embedPng(entry.bytes):await pdf.embedJpg(entry.bytes);
    const landscape=image.width>image.height,w=landscape?841.89:595.28,h=landscape?595.28:841.89,page=pdf.addPage([w,h]),fit=image.scaleToFit(w-32,h-32);
    page.drawImage(image,{x:(w-fit.width)/2,y:(h-fit.height)/2,width:fit.width,height:fit.height});
   }
   bytes=await pdf.save();if(bytes.length>VISUAL_MAX_BYTES)throw Error("VISUAL_TOO_LARGE");
   mime="application/pdf";name=visualFilename(String(detail.manifest.title||key),mime);
  }
  return new Response(bytes as BodyInit,{headers:{...headers,"Content-Type":mime,"Content-Length":String(bytes.length),"Content-Disposition":(format==="print"?"inline":"attachment")+"; filename*=UTF-8''"+encodeURIComponent(name).replace(/'/g,"%27")}});
 }catch(e){return error((e as Error).message==="RATE_LIMITED"?429:503);}finally{if(aggregate)packRequests--;}
}
