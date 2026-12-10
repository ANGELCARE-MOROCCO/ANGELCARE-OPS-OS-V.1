"use client";
import {useEffect,useSyncExternalStore} from "react";
import {BDVisualMark} from "../../bd-network/VisualMark";
import {CounterValue} from "../../bd-network/CounterValue";
import {bdVisualActive,type BDVisual} from "../../bd-network/visual";
import {validCounterMode,type BDCounterMode} from "../../bd-network/counter";
import {BD_KF_KEY,BD_KF_UUID,BD_KF_REFERENCE} from "./contract";
import type {Locale} from "../catalogue";
import s from "./kidflix-bd.module.css";
type Identity={key:string;release:string;reference:string;visual:BDVisual|null;mode:BDCounterMode};
type Watch={key:string;release:string;locale:Locale;count:number};
const empty=new Map<string,Identity>();let snapshot:ReadonlyMap<string,Identity>=empty;
const listeners=new Set<()=>void>(),watches=new Map<string,Watch>();
let timer:ReturnType<typeof setInterval>|undefined,queued=false,running=false,again=false,version=0;
const signature=(key:string,release:string,locale:Locale)=>locale+":"+key+":"+release;
function subscribe(fn:()=>void){listeners.add(fn);return()=>{listeners.delete(fn);};}
function publish(value:ReadonlyMap<string,Identity>){snapshot=value;listeners.forEach(fn=>fn());}
function storageSignal(e:StorageEvent){if(e.key==="kidflix.bd.revision")schedule();}
function schedule(){if(queued)return;queued=true;queueMicrotask(()=>{queued=false;void refresh();});}
async function refresh(){
 if(running){again=true;return;}if(!watches.size||document.visibilityState==="hidden")return;
 running=true;const epoch=version,next=new Map<string,Identity>();
 try{
  for(const locale of ["en","fr","ar"] as const){
   const keys=[...new Set([...watches.values()].filter(w=>w.locale===locale).map(w=>w.key))];
   for(let i=0;i<keys.length;i+=24){
    const batch=keys.slice(i,i+24),r=await fetch("/api/kidflix/bd-network?"+new URLSearchParams({locale,keys:batch.join(",")}),{cache:"no-store",signal:AbortSignal.timeout(12000)});
    if(!r.ok)throw Error("BD_UNAVAILABLE");
    const body=await r.json();
    for(const row of Array.isArray(body.rows)?body.rows:[]){
     if(!BD_KF_KEY.test(row.key)||!BD_KF_UUID.test(row.release)||!BD_KF_REFERENCE.test(row.reference)||!row.reference||!validCounterMode(row.mode)||!batch.includes(row.key))continue;
     const id=signature(row.key,row.release,locale);if(watches.has(id))next.set(id,row);
    }
   }
  }
  if(epoch===version)publish(next);else again=true;
 }catch{if(epoch===version)publish(empty);}
 finally{running=false;if(again){again=false;schedule();}}
}
function watch(key:string,release:string,locale:Locale){
 const id=signature(key,release,locale),prior=watches.get(id);
 watches.set(id,{key,release,locale,count:(prior?.count||0)+1});if(!prior)version++;
 if(!timer){timer=setInterval(schedule,15000);window.addEventListener("focus",schedule);window.addEventListener("kidflix:bd-changed",schedule);window.addEventListener("storage",storageSignal);document.addEventListener("visibilitychange",schedule);}
 schedule();
 return()=>{const w=watches.get(id);if(w&&w.count>1){w.count--;return;}watches.delete(id);version++;
 const next=new Map(snapshot);next.delete(id);publish(next);
 if(!watches.size){clearInterval(timer);timer=undefined;window.removeEventListener("focus",schedule);window.removeEventListener("kidflix:bd-changed",schedule);window.removeEventListener("storage",storageSignal);document.removeEventListener("visibilitychange",schedule);publish(empty);}
 };
}
export function KidFlixBDBadge({resourceKey,release,locale,card=false,enabled=true}:{resourceKey:string;release?:string;locale:Locale;card?:boolean;enabled?:boolean}){
 useEffect(()=>{if(enabled&&release&&BD_KF_KEY.test(resourceKey)&&BD_KF_UUID.test(release))return watch(resourceKey,release,locale);},[resourceKey,release,locale,enabled]);
 const all=useSyncExternalStore(subscribe,()=>snapshot,()=>empty),id=signature(resourceKey,release||"",locale),value=enabled?all.get(id):undefined;
 if(!value)return null;
 return <span data-kidflix-bd-network="r1" data-bd-placement={card?"image":"detail"} className={card?s.corner:s.inline} role="img" aria-label={"BD reference "+value.reference}><BDVisualMark visual={bdVisualActive(value.visual)?value.visual:null}/><CounterValue key={id} value={value.reference} mode={value.mode}/></span>;
}
