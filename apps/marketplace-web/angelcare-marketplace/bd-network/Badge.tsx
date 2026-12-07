"use client";
import {useEffect,useState,useSyncExternalStore} from "react";
import {BD_VISUAL_PUBLIC_FIELDS,bdVisualActive,normalizeBDVisual,type BDVisual} from "@/angelcare-marketplace/bd-network/visual";
import {BDVisualMark} from "./VisualMark";
import {CounterValue} from "./CounterValue";
import {validCounterMode,type BDCounterMode} from "./counter";
import type {RealtimeChannel} from "@supabase/supabase-js";
import {createClient} from "@/lib/supabase/client";
function createBrowserSupabaseClient(){try{return createClient()}catch{return null}}
import {resolveBDReferences} from "@/angelcare-marketplace/bd-network/public-actions";
import {lookupKeys,type BDKind} from "@/angelcare-marketplace/bd-network/contract";
import css from "./badge.module.css";
type Listener=(value:string)=>void;
let visualSnapshot:BDVisual|null=null;
let cachedIcon:{token:string;png:string}|null=null;
const visualListeners=new Set<()=>void>();
function subscribeVisual(fn:()=>void){visualListeners.add(fn);return()=>{visualListeners.delete(fn);};}
function getVisual(){return visualSnapshot;}
function serverVisual(){return null;}
function setVisual(next:BDVisual|null){if(JSON.stringify(next)===JSON.stringify(visualSnapshot))return;visualSnapshot=next;visualListeners.forEach(fn=>fn());}
async function refreshVisual(db:NonNullable<ReturnType<typeof createBrowserSupabaseClient>>){
 if(visualSnapshot&&!bdVisualActive(visualSnapshot))setVisual(null);
 const r=await db.from("ac_bd_visual_public_r1").select(BD_VISUAL_PUBLIC_FIELDS).maybeSingle();
 if(r.error)return;
 if(!r.data){setVisual(null);return;}
 const metadata=r.data as unknown as Omit<BDVisual,"image_png">&{image_token:string|null};
 let png:string|null=null;
 if(metadata.source==="upload"){
  const token=metadata.image_token;
  if(!token)return;
  if(cachedIcon?.token===token)png=cachedIcon.png;
  else{
   const image=await db.from("ac_bd_visual_public_r1").select("image_png").eq("image_token",token).maybeSingle();
   if(image.error||!image.data?.image_png)return; // A concurrent publication is picked up on the next native refresh.
   png=String(image.data.image_png);cachedIcon={token,png};
  }
 }
 try{setVisual(normalizeBDVisual({...metadata,image_png:png}));}catch{setVisual(null);}
}
// Shared mode snapshot, refreshed by the existing page-wide revision subscription.
let counterSnapshot:BDCounterMode="none";
const counterListeners=new Set<()=>void>();
function subscribeCounter(fn:()=>void){counterListeners.add(fn);return()=>{counterListeners.delete(fn);};}
function getCounter(){return counterSnapshot;}
function serverCounter():BDCounterMode{return "none";}
async function refreshCounter(db:NonNullable<ReturnType<typeof createBrowserSupabaseClient>>){
 const r=await db.from("ac_bd_counter_public_r1").select("mode").eq("scope","catalogue").single();
 if(r.error||!validCounterMode(r.data?.mode))return;
 const next=r.data.mode;if(next===counterSnapshot)return;counterSnapshot=next;counterListeners.forEach(fn=>fn());
}
const watches=new Map<string,Set<Listener>>(),values=new Map<string,string>();
let timer:ReturnType<typeof setInterval>|undefined,signal:RealtimeChannel|undefined,scheduled=false,running=false,again=false;
async function refresh(){if(running){again=true;return;}if(typeof document==="undefined"||document.visibilityState==="hidden")return;running=true;
 try{const db=createBrowserSupabaseClient();const keys=[...watches.keys()];
 const visualRefresh=db?refreshVisual(db).catch(()=>{}):Promise.resolve();
 if(db)await refreshCounter(db).catch(()=>{});
 try{
 for(let i=0;i<keys.length;i+=80){const chunk=keys.slice(i,i+80);const rows=await resolveBDReferences(chunk).catch(()=>null);if(rows===null)continue;const found=new Map(rows.map(x=>[x.lookup_key,x.reference]));
 for(const key of chunk){if(!watches.has(key))continue;const next=found.get(key)||"";values.set(key,next);watches.get(key)?.forEach(fn=>fn(next));}}
 }finally{await visualRefresh;}
 }finally{running=false;if(again){again=false;schedule();}}}
function schedule(){if(scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;void refresh().catch(()=>{});});}
function subscribe(key:string,listener:Listener){let list=watches.get(key);if(!list){list=new Set();watches.set(key,list);}list.add(listener);listener(values.get(key)||"");schedule();
 if(!timer){timer=setInterval(schedule,10000);window.addEventListener("focus",schedule);document.addEventListener("visibilitychange",schedule);
 const db=createBrowserSupabaseClient();if(db)signal=db.channel("angelcare-bd-revision-r1").on("postgres_changes",{event:"UPDATE",schema:"public",table:"ac_bd_revision_r1"},schedule).subscribe(status=>{if(status==="SUBSCRIBED")schedule();});
 }
 return()=>{const list=watches.get(key);list?.delete(listener);if(!list?.size){watches.delete(key);values.delete(key);}if(!watches.size&&timer){clearInterval(timer);timer=undefined;if(signal){void createBrowserSupabaseClient()?.removeChannel(signal);signal=undefined;}window.removeEventListener("focus",schedule);document.removeEventListener("visibilitychange",schedule);}};}
export function BDBadge({kind,id,card=false}:{kind:BDKind;id?:string|null;card?:boolean}){
 const signature=lookupKeys(kind,id).join("\n");const [state,setState]=useState<{signature:string;value:string}>({signature:"",value:""});
 useEffect(()=>{const keys=signature.split("\n").filter(Boolean),results=new Map<string,string>();setState({signature,value:""});const unsubs=keys.map(key=>subscribe(key,value=>{results.set(key,value);setState({signature,value:keys.map(k=>results.get(k)||"").find(Boolean)||""});}));return()=>unsubs.forEach(fn=>fn());},[signature]);
 const visual=useSyncExternalStore(subscribeVisual,getVisual,serverVisual);
 const mode=useSyncExternalStore(subscribeCounter,getCounter,serverCounter);
 const value=state.signature===signature?state.value:"";if(!value)return null;
 return <span data-bd-network={kind} className={card?css.corner:css.inline} role="img" aria-label={"BD reference "+value}><BDVisualMark visual={visual}/><CounterValue key={signature} value={value} mode={mode}/></span>;
}
