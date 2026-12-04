import type { Locale } from "../catalogue";
/** Observations and intents only. Verified outcomes require a server-issued receipt. */
export function notifyJourney(key:string,action:string){window.dispatchEvent(new CustomEvent("kidflix:visitor",{detail:{key,action}}))}
function permitted(){
 try{return navigator.doNotTrack!=="1"&&(navigator as Navigator&{globalPrivacyControl?:boolean}).globalPrivacyControl!==true&&JSON.parse(localStorage.getItem("kidflix.personal.v3")||"null")?.preferences?.measurement===true&&location.pathname.startsWith("/kidflix/")}catch{return false}
}
let tail:Promise<unknown>=Promise.resolve(),pending=0;
export function emitVisitor(key:string,locale:Locale,releaseId:string,action:string,receipt?:string,eventId?:string):Promise<boolean>{
 if(!releaseId||!permitted()||pending>=32)return Promise.resolve(false);
 let id:string;try{id=eventId||crypto.randomUUID()}catch{return Promise.resolve(false)}
 pending++;
 const run=async()=>{for(let attempt=0;attempt<3;attempt++){
  if(!permitted())return false;
  try{
   const response=await fetch("/api/kidflix/experience/"+encodeURIComponent(key)+"/runtime",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({operation:"event",id,locale,releaseId,action,receipt,consent:true}),keepalive:true,signal:AbortSignal.timeout(5000)});
   if(response.ok){const result=await response.json();if(result.received===true){window.dispatchEvent(new CustomEvent("kidflix:engagement:changed",{detail:{key}}));return true}return false}
   if(response.status!==429&&response.status<500)return false;
  }catch{/* retry the same receipt, never create another event ID */}
  if(attempt<2)await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)));
 }console.warn("[KIDFLIX] VISITOR_EVENT_UNACKNOWLEDGED",action);return false};
 const result=tail.then(run,run).finally(()=>{pending--});tail=result.catch(()=>false);return result;
}
