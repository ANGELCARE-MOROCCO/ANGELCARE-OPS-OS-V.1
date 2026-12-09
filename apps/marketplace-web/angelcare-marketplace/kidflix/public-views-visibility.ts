"use client";
import {useSyncExternalStore} from "react";
export const PUBLIC_VIEWS_CHANGE="kidflix.public-views.changed";
const API="/api/kidflix/public-views-visibility";
// One shared subscription and one in-flight request per browser tab, never per card.
// Browser storage signals invalidation only; it cannot turn public counters on.
let visible=false,request:AbortController|null=null,poll:ReturnType<typeof setInterval>|null=null,expiry:ReturnType<typeof setTimeout>|null=null;
const listeners=new Set<()=>void>();
function set(next:boolean){if(visible===next)return;visible=next;for(const listener of [...listeners])listener();}
function clearExpiry(){if(expiry!==null)clearTimeout(expiry);expiry=null;}
function cancel(){const previous=request;request=null;previous?.abort();}
function invalidate(){cancel();clearExpiry();set(false);void refresh();}
async function refresh(){
 if(request||!listeners.size||document.visibilityState!=="visible")return;
 const controller=new AbortController();request=controller;
 const timeout=setTimeout(()=>controller.abort(),5000);
 try{
  const r=await fetch(API,{cache:"no-store",credentials:"omit",signal:controller.signal});
  const v=await r.json();
  if(!r.ok||typeof v.visible!=="boolean")throw Error("VISIBILITY_UNAVAILABLE");
  if(request===controller&&listeners.size){
   set(v.visible);clearExpiry();expiry=setTimeout(()=>set(false),7000);
  }
 }catch{if(request===controller){clearExpiry();set(false);}}
 finally{clearTimeout(timeout);if(request===controller)request=null;}
}
function wake(){if(document.visibilityState==="visible"){void refresh();}else{cancel();clearExpiry();set(false);}}
function storage(e:StorageEvent){if(e.key===PUBLIC_VIEWS_CHANGE)invalidate();}
export function notifyPublicViewsChanged(){
 try{localStorage.setItem(PUBLIC_VIEWS_CHANGE,crypto.randomUUID());}catch{/* Polling remains available. */}
 window.dispatchEvent(new Event(PUBLIC_VIEWS_CHANGE));
}
function subscribe(listener:()=>void){
 listeners.add(listener);
 if(listeners.size===1){
  void refresh();poll=setInterval(()=>void refresh(),3000);
  window.addEventListener("focus",wake);window.addEventListener("storage",storage);
  window.addEventListener(PUBLIC_VIEWS_CHANGE,invalidate);document.addEventListener("visibilitychange",wake);
 }
 return()=>{
  listeners.delete(listener);
  if(!listeners.size){if(poll!==null)clearInterval(poll);poll=null;cancel();clearExpiry();visible=false;
   window.removeEventListener("focus",wake);window.removeEventListener("storage",storage);
   window.removeEventListener(PUBLIC_VIEWS_CHANGE,invalidate);document.removeEventListener("visibilitychange",wake);}
 };
}
const snapshot=()=>visible;
const serverSnapshot=()=>false;
export function usePublicViewsVisibility(){return useSyncExternalStore(subscribe,snapshot,serverSnapshot);}
