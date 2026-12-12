"use client";
import {useEffect,useRef,useState} from "react";
import type {Locale} from "../catalogue";
import {PDF_RUNTIME} from "./apk-pdf-policy";
import s from "./apk-pdf-compat.module.css";

type Viewport={width:number;height:number};
type RenderTask={promise:Promise<void>;cancel():void};
type PdfPage={getViewport(options:{scale:number}):Viewport;render(options:{canvasContext:CanvasRenderingContext2D;viewport:Viewport}):RenderTask;cleanup():boolean};
type PdfDocument={numPages:number;getPage(n:number):Promise<PdfPage>};
type LoadingTask={promise:Promise<PdfDocument>;destroy():Promise<void>};
type Runtime={getDocument(options:Record<string,unknown>):LoadingTask};
type RuntimeWindow=Window & {__kidflixPdfR10?:Runtime};
let runtimePromise:Promise<Runtime>|undefined;
function runtime():Promise<Runtime>{
 const w=window as RuntimeWindow;
 if(w.__kidflixPdfR10)return Promise.resolve(w.__kidflixPdfR10);
 if(runtimePromise)return runtimePromise;
 runtimePromise=new Promise<Runtime>((resolve,reject)=>{
  const script=document.createElement("script");script.type="module";script.src=PDF_RUNTIME+"bootstrap.mjs";
  const fail=()=>{clearTimeout(timer);script.remove();reject(Error("PDF_RUNTIME_UNAVAILABLE"));};
  const timer=window.setTimeout(fail,20000);
  script.onerror=fail;script.onload=()=>{clearTimeout(timer);script.remove();const lib=w.__kidflixPdfR10;if(lib)resolve(lib);else reject(Error("PDF_RUNTIME_UNAVAILABLE"));};
  document.head.appendChild(script);
 }).catch(error=>{runtimePromise=undefined;throw error;});
 return runtimePromise;
}
const MAX_BYTES=64*1024*1024, MAX_PIXELS=4_000_000, MAX_EDGE=4096;
const words={
 en:{loading:"Loading document…",drawing:"Rendering page…",error:"The PDF could not be displayed. Please retry.",retry:"Retry",prev:"Previous",next:"Next",page:"Page",of:"of"},
 fr:{loading:"Chargement du document…",drawing:"Affichage de la page…",error:"Le PDF ne peut pas être affiché. Réessayez.",retry:"Réessayer",prev:"Précédente",next:"Suivante",page:"Page",of:"sur"},
 ar:{loading:"جارٍ تحميل المستند…",drawing:"جارٍ عرض الصفحة…",error:"تعذر عرض المستند. حاول مرة أخرى.",retry:"إعادة المحاولة",prev:"السابق",next:"التالي",page:"صفحة",of:"من"},
};
export function ApkPdfCompatibility({href,locale,alt}:{href:string;locale:Locale;alt:string}){
 const l=words[locale],host=useRef<HTMLDivElement>(null),doc=useRef<PdfDocument|null>(null);
 const [count,setCount]=useState(0),[page,setPage]=useState(1),[width,setWidth]=useState(0),[attempt,setAttempt]=useState(0),[phase,setPhase]=useState<"loading"|"drawing"|"ready"|"error">("loading");
 useEffect(()=>{
  const node=host.current;if(!node)return;
  let frame=0;
  const measure=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>setWidth(Math.floor(node.getBoundingClientRect().width)));};
  const observer=typeof ResizeObserver==="function"?new ResizeObserver(measure):null;
  observer?.observe(node);window.addEventListener("resize",measure);measure();
  return()=>{observer?.disconnect();window.removeEventListener("resize",measure);cancelAnimationFrame(frame);};
 },[]);
 useEffect(()=>{
  let live=true,task:LoadingTask|undefined;
  const abort=new AbortController();
  doc.current=null;setCount(0);setPage(1);setPhase("loading");
  const timeout=window.setTimeout(()=>{if(!live)return;live=false;abort.abort();void task?.destroy().catch(()=>{});setPhase("error");},60000);
  void (async()=>{
   try{
    if(!href)throw Error("PDF_NOT_PUBLISHED");
    const lib=await runtime();if(!live)return;
    const response=await fetch(href,{credentials:"same-origin",cache:"no-store",signal:abort.signal});
    if(!response.ok||!response.headers.get("content-type")?.startsWith("application/pdf")||Number(response.headers.get("content-length")||0)>MAX_BYTES)throw Error("PDF_DELIVERY_FAILED");
    const bytes=new Uint8Array(await response.arrayBuffer());
    if(!live)return;
    if(!bytes.length||bytes.length>MAX_BYTES||String.fromCharCode(...bytes.subarray(0,5))!=="%PDF-")throw Error("PDF_INVALID");
    task=lib.getDocument({data:bytes,isEvalSupported:false,enableXfa:false,isOffscreenCanvasSupported:false,cMapUrl:PDF_RUNTIME+"cmaps/",cMapPacked:true,standardFontDataUrl:PDF_RUNTIME+"standard_fonts/",maxImageSize:16_000_000});
    const loaded=await task.promise;if(!live)return;
    if(!Number.isSafeInteger(loaded.numPages)||loaded.numPages<1)throw Error("PDF_EMPTY");
    doc.current=loaded;setCount(loaded.numPages);setPhase("drawing");
   }catch{if(live){setPhase("error");void task?.destroy().catch(()=>{});}}
   finally{clearTimeout(timeout);}
  })();
  return()=>{live=false;clearTimeout(timeout);abort.abort();doc.current=null;void task?.destroy().catch(()=>{});};
 },[href,attempt]);
 useEffect(()=>{
  if(!count||!doc.current||width<1||!host.current)return;
  const documentRef=doc.current,node=host.current;
  let live=true,render:RenderTask|undefined,pdfPage:PdfPage|undefined,canvas:HTMLCanvasElement|undefined;
  setPhase("drawing");node.replaceChildren();
  const timeout=window.setTimeout(()=>{if(live){live=false;render?.cancel();setPhase("error");}},30000);
  void(async()=>{
   try{
    pdfPage=await documentRef.getPage(page);if(!live)return;
    const original=pdfPage.getViewport({scale:1});
    if(!(original.width>0&&original.height>0))throw Error("PDF_PAGE_INVALID");
    const preferred=width/original.width*Math.min(window.devicePixelRatio||1,2);
    const scale=Math.min(preferred,Math.sqrt(MAX_PIXELS/(original.width*original.height)),MAX_EDGE/original.width,MAX_EDGE/original.height);
    const viewport=pdfPage.getViewport({scale});
    canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.floor(viewport.width));canvas.height=Math.max(1,Math.floor(viewport.height));
    canvas.setAttribute("role","img");canvas.setAttribute("aria-label",alt+" — "+l.page+" "+page);
    const context=canvas.getContext("2d",{alpha:false});if(!context)throw Error("PDF_CANVAS_UNAVAILABLE");
    render=pdfPage.render({canvasContext:context,viewport});await render.promise;
    if(!live)return;
    node.replaceChildren(canvas);setPhase("ready");
   }catch{if(live)setPhase("error");}
   finally{clearTimeout(timeout);pdfPage?.cleanup();if(!live&&canvas){canvas.width=0;canvas.height=0;}}
  })();
  return()=>{live=false;clearTimeout(timeout);render?.cancel();node.replaceChildren();if(canvas){canvas.width=0;canvas.height=0;}};
 },[count,page,width,alt,l.page]);
 return <section className={s.reader} data-kidflix-apk-pdf="r10" data-kidflix-pdf-phase={phase} aria-label={alt||"PDF"}>
  {count>0?<div className={s.pageBar} role="group" aria-label={l.page}>
   <button type="button" disabled={page<=1||phase==="error"} onClick={()=>setPage(n=>Math.max(1,n-1))}>{l.prev}</button>
   <output aria-live="polite">{l.page} {page} {l.of} {count}</output>
   <button type="button" disabled={page>=count||phase==="error"} onClick={()=>setPage(n=>Math.min(count,n+1))}>{l.next}</button>
  </div>:null}
  {phase!=="ready"?<div className={s.notice} role={phase==="error"?"alert":"status"}><p>{phase==="error"?l.error:phase==="loading"?l.loading:l.drawing}</p>{phase==="error"?<button type="button" onClick={()=>setAttempt(n=>n+1)}>{l.retry}</button>:null}</div>:null}
  <div className={s.paper} ref={host} hidden={phase==="error"}/>
 </section>;
}
