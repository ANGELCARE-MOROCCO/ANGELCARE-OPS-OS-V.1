"use client";
import {useContext,useEffect,useRef,useState} from "react";
import {ChevronLeft,ChevronRight,RotateCw,Download,RefreshCw} from "lucide-react";
import type {Locale} from "../catalogue";
import type {Row} from "./model";
import {PDF_RUNTIME} from "./apk-pdf-policy";
import {readPdfResponse} from "./pdf-transfer";
import {pdfDownloadOutput} from "./pdf-policy";
import {usePdfDownload} from "./pdf-download-context";
import {NativeViewContext,ClassroomControllerContext,NativeViewToolbar,useNativeView,type ViewRegistration} from "./workspace/view-controls";
import {useImmersiveStage} from "./workspace/use-immersive-stage";
import s from "./apk-pdf-compat.module.css";
type Viewport={width:number;height:number};
type Page={getViewport(o:{scale:number;rotation?:number}):Viewport;render(o:{canvasContext:CanvasRenderingContext2D;viewport:Viewport}):{promise:Promise<void>;cancel():void};cleanup():boolean};
type Document={numPages:number;getPage(n:number):Promise<Page>};
type Task={promise:Promise<Document>;destroy():Promise<void>};
type Runtime={getDocument(o:Record<string,unknown>):Task};
let pending:Promise<Runtime>|undefined;
function runtime():Promise<Runtime>{
 const w=window as Window&{__kidflixPdfR10?:Runtime};if(w.__kidflixPdfR10)return Promise.resolve(w.__kidflixPdfR10);
 if(pending)return pending;
 pending=new Promise<Runtime>((resolve,reject)=>{
  const script=document.createElement("script");script.type="module";script.src=PDF_RUNTIME+"bootstrap.mjs";
  const timer=setTimeout(()=>fail(),20000);
  const fail=()=>{clearTimeout(timer);script.remove();reject(Error("PDF_RUNTIME_UNAVAILABLE"));};
  script.onerror=fail;script.onload=()=>{clearTimeout(timer);script.remove();w.__kidflixPdfR10?resolve(w.__kidflixPdfR10):reject(Error("PDF_RUNTIME_UNAVAILABLE"));};document.head.appendChild(script);
 }).catch(e=>{pending=undefined;throw e;});return pending;
}
export function PdfReader({href="",locale,alt,bytes:initialBytes,m,assetId,primaryView=false,allowZoom=true,onReady,onFailure}:{href?:string;locale:Locale;alt:string;bytes?:Uint8Array;m?:Row;assetId?:string;primaryView?:boolean;allowZoom?:boolean;onReady?:()=>void;onFailure?:()=>void}){
 const tr=(en:string,fr:string,ar:string)=>locale==="fr"?fr:locale==="ar"?ar:en;
 const root=useRef<HTMLElement>(null),viewport=useRef<HTMLDivElement>(null),paper=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),doc=useRef<Document|null>(null),data=useRef<Uint8Array|undefined>(undefined);
 const hostView=useContext(NativeViewContext),classView=useContext(ClassroomControllerContext),ownView=useImmersiveStage(root,trigger,locale),controller=classView||hostView?.controller||ownView;
 const requestDownload=usePdfDownload(),output=m&&assetId?pdfDownloadOutput(m,assetId):null;
 const [count,setCount]=useState(0),[page,setPage]=useState(1),[width,setWidth]=useState(0),[zoom,setZoom]=useState(1),[rotation,setRotation]=useState(0),[attempt,setAttempt]=useState(0),[phase,setPhase]=useState<"loading"|"drawing"|"ready"|"error">("loading"),[error,setError]=useState("");
 const callbacks=useRef({onReady,onFailure});callbacks.current={onReady,onFailure};
 const step=(delta:number)=>setZoom(v=>Math.max(.25,Math.min(3,Math.round((v+delta)*100)/100)));
 const fit=()=>{setZoom(1);viewport.current?.scrollTo({left:0,top:0});};
 useNativeView({enabled:primaryView,identity:href||alt,format:"PDF",zoom:allowZoom?zoom:undefined,min:.25,max:3,zoomLabel:"content",step,fit:allowZoom?fit:undefined,internalToolbar:true});
 const view:ViewRegistration={owner:"pdf",format:"PDF",zoom:allowZoom?zoom:null,min:.25,max:3,zoomLabel:"content",step,fit,canFit:allowZoom,internalToolbar:true};
 useEffect(()=>{
  const node=viewport.current;if(!node)return;let frame=0;
  const measure=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>setWidth(Math.max(1,Math.floor(node.clientWidth))));};
  const observer=typeof ResizeObserver==="function"?new ResizeObserver(measure):null;observer?.observe(node);window.addEventListener("resize",measure);measure();
  return()=>{observer?.disconnect();window.removeEventListener("resize",measure);cancelAnimationFrame(frame);};
 },[]);
 useEffect(()=>{
  let live=true,task:Task|undefined;const abort=new AbortController();doc.current=null;data.current=undefined;setCount(0);setPage(1);setPhase("loading");setError("");setZoom(1);setRotation(0);
  const timeout=setTimeout(()=>abort.abort(),90000);
  void(async()=>{try{
   const lib=await runtime();if(!live)return;
   const bytes=initialBytes||await readPdfResponse(await fetch(href,{credentials:"same-origin",cache:"no-store",signal:abort.signal}),abort.signal);
   if(!live||abort.signal.aborted)return;data.current=bytes;
   task=lib.getDocument({data:new Uint8Array(bytes),isEvalSupported:false,enableXfa:false,isOffscreenCanvasSupported:false,cMapUrl:PDF_RUNTIME+"cmaps/",cMapPacked:true,standardFontDataUrl:PDF_RUNTIME+"standard_fonts/",maxImageSize:16_000_000});
   const loaded=await task.promise;if(!live)return;if(!Number.isSafeInteger(loaded.numPages)||loaded.numPages<1)throw Error("PDF_EMPTY");doc.current=loaded;setCount(loaded.numPages);setPhase("drawing");
  }catch(e){if(live){setError(e instanceof Error?e.message:"PDF_LOAD_FAILED");setPhase("error");callbacks.current.onFailure?.();void task?.destroy().catch(()=>{});}}finally{clearTimeout(timeout);}})();
  const fail=()=>{if(live){setError("PDF_TIMEOUT");setPhase("error");callbacks.current.onFailure?.();void task?.destroy().catch(()=>{});}};abort.signal.addEventListener("abort",fail,{once:true});
  return()=>{live=false;clearTimeout(timeout);abort.abort();doc.current=null;data.current=undefined;void task?.destroy().catch(()=>{});};
 },[href,initialBytes,attempt]);
 useEffect(()=>{
  if(!count||!doc.current||!paper.current||width<1)return;const loaded=doc.current,node=paper.current;let live=true,render:ReturnType<Page["render"]>|undefined,pdfPage:Page|undefined,canvas:HTMLCanvasElement|undefined;
  setPhase("drawing");node.replaceChildren();const timeout=setTimeout(()=>{if(live){live=false;render?.cancel();setPhase("error");setError("PDF_RENDER_TIMEOUT");callbacks.current.onFailure?.();}},30000);
  void(async()=>{try{
   pdfPage=await loaded.getPage(page);if(!live)return;const base=pdfPage.getViewport({scale:1,rotation});if(!(base.width>0&&base.height>0))throw Error("PDF_PAGE_INVALID");
   const preferred=width*zoom/base.width*Math.min(window.devicePixelRatio||1,2),scale=Math.min(preferred,Math.sqrt(4_000_000/(base.width*base.height)),4096/base.width,4096/base.height),v=pdfPage.getViewport({scale,rotation});
   canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.floor(v.width));canvas.height=Math.max(1,Math.floor(v.height));canvas.setAttribute("role","img");canvas.setAttribute("aria-label",alt+" · "+page+" / "+count);
   const ctx=canvas.getContext("2d",{alpha:false});if(!ctx)throw Error("PDF_CANVAS_UNAVAILABLE");render=pdfPage.render({canvasContext:ctx,viewport:v});await render.promise;if(!live)return;node.replaceChildren(canvas);setPhase("ready");callbacks.current.onReady?.();
  }catch(e){if(live){setPhase("error");setError(e instanceof Error?e.message:"PDF_RENDER_FAILED");callbacks.current.onFailure?.();}}finally{clearTimeout(timeout);pdfPage?.cleanup();if(!live&&canvas){canvas.width=0;canvas.height=0;}}})();
  return()=>{live=false;clearTimeout(timeout);render?.cancel();node.replaceChildren();if(canvas){canvas.width=0;canvas.height=0;}};
 },[count,page,width,zoom,rotation,alt]);
 const ready=count>0&&phase!=="error";
 return <section ref={root} tabIndex={-1} className={s.reader} data-kidflix-pdf="r11" data-kidflix-apk-pdf="r11" data-kidflix-pdf-phase={phase} data-pdf-error={phase==="error"?error:undefined} aria-label={alt||"PDF"} dir={locale==="ar"?"rtl":"ltr"}>
  <NativeViewToolbar embedded locale={locale} controller={controller} view={view} trigger={trigger}>
   <div className={s.pages}>
    <button type="button" disabled={!ready||page<=1} onClick={()=>setPage(n=>n-1)} aria-label={tr("Previous page","Page précédente","الصفحة السابقة")}><ChevronLeft size={17}/></button>
    <label><span className={s.sr}>{tr("Page","Page","صفحة")}</span><input type="number" min={1} max={count||1} value={page} disabled={!ready} aria-label={tr("Page","Page","صفحة")} onChange={e=>{const n=Number(e.target.value);if(Number.isInteger(n)&&n>=1&&n<=count)setPage(n);}}/></label><span>/ {count||"—"}</span>
    <button type="button" disabled={!ready||page>=count} onClick={()=>setPage(n=>n+1)} aria-label={tr("Next page","Page suivante","الصفحة التالية")}><ChevronRight size={17}/></button>
   </div>
   <button type="button" disabled={!ready} onClick={()=>setRotation(v=>(v+90)%360)} aria-label={tr("Rotate page","Tourner la page","تدوير الصفحة")}><RotateCw size={17}/></button>
   {output&&requestDownload&&m&&assetId?<button type="button" disabled={!ready} onClick={()=>requestDownload({m,locale,assetId,outputId:output.id,previewBytes:data.current})}><Download size={17}/>{tr("Download this PDF","Télécharger ce PDF","تنزيل هذا الملف")}</button>:null}
  </NativeViewToolbar>
  {phase!=="ready"?<div className={s.notice} role={phase==="error"?"alert":"status"}><p>{phase==="error"?tr("The document could not load. Retry.","Le document n’a pas pu être chargé. Réessayez.","تعذر تحميل المستند. أعد المحاولة."):phase==="loading"?tr("Loading document…","Chargement du document…","جارٍ تحميل المستند…"):tr("Rendering page…","Affichage de la page…","جارٍ عرض الصفحة…")}</p>{phase==="error"?<><small>{error.includes("TOO_LARGE")?tr("This document exceeds the supported size.","Ce document dépasse la taille prise en charge.","يتجاوز المستند الحجم المدعوم."):tr("Check your connection and try again.","Vérifiez votre connexion et réessayez.","تحقق من اتصالك وأعد المحاولة.")}</small><button type="button" onClick={()=>setAttempt(n=>n+1)}><RefreshCw size={16}/>{tr("Retry","Réessayer","إعادة المحاولة")}</button></>:null}</div>:null}
  <div className={s.viewport} ref={viewport}><div className={s.paper} ref={paper} style={{width:zoom*100+"%"}} hidden={phase==="error"}/></div>
 </section>;
}
