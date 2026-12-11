"use client";
import {useCallback,useEffect,useRef,useState,type RefObject} from "react";
import type {Locale} from "../../catalogue";
import {presentFallbackStage} from "./fallback-stage";
import {acquirePresentationScrollLock} from "./scroll-lock";
const message=(l:Locale,en:string,fr:string,ar:string)=>l==="fr"?fr:l==="ar"?ar:en;
type Orientation=ScreenOrientation & {lock?:(mode:"landscape")=>Promise<void>;unlock?:()=>void};
type Lease={element:HTMLElement;close:()=>Promise<boolean>};
let owner:Lease|null=null;
export function activePresentationElement():HTMLElement|null{return owner?.element.isConnected?owner.element:null;}
/** Serialize presentation transitions: the classroom cannot open while a previous
 * owner is entering or failing to exit fullscreen. Never exit unrelated fullscreen. */
export async function closeActivePresentation():Promise<boolean>{
 return owner?owner.close():!document.fullscreenElement;
}
export function useImmersiveStage(stage:RefObject<HTMLElement|null>,trigger:RefObject<HTMLElement|null>,locale:Locale){
 const [active,setActive]=useState(false),[landscape,setLandscape]=useState(false),[fallback,setFallback]=useState(false),[notice,setNotice]=useState(""),[orientationLocked,setOrientationLocked]=useState(false);
 const lease=useRef<Lease|null>(null),pending=useRef<Promise<boolean>|null>(null),closing=useRef<Promise<boolean>|null>(null),restore=useRef<(()=>void)|null>(null),locked=useRef(false),mounted=useRef(true),generation=useRef(0),orientationEpoch=useRef(0),orienting=useRef(false),prior=useRef<{x:number;y:number;focus:HTMLElement|null;releaseScroll:()=>void}|null>(null);
 const unlock=useCallback(()=>{orientationEpoch.current++;if(locked.current){try{(screen.orientation as Orientation|undefined)?.unlock?.()}catch{}locked.current=false;}if(mounted.current)setOrientationLocked(false)},[]);
 const finish=useCallback((returnFocus=true)=>{
  const current=lease.current;if(!current)return;
  generation.current++;unlock();restore.current?.();restore.current=null;
  if(owner===current)owner=null;lease.current=null;
  const prev=prior.current;prior.current=null;
  prev?.releaseScroll();
  if(mounted.current){setActive(false);setLandscape(false);setFallback(false);setNotice("");}
  if(returnFocus&&prev)requestAnimationFrame(()=>{if(owner||document.querySelector("[data-kidflix-modal-root]"))return;window.scrollTo(prev.x,prev.y);if(prev.focus?.isConnected)prev.focus.focus({preventScroll:true})});
 },[unlock]);
 const close=useCallback(async():Promise<boolean>=>{
  if(closing.current)return closing.current;
  const task=(async()=>{
   if(pending.current)await pending.current;
   const current=lease.current;if(!current)return true;
   if(document.fullscreenElement===current.element){
    try{await document.exitFullscreen()}catch{setNotice(message(locale,"Use the browser exit control.","Utilisez la commande de sortie du navigateur.","استخدم زر الخروج في المتصفح."));return false;}
    if(document.fullscreenElement===current.element)return false;
   }
   finish();return true;
  })();
  closing.current=task;try{return await task}finally{if(closing.current===task)closing.current=null}
 },[finish,locale]);
 const rotate=useCallback(async()=>{
  const current=lease.current;if(!current||orienting.current)return;
  orienting.current=true;
  try{
  if(locked.current){unlock();setNotice("");return;}
  // Class Mode begins as a same-element top-layer expansion. A user-initiated
  // rotation can upgrade it to native fullscreen where supported.
  if(restore.current&&!pending.current&&!closing.current&&typeof current.element.requestFullscreen==="function"&&!document.fullscreenElement){
   const el=current.element,epoch=generation.current;
   restore.current();restore.current=null;
   const task=(async()=>{
    try{await el.requestFullscreen({navigationUI:"hide"})}catch{}
    if(!mounted.current||lease.current!==current||generation.current!==epoch){if(document.fullscreenElement===el)try{await document.exitFullscreen()}catch{}return false;}
    if(document.fullscreenElement===el){setFallback(false);return true;}
    try{restore.current=presentFallbackStage(el);setFallback(true);return false;}catch{finish();return false;}
   })();pending.current=task;try{await task}finally{if(pending.current===task)pending.current=null}
   if(lease.current!==current||closing.current)return;
  }
  const epoch=++orientationEpoch.current;
  const update=()=>setLandscape(matchMedia("(orientation: landscape)").matches);
  try{
   const orientation=screen.orientation as Orientation|undefined;
   if(document.fullscreenElement!==current.element||!orientation?.lock)throw Error("ORIENTATION_UNAVAILABLE");
   await orientation.lock("landscape");
   if(epoch!==orientationEpoch.current||lease.current!==current){if((!owner||owner===current)&&!locked.current)try{orientation.unlock?.()}catch{}return;}
   locked.current=true;setOrientationLocked(true);setNotice("");update();
  }catch{
   if(epoch!==orientationEpoch.current||lease.current!==current)return;
   update();setNotice(message(locale,"Rotate your device for landscape viewing. Orientation is not locked.","Tournez votre appareil pour l’affichage paysage. L’orientation n’est pas verrouillée.","أدر جهازك للعرض الأفقي. اتجاه الشاشة غير مقفل."));
  }
  }finally{orienting.current=false;}
 },[locale,unlock,finish]);
 const open=useCallback(async(requestLandscape=false,preferNative=true):Promise<boolean>=>{
  const el=stage.current;if(!el||!mounted.current)return false;
  if(pending.current)return pending.current;
  if(lease.current){if(requestLandscape)await rotate();return true;}
  if(owner||document.fullscreenElement){setNotice(message(locale,"Close the active presentation first.","Fermez d’abord l’affichage actif.","أغلق العرض النشط أولاً."));return false;}
  const current:Lease={element:el,close};owner=current;lease.current=current;const epoch=++generation.current;
  prior.current={x:window.scrollX,y:window.scrollY,focus:document.activeElement instanceof HTMLElement?document.activeElement:trigger.current,releaseScroll:acquirePresentationScrollLock()};
  setNotice("");
  const task=(async()=>{
   let native=false;
   try{if(preferNative&&typeof el.requestFullscreen==="function"){await el.requestFullscreen({navigationUI:"hide"});native=document.fullscreenElement===el;}}catch{}
   if(!mounted.current||epoch!==generation.current||lease.current!==current){if(document.fullscreenElement===el)try{await document.exitFullscreen()}catch{}return false;}
   try{if(!native)restore.current=presentFallbackStage(el);}
   catch{finish();return false;}
   setFallback(!native);setActive(true);setLandscape(matchMedia("(orientation: landscape)").matches);
   el.focus({preventScroll:true});return true;
  })();
  pending.current=task;let ok=false;try{ok=await task}finally{if(pending.current===task)pending.current=null;}
  if(ok&&requestLandscape&&lease.current===current&&!closing.current)await rotate();
  return ok;
 },[stage,trigger,close,finish,locale,rotate]);
 const toggle=useCallback(async(requestLandscape=false)=>{
  if(requestLandscape){if(lease.current){await rotate();return true;}return open(true);}
  return lease.current?close():open(false);
 },[close,open,rotate]);
 const toggleLandscape=useCallback(()=>toggle(true),[toggle]);
 useEffect(()=>{
  const changed=()=>{const current=lease.current;if(current&&!pending.current&&!restore.current&&document.fullscreenElement!==current.element)finish();};
  const media=matchMedia("(orientation: landscape)"),orientation=()=>{if(lease.current)setLandscape(media.matches)};
  document.addEventListener("fullscreenchange",changed);media.addEventListener?.("change",orientation);window.addEventListener("resize",orientation);
  return()=>{document.removeEventListener("fullscreenchange",changed);media.removeEventListener?.("change",orientation);window.removeEventListener("resize",orientation)};
 },[finish]);
 useEffect(()=>{
  if(!active)return;
  const key=(e:KeyboardEvent)=>{
   const current=lease.current;if(!current||owner!==current)return;const el=current.element;
   if(el.querySelector("[data-kidflix-modal-root]"))return;
   if(e.key==="Escape"&&restore.current){e.preventDefault();e.stopImmediatePropagation();void close();return;}
   if(e.key!=="Tab")return;
   const nodes=Array.from(el.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),iframe,[tabindex="0"]')).filter(n=>n.getClientRects().length>0);
   if(!nodes.length){e.preventDefault();el.focus();return;}
   const first=nodes[0],last=nodes[nodes.length-1];
   if(e.shiftKey&&(document.activeElement===first||document.activeElement===el)){e.preventDefault();last.focus()}
   else if(!e.shiftKey&&(document.activeElement===last||document.activeElement===el)){e.preventDefault();first.focus()}
  };
  document.addEventListener("keydown",key,true);return()=>document.removeEventListener("keydown",key,true);
 },[active,close]);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;const el=lease.current?.element;finish(false);if(el&&document.fullscreenElement===el)void document.exitFullscreen().catch(()=>undefined)}},[finish]);
 return {active,landscape,orientationLocked,fallback,notice,open,close,toggle,toggleLandscape};
}
export type ImmersiveController=ReturnType<typeof useImmersiveStage>;
