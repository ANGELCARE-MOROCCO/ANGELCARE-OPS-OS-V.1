"use client";
import {useEffect,useState} from "react";
import type {Locale} from "./catalogue";
import {readEngagement,type EngagementProjection} from "./engagement-estimates";
const inflight=new Map<string,Promise<EngagementProjection|null>>();
function load(key:string,locale:Locale,releaseId:string){
 const cacheKey=locale+":"+releaseId+":"+key,existing=inflight.get(cacheKey);if(existing)return existing;
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),12000);
 const promise=fetch("/api/kidflix/experience/"+encodeURIComponent(key)+"/engagement?locale="+locale,{credentials:"same-origin",cache:"no-store",signal:c.signal})
  .then(async r=>r.ok?readEngagement(await r.json()):null).catch(()=>null).finally(()=>{clearTimeout(timer);inflight.delete(cacheKey)});
 inflight.set(cacheKey,promise);return promise;
}
export function useEngagementProjection(key:string,locale:Locale,releaseId:string|undefined,enabled=true){
 const identity=locale+":"+releaseId+":"+key,[state,setState]=useState<{identity:string;value:EngagementProjection|null}|null>(null);
 useEffect(()=>{
  if(!enabled||!releaseId)return;
  let active=true;
  const refresh=async()=>{if(document.visibilityState==="hidden")return;const value=await load(key,locale,releaseId);if(active)setState({identity,value})};
  const storage=(e:StorageEvent)=>{if(e.key==="kidflix.estimate.changed")void refresh()};
  void refresh();const timer=window.setInterval(refresh,10000);
  window.addEventListener("focus",refresh);window.addEventListener("storage",storage);window.addEventListener("kidflix:estimate:changed",refresh);window.addEventListener("kidflix:engagement:changed",refresh);document.addEventListener("visibilitychange",refresh);
  return()=>{active=false;clearInterval(timer);window.removeEventListener("focus",refresh);window.removeEventListener("storage",storage);window.removeEventListener("kidflix:estimate:changed",refresh);window.removeEventListener("kidflix:engagement:changed",refresh);document.removeEventListener("visibilitychange",refresh)};
 },[key,locale,releaseId,enabled,identity]);
 return state?.identity===identity?state.value:null;
}
