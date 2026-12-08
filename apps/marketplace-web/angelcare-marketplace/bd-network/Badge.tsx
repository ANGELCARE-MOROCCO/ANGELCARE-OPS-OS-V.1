"use client";
import {useEffect,useSyncExternalStore} from "react";
import {bdVisualActive,type BDVisual} from "./visual";
import {BDVisualMark} from "./VisualMark";
import {CounterValue} from "./CounterValue";
import type {BDCounterMode} from "./counter";
import type {RealtimeChannel} from "@supabase/supabase-js";
import {createClient} from "@/lib/supabase/client";
import {resolveBDPublicIdentity} from "@/angelcare-marketplace/bd-network/public-actions";
import {lookupKeys,type BDKind} from "./contract";
import css from "./badge.module.css";
type Snapshot={revision:string;values:ReadonlyMap<string,string>;visual:BDVisual|null;mode:BDCounterMode};
const empty:Snapshot={revision:"",values:new Map(),visual:null,mode:"none"};
let snapshot=empty;
const listeners=new Set<()=>void>(),watches=new Map<string,number>();
let timer:ReturnType<typeof setInterval>|undefined,signal:RealtimeChannel|undefined,client:ReturnType<typeof createClient>|undefined,scheduled=false,running=false,again=false,reported=false,generation=0;
function subscribeSnapshot(fn:()=>void){listeners.add(fn);return()=>{listeners.delete(fn)}}
function getSnapshot(){return snapshot}
function getServerSnapshot(){return empty}
function publish(next:Snapshot){
 if(next.revision===snapshot.revision&&next.mode===snapshot.mode&&JSON.stringify(next.visual)===JSON.stringify(snapshot.visual)&&next.values.size===snapshot.values.size&&[...next.values].every(([k,v])=>snapshot.values.get(k)===v))return
 snapshot=next;listeners.forEach(fn=>fn())
}
async function refresh(){
 if(running){again=true;return}
 if(typeof document==="undefined"||document.visibilityState==="hidden"||!watches.size)return
 running=true
 const epoch=generation
 try{
  // Never retain an expired scheduled mark while the transport is unavailable.
  if(snapshot.visual&&!bdVisualActive(snapshot.visual))publish({...snapshot,visual:null})
  const keys=[...watches.keys()]
  const values=new Map<string,string>()
  let config:Awaited<ReturnType<typeof resolveBDPublicIdentity>>|undefined
  for(let i=0;i<keys.length;i+=80){
   const result=await resolveBDPublicIdentity(keys.slice(i,i+80))
   if(config&&(config.revision!==result.revision||config.mode!==result.mode||JSON.stringify(config.visual)!==JSON.stringify(result.visual))){again=true;return}
   config=result
   for(const row of result.rows)if(watches.has(row.lookup_key))values.set(row.lookup_key,row.reference)
  }
  if(epoch!==generation||!watches.size){again=true;return}
  if(config)publish({revision:config.revision,values,visual:config.visual,mode:config.mode})
  reported=false
 }catch{
  if(!reported){console.warn("[BD Network] Public identity refresh failed; retrying on the existing refresh cadence.");reported=true}
 }finally{running=false;if(again){again=false;schedule()}}
}
function schedule(){if(scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;void refresh()})}
function watch(key:string){
 watches.set(key,(watches.get(key)||0)+1);schedule()
 if(!timer){
  timer=setInterval(schedule,10000);window.addEventListener("focus",schedule);document.addEventListener("visibilitychange",schedule)
  try{client=createClient();signal=client.channel("angelcare-bd-revision-r1").on("postgres_changes",{event:"UPDATE",schema:"public",table:"ac_bd_revision_r1"},schedule).subscribe(status=>{if(status==="SUBSCRIBED")schedule()})}catch{/* polling remains authoritative */}
 }
 return()=>{
  const n=(watches.get(key)||1)-1
  if(n>0)watches.set(key,n);else{watches.delete(key);if(snapshot.values.has(key)){const values=new Map(snapshot.values);values.delete(key);publish({...snapshot,values})}}
  if(!watches.size){generation++;if(timer){clearInterval(timer);timer=undefined}if(signal&&client)void client.removeChannel(signal);signal=undefined;client=undefined;window.removeEventListener("focus",schedule);document.removeEventListener("visibilitychange",schedule);publish(empty)}
 }
}
export function BDBadge({kind,id,card=false}:{kind:BDKind;id?:string|null;card?:boolean}){
 const signature=lookupKeys(kind,id).join("\n")
 useEffect(()=>{const unsubs=signature.split("\n").filter(Boolean).map(watch);return()=>unsubs.forEach(fn=>fn())},[signature])
 const current=useSyncExternalStore(subscribeSnapshot,getSnapshot,getServerSnapshot)
 const value=current.values.get(signature)||"",visual=current.visual,mode=current.mode
 if(!value)return null
 return <span data-bd-network={kind} data-bd-placement={card?"image":"detail"} className={card?css.corner:css.inline} role="img" aria-label={"BD reference "+value}><BDVisualMark visual={visual}/><CounterValue key={signature} value={value} mode={mode}/></span>;
}
