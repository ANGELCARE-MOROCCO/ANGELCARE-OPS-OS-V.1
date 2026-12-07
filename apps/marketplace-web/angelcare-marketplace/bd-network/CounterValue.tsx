"use client";
import {useEffect,useRef,useState} from "react";
import {counterReels,interpolateCounter,numericReference,type BDCounterMode} from "./counter";
import css from "./badge.module.css";
type Transition={from:string;to:string;mode:BDCounterMode;serial:number};
function RunningCounter({run}:{run:Transition}){
 const root=useRef<HTMLSpanElement>(null),frameText=useRef<HTMLSpanElement>(null);
 const [active,setActive]=useState(false);
 const reels=active&&(run.mode==="odometer"||run.mode==="staggered-roll"||run.mode==="slot-machine")?counterReels(run.from,run.to,run.mode):null;
 useEffect(()=>{
  const el=root.current;if(!el||document.visibilityState!=="visible"||typeof window.matchMedia!=="function")return;
  const rect=el.getBoundingClientRect();
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches||rect.width===0||rect.height===0||rect.bottom<=0||rect.top>=window.innerHeight||rect.right<=0||rect.left>=window.innerWidth)return;
  setActive(true);
 },[run]);
 useEffect(()=>{
  const el=root.current;
  if(!active||!el)return;
  if(document.visibilityState!=="visible"||typeof window.matchMedia!=="function"||!numericReference(run.from)||!numericReference(run.to)){setActive(false);return;}
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)"),rect=el.getBoundingClientRect();
  if(reduced.matches||rect.width===0||rect.height===0||rect.bottom<=0||rect.top>=window.innerHeight||rect.right<=0||rect.left>=window.innerWidth){setActive(false);return;}
  let raf=0,disposed=false;const animations:Animation[]=[];
  const release=()=>{el.removeAttribute("data-running");cancelAnimationFrame(raf);for(const animation of animations)animation.cancel();};
  const finish=()=>{if(disposed)return;disposed=true;release();setActive(false);};
  const visibility=()=>{if(document.visibilityState!=="visible")finish();};
  const observer=typeof IntersectionObserver==="function"?new IntersectionObserver(entries=>{if(entries.some(entry=>!entry.isIntersecting))finish();}):null;observer?.observe(el);
  const motion=()=>{if(reduced.matches)finish();};
  document.addEventListener("visibilitychange",visibility);reduced.addEventListener?.("change",motion);
  if(reels&&typeof el.animate==="function"){
   const nodes=el.querySelectorAll<HTMLElement>("[data-bd-reel]");
   for(let i=0;i<nodes.length;i++){
    const reel=reels[i];if(!reel?.steps)continue;
    animations.push(nodes[i].animate([{transform:"translateY(0)"},{transform:"translateY("+(-100*reel.steps/reel.digits.length)+"%)"}],{duration:reel.duration,easing:run.mode==="slot-machine"?"cubic-bezier(.15,.7,.2,1)":"cubic-bezier(.12,.72,.2,1)",fill:"both"}));
   }
   if(animations.length){el.setAttribute("data-running","true");void Promise.all(animations.map(a=>a.finished)).then(finish,finish);}else finish();
  }else if((run.mode==="count-up"||run.mode==="ease-out")&&frameText.current){
   const node=frameText.current,start=performance.now(),duration=run.mode==="ease-out"?1650:1150;
   el.setAttribute("data-running","true");
   const draw=(now:number)=>{if(disposed)return;const p=Math.min(1,(now-start)/duration);node.textContent=interpolateCounter(run.from,run.to,p,run.mode==="ease-out"?"ease-out":"count-up");if(p<1)raf=requestAnimationFrame(draw);else finish();};
   raf=requestAnimationFrame(draw);
  }else finish();
  return()=>{disposed=true;observer?.disconnect();release();document.removeEventListener("visibilitychange",visibility);reduced.removeEventListener?.("change",motion);};
 },[run,active]); // One finite transition per changed reference, never per poll.
 return <span ref={root} className={css.counterRun}>
  <span className={css.counterTarget}>{run.to}</span>
  {active?(reels?<span className={css.counterOverlay} aria-hidden="true">{reels.map((r,i)=><span key={i} className={css.counterCell}><span data-bd-reel className={css.counterReel}>{r.digits.map((d,j)=><span key={j}>{d}</span>)}</span></span>)}</span>:<span ref={frameText} className={css.counterOverlay} aria-hidden="true">{run.from}</span>):null}
 </span>;
}
export function CounterValue({value,mode}:{value:string;mode:BDCounterMode}){
 const [seen,setSeen]=useState<{value:string;mode:BDCounterMode;run:Transition|null;serial:number}>({value,mode,run:null,serial:0});
 if(seen.value!==value||seen.mode!==mode){
  const serial=seen.serial+1;
  setSeen({value,mode,serial,run:seen.value!==value&&mode!=="none"&&numericReference(seen.value)&&numericReference(value)?{from:seen.value,to:value,mode,serial}:null});
 }
 // Initial loads, equal polls and configuration-only changes remain static.
 return <span className={css.number}>{seen.run?<RunningCounter key={seen.run.serial} run={seen.run}/>:value}</span>;
}
