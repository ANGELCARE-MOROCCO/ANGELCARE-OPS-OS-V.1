import {readFile} from "node:fs/promises";
import path from "node:path";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const version="4.10.38",base="/api/kidflix/pdf-runtime/"+version+"/";
const immutable={"Cache-Control":"public, max-age=31536000, immutable","X-Content-Type-Options":"nosniff","Cross-Origin-Resource-Policy":"same-origin"};
/** Serve only versioned browser runtime assets from the locked dependency; never arbitrary package files. */
export async function GET(_request:Request,{params}:{params:Promise<{file:string[]}>}){
 const {file}=await params;
 if(file[0]!==version)return new Response(null,{status:404});
 const parts=file.slice(1);
 if(parts.length===1&&parts[0]==="bootstrap.mjs"){
  const code="import {getDocument,GlobalWorkerOptions} from "+JSON.stringify(base+"pdf.mjs")+"; GlobalWorkerOptions.workerSrc="+JSON.stringify(base+"pdf.worker.mjs")+"; window.__kidflixPdfR10=Object.freeze({getDocument});";
  return new Response(code,{headers:{...immutable,"Content-Type":"text/javascript; charset=utf-8"}});
 }
 let relative="",mime="application/octet-stream";
 if(parts.length===1&&["pdf.mjs","pdf.worker.mjs"].includes(parts[0])){relative="legacy/build/"+parts[0];mime="text/javascript; charset=utf-8";}
 else if(parts.length===2&&parts[0]==="cmaps"&&/^[a-zA-Z0-9_-]+\.bcmap$/.test(parts[1]))relative="cmaps/"+parts[1];
 else if(parts.length===2&&parts[0]==="standard_fonts"&&/^[a-zA-Z0-9_.-]+\.(?:pfb|ttf|otf)$/.test(parts[1])&&!parts[1].includes(".."))relative="standard_fonts/"+parts[1];
 else if(parts.length===1&&parts[0]==="LICENSE"){relative="LICENSE";mime="text/plain; charset=utf-8";}
 if(!relative)return new Response(null,{status:404});
 try{
  const bytes=await readFile(path.join(process.cwd(),"node_modules","pdfjs-dist",relative));
  return new Response(new Uint8Array(bytes) as BodyInit,{headers:{...immutable,"Content-Type":mime,"Content-Length":String(bytes.byteLength)}});
 }catch{return new Response(null,{status:503,headers:{"Cache-Control":"no-store"}});}
}
