"use client";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {Download,RefreshCw,X} from "lucide-react";
import {PdfDownloadContext,type PdfDownloadRequest} from "./pdf-download-context";
import {PdfReader} from "./PdfReader";
import {Modal} from "./shared";
import {pdfDownloadOutput,pdfFilename,pdfHref} from "./pdf-policy";
import {readPdfResponse} from "./pdf-transfer";
import {emitVisitor} from "../journey/events";
import s from "./pdf-download.module.css";
export function PdfDownloadProvider({children}:{children:ReactNode}){
 const [request,setRequest]=useState<PdfDownloadRequest|null>(null);
 return <PdfDownloadContext.Provider value={value=>setRequest(old=>old||value)}>{children}{request?<PdfDownloadDialog request={request} close={()=>setRequest(null)}/>:null}</PdfDownloadContext.Provider>;
}
function PdfDownloadDialog({request,close}:{request:PdfDownloadRequest;close:()=>void}){
 const {m,locale,assetId,outputId}=request,tr=(en:string,fr:string,ar:string)=>locale==="fr"?fr:locale==="ar"?ar:en;
 const [bytes,setBytes]=useState<Uint8Array|undefined>(undefined),[percent,setPercent]=useState<number|null>(0),[loaded,setLoaded]=useState(0),[phase,setPhase]=useState<"loading"|"preview"|"saved"|"error">("loading"),[error,setError]=useState(""),[attempt,setAttempt]=useState(0),[previewReady,setPreviewReady]=useState(false);
 const saved=useRef(false),blobUrl=useRef("");
 const href=pdfHref(m,assetId,locale,outputId),output=pdfDownloadOutput(m,assetId,outputId);
 useEffect(()=>{
  let live=true;const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),90000);saved.current=false;setPhase("loading");setPercent(0);setLoaded(0);setBytes(undefined);setPreviewReady(false);setError("");
  if(blobUrl.current){URL.revokeObjectURL(blobUrl.current);blobUrl.current="";}
  void(async()=>{try{
   if(!href||!output)throw Error("PDF_DOWNLOAD_NOT_ALLOWED");
   emitVisitor(m.key,locale,m.releaseId,"download_intent");
   const file=await readPdfResponse(await fetch(href,{credentials:"same-origin",cache:"no-store",signal:abort.signal}),abort.signal,(n,total)=>{if(live){setLoaded(n);setPercent(total?Math.min(99,Math.floor(n/total*100)):n===0?0:null);}});
   if(!live)return;setBytes(file);setPercent(100);setPhase("preview");
  }catch(e){if(live){setPhase("error");setError(e instanceof Error?e.message:"PDF_DOWNLOAD_FAILED");}}finally{clearTimeout(timer);}})();
  return()=>{live=false;clearTimeout(timer);abort.abort();if(blobUrl.current){URL.revokeObjectURL(blobUrl.current);blobUrl.current="";}};
 },[href,attempt]);
 useEffect(()=>{
  if(!bytes||phase!=="preview"||!previewReady||saved.current)return;
  // Allow the validated 100% state and actual PDF preview to paint before invoking save.
  let frame2=0;const frame=requestAnimationFrame(()=>{frame2=requestAnimationFrame(()=>{
   if(saved.current)return;saved.current=true;
   try{
    if(/Android/i.test(navigator.userAgent)&&/KidFlixAPK\/1(?:\.\d+){0,2}(?:\s|$)/.test(navigator.userAgent)){
     if(!navigator.userAgent.includes("KidFlixExport/1"))throw Error("PDF_APP_UPDATE_REQUIRED");
     // The narrow Android export handler accepts this authorized route only.
     window.location.assign(href);
    }else{
     blobUrl.current=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:"application/pdf"}));
     const a=document.createElement("a");a.href=blobUrl.current;a.download=pdfFilename(m.title||m.key);a.hidden=true;document.body.appendChild(a);a.click();a.remove();
    }
    setPhase("saved");
   }catch(e){saved.current=false;setPhase("error");setError(e instanceof Error?e.message:"PDF_SAVE_UNAVAILABLE");}
  });});return()=>{cancelAnimationFrame(frame);cancelAnimationFrame(frame2);};
 },[bytes,phase,previewReady,href,m.title,m.key]);
 const title=tr("Download preview","Aperçu du téléchargement","معاينة التنزيل");
 const preview=bytes||request.previewBytes;
 return <Modal title={title} locale={locale} onClose={close}>
  <section className={s.panel} data-kidflix-pdf-download="r11" data-download-phase={phase} data-download-error={phase==="error"?error:undefined}>
   <div className={s.heading}><Download size={19}/><div><strong>{m.title||m.key}</strong><small>PDF · {pdfFilename(m.title||m.key)}</small></div></div>
   <div className={s.progress} role="progressbar" aria-label={tr("Download progress","Progression du téléchargement","تقدم التنزيل")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent??undefined} aria-valuetext={percent===null?tr("Receiving document","Réception du document","جارٍ استلام المستند"):percent+"%"}><span style={{width:percent===null?"100%":percent+"%"}} data-indeterminate={percent===null}/></div>
   <p className={s.status} role="status"><strong>{percent===null?tr("Receiving…","Réception…","جارٍ الاستلام…"):percent+"%"}</strong><span>{phase==="saved"?tr("Download started","Téléchargement déclenché","بدأ التنزيل"):phase==="preview"?tr("Preparing preview…","Préparation de l’aperçu…","جارٍ تجهيز المعاينة…"):phase==="error"?tr("Download interrupted","Téléchargement interrompu","توقف التنزيل"):tr("Preparing your PDF…","Préparation de votre PDF…","جارٍ تجهيز ملفك…")}{loaded>0?" · "+(loaded/1024/1024).toFixed(2)+" MB":""}</span></p>
   {phase==="error"?<div role="alert" className={s.error}><p>{tr("The file could not be saved. Retry, or update KidFlix if the app update message appears.","Le fichier n’a pas pu être enregistré. Réessayez ou mettez KidFlix à jour si demandé.","تعذر حفظ الملف. أعد محاولة التنزيل.")}</p><small>{error==="PDF_APP_UPDATE_REQUIRED"?tr("Update the KidFlix app to save PDF files.","Mettez l’application KidFlix à jour pour enregistrer les PDF.","حدّث تطبيق كيدفليكس لحفظ ملفات PDF."):tr("Check your connection, then retry.","Vérifiez votre connexion, puis réessayez.","تحقق من اتصالك ثم أعد المحاولة.")}</small><button type="button" onClick={()=>setAttempt(n=>n+1)}><RefreshCw size={16}/>{tr("Retry","Réessayer","إعادة المحاولة")}</button></div>:null}
   {preview?<PdfReader bytes={preview} locale={locale} alt={m.title||"PDF"} onReady={()=>{if(bytes)setPreviewReady(true);}} onFailure={()=>{if(bytes){setPhase("error");setError("PDF_PREVIEW_FAILED");}}}/>:<div className={s.waiting}>{tr("Your document preview will appear here.","L’aperçu du document apparaîtra ici.","ستظهر معاينة المستند هنا.")}</div>}
   <button type="button" className={s.close} onClick={close}><X size={16}/>{phase==="saved"?tr("Close","Fermer","إغلاق"):tr("Cancel","Annuler","إلغاء")}</button>
  </section>
 </Modal>;
}
