"use client";
import {useState,useRef,useEffect} from "react";
import {tr} from "../catalogue";
import {I} from "../Icons";
import {emitVisitor} from "../journey/events";
import {visualDownloadPlan,visualDownloadHref,visualFilename,VISUAL_MAX_BYTES} from "./visual-collection";
import type {PlayerProps} from "./shared";
import s from "./visual-artwork.module.css";
export function VisualCollectionActions({p,activeId}:{p:PlayerProps;activeId?:string}){
 const {m,locale,preview}=p,plan=visualDownloadPlan(m),active=plan.files.find(f=>f.id===activeId);
 const [busy,setBusy]=useState(""),[notice,setNotice]=useState(""),[printUrl,setPrintUrl]=useState("");
 const controller=useRef<AbortController|null>(null),blobUrl=useRef("");
 useEffect(()=>()=>{controller.current?.abort();if(blobUrl.current)URL.revokeObjectURL(blobUrl.current);},[]);
 if(preview||(!activeId&&!plan.files.length)||(activeId&&!active))return null;
 const label=(a:string,b:string,c:string)=>tr([a,b,c],locale);
 async function run(format:"image"|"zip"|"pdf"|"print",id?:string){
  if(controller.current)return;
  const abort=new AbortController();controller.current=abort;setBusy(format);setNotice("");setPrintUrl("");
  if(blobUrl.current){URL.revokeObjectURL(blobUrl.current);blobUrl.current="";}
  const timer=setTimeout(()=>abort.abort(),130000);
  try{
   const expected=format==="image"?active!.mime:format==="zip"?"application/zip":"application/pdf";
   const response=await fetch(visualDownloadHref(m,locale,format,id),{signal:abort.signal,cache:"no-store",credentials:"same-origin"});
   if(!response.ok||response.headers.get("content-type")?.split(";")[0]!==expected||Number(response.headers.get("content-length")||0)>VISUAL_MAX_BYTES)throw Error("DOWNLOAD_UNAVAILABLE");
   const blob=await response.blob();if(!blob.size||blob.size>VISUAL_MAX_BYTES)throw Error("DOWNLOAD_SIZE");
   const bytes=new Uint8Array(await blob.slice(0,8).arrayBuffer()),signature=expected==="application/pdf"?[37,80,68,70,45]:expected==="application/zip"?[80,75,3,4]:expected==="image/png"?[137,80,78,71,13,10,26,10]:[255,216,255];
   if(!signature.every((b,i)=>bytes[i]===b))throw Error("DOWNLOAD_FORMAT");
   const url=URL.createObjectURL(blob);blobUrl.current=url;
   if(format==="print")setPrintUrl(url);
   else{const a=document.createElement("a");a.href=url;a.download=visualFilename(format==="image"?active!.name:String(m.title||m.key),expected);document.body.appendChild(a);a.click();a.remove();}
   emitVisitor(m.key,locale,m.releaseId,"download_intent");
   setNotice(label("File ready","Fichier prêt","الملف جاهز"));
  }catch{if(!abort.signal.aborted)setNotice(label("File unavailable or exceeds collection limits. Try an individual image.","Fichier indisponible ou limite dépassée. Essayez une image individuelle.","الملف غير متاح أو تجاوز الحد. جرّب تنزيل صورة منفردة."));}
  finally{clearTimeout(timer);controller.current=null;setBusy("");}
 }
 return <div className={s.downloads} data-kidflix-visual-downloads>
   {active?<button type="button" disabled={!!busy} onClick={()=>void run("image",active.id)}><I name="Download" size={17}/>{label("Download image","Télécharger l’image","تنزيل الصورة")} · {active.mime==="image/png"?"PNG":"JPG"}</button>:null}
   {!activeId&&plan.complete?<button type="button" disabled={!!busy} onClick={()=>void run("zip")}><I name="Download" size={17}/>{label("Download collection","Télécharger la collection","تنزيل المجموعة")} · ZIP ({plan.files.length})</button>:null}
   {!activeId&&plan.print?<><button type="button" disabled={!!busy} onClick={()=>void run("pdf")}><I name="FileText" size={17}/>{label("Download printable PDF","Télécharger le PDF imprimable","تنزيل PDF للطباعة")}</button><button type="button" disabled={!!busy} onClick={()=>void run("print")}><I name="Printer" size={17}/>{label("Prepare print collection","Préparer l’impression","إعداد المجموعة للطباعة")}</button></>:null}
   {!activeId&&plan.files.length&&!plan.complete?<small>{label("Full collection unavailable. Download authorized images individually in the player.","Collection complète indisponible. Téléchargez les images autorisées individuellement dans le lecteur.","المجموعة الكاملة غير متاحة. نزّل الصور المسموح بها منفردة من المشغّل.")}</small>:null}
   {busy?<div role="status">{label("Preparing original files…","Préparation des fichiers originaux…","جارٍ إعداد الملفات الأصلية…")} <button type="button" onClick={()=>controller.current?.abort()}>{label("Cancel","Annuler","إلغاء")}</button></div>:null}
   {notice?<small role="status">{notice}</small>:null}
   {printUrl?<a href={printUrl} target="_blank" rel="noopener noreferrer">{label("Open PDF and print","Ouvrir le PDF et imprimer","فتح PDF والطباعة")}</a>:null}
 </div>;
}
