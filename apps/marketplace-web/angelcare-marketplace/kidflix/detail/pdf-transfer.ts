export const MAX_PDF_BYTES=64*1024*1024;
export async function readPdfResponse(response:Response,signal:AbortSignal,onProgress?:(loaded:number,total:number|null)=>void):Promise<Uint8Array>{
 if(!response.ok){let code="PDF_HTTP_"+response.status;try{const v=await response.json();if(typeof v.error==="string")code=v.error;}catch{}throw Error(code);}
 const mime=(response.headers.get("content-type")||"").split(";")[0].trim().toLowerCase();
 if(!["application/pdf","application/octet-stream"].includes(mime))throw Error("PDF_TYPE_INVALID");
 const declared=Number(response.headers.get("content-length")||0),total=declared>0?declared:null;
 if(!Number.isFinite(declared)||declared<0||declared>MAX_PDF_BYTES)throw Error("PDF_TOO_LARGE");
 if(!response.body)throw Error("PDF_BODY_MISSING");
 const reader=response.body.getReader(),chunks:Uint8Array[]=[];let size=0;
 const cancel=()=>{void reader.cancel().catch(()=>{});};signal.addEventListener("abort",cancel,{once:true});
 onProgress?.(0,total);
 try{
  for(;;){if(signal.aborted)throw new DOMException("Cancelled","AbortError");const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_PDF_BYTES)throw Error("PDF_TOO_LARGE");chunks.push(value);onProgress?.(size,total);}
  if(signal.aborted)throw new DOMException("Cancelled","AbortError");
  if(!size||(total!==null&&size!==total))throw Error("PDF_TRANSFER_INCOMPLETE");
  const bytes=new Uint8Array(size);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.length;}
  if(String.fromCharCode(...bytes.subarray(0,5))!=="%PDF-")throw Error("PDF_SIGNATURE_INVALID");
  return bytes;
 }catch(error){cancel();throw error;}finally{signal.removeEventListener("abort",cancel);reader.releaseLock();}
}
