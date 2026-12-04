"use client";
import { useEffect, useRef, useState, type ReactNode, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { tr, type Locale } from "../catalogue";
import s from "./discovery-rail.module.css";

type Kind = "categories" | "focus" | "needs" | "experiences";
const IDLE_MS = 3000;
const SPEED_PX_PER_SECOND = 18;
const END_DWELL_MS = 1000;
type Drag = { id: number; x: number; left: number; moved: boolean };

/** A single real DOM copy of each native card. No clone, replacement artwork, or taxonomy ownership. */
export function DiscoveryRail({children,kind,className="",locale,label}:{
 children:ReactNode;kind:Kind;className?:string;locale:Locale;label:string;
}){
 const outer=useRef<HTMLDivElement>(null),track=useRef<HTMLDivElement>(null);
 const hover=useRef(false),drag=useRef<Drag|null>(null),held=useRef(false);
 const until=useRef(0),lastAuto=useRef<number|null>(null),suppress=useRef(0);
 const [paused,setPaused]=useState(false),[overflow,setOverflow]=useState(false);
 const [pages,setPages]=useState(1),[active,setActive]=useState(0);
 const pause=()=>{until.current=performance.now()+IDLE_MS;lastAuto.current=null};
 const update=()=>{
  const el=track.current;if(!el)return;
  // Determine fit against the entire rail, not the width left after adding arrows.
  const root=outer.current;if(!root)return;
  const css=getComputedStyle(el),tiles=Array.from(el.children) as HTMLElement[];
  const needed=tiles.reduce((sum,t)=>sum+t.getBoundingClientRect().width,0)
   +Math.max(0,tiles.length-1)*(parseFloat(css.columnGap)||0)
   +(parseFloat(css.paddingLeft)||0)+(parseFloat(css.paddingRight)||0);
  const over=needed>root.clientWidth+1;
  const max=Math.max(0,el.scrollWidth-el.clientWidth),n=over?Math.max(2,Math.ceil(max/Math.max(1,el.clientWidth*.85))+1):1;
  if(!over&&el.scrollLeft!==0)el.scrollLeft=0;
  setOverflow(over);setPages(n);setActive(over&&max>0?Math.min(n-1,Math.max(0,Math.round(el.scrollLeft/max*(n-1)))):0);
 };
 const reduced=()=>matchMedia("(prefers-reduced-motion: reduce)").matches||document.documentElement.dataset.kidflixMotion==="no";
 const editing=()=>!!outer.current?.closest('[data-imagery-editing="true"]');
 useEffect(()=>{
  const el=track.current,root=outer.current;if(!el||!root)return;
  let frame=0,visible=false,last=0,endAt=0,position=el.scrollLeft;
  until.current=performance.now()+IDLE_MS;
  const resize=new ResizeObserver(update);
  const measureChildren=()=>{resize.disconnect();resize.observe(el);resize.observe(root);for(const child of Array.from(el.children))resize.observe(child);update()};
  const changes=new MutationObserver(measureChildren);changes.observe(el,{childList:true});
  measureChildren();
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting},{threshold:.05});observer.observe(root);
  const tick=(now:number)=>{
   const dt=last?Math.min(50,now-last):0;last=now;
   const max=el.scrollWidth-el.clientWidth;
   const keyboardFocus=!!root.querySelector(":focus-visible");
   const stopped=paused||!visible||document.hidden||reduced()||editing()||hover.current||held.current||keyboardFocus||now<until.current||max<=2;
   if(stopped){position=el.scrollLeft;endAt=0;lastAuto.current=null}
   else{
    if(Math.abs(el.scrollLeft-position)>2)position=el.scrollLeft;
    if(position>=max-.5){
     if(!endAt)endAt=now;
     if(now-endAt>=END_DWELL_MS){position=0;endAt=0}
    }else{position=Math.min(max,position+dt*SPEED_PX_PER_SECOND/1000)}
    lastAuto.current=position;el.scrollLeft=position;
   }
   frame=requestAnimationFrame(tick);
  };
  const release=()=>{if(held.current||drag.current){held.current=false;drag.current=null;pause()}};
  const fg=()=>{last=0;pause()};
  window.addEventListener("pointerup",release);window.addEventListener("pointercancel",release);
  document.addEventListener("visibilitychange",fg);
  frame=requestAnimationFrame(tick);
  return()=>{cancelAnimationFrame(frame);observer.disconnect();resize.disconnect();changes.disconnect();window.removeEventListener("pointerup",release);window.removeEventListener("pointercancel",release);document.removeEventListener("visibilitychange",fg)};
 },[paused]);
 const down=(e:PointerEvent<HTMLDivElement>)=>{
  pause();if(editing())return;held.current=true;
  if(e.pointerType==="mouse"&&e.button===0&&track.current)drag.current={id:e.pointerId,x:e.clientX,left:track.current.scrollLeft,moved:false};
 };
 const move=(e:PointerEvent<HTMLDivElement>)=>{
  const a=drag.current,el=track.current;if(!a||a.id!==e.pointerId||!el||editing())return;
  if(!a.moved&&Math.abs(e.clientX-a.x)<6)return;
  if(!a.moved){a.moved=true;el.setPointerCapture(e.pointerId)}
  e.preventDefault();pause();el.scrollLeft=a.left+a.x-e.clientX;suppress.current=performance.now()+350;
 };
 const up=(e:PointerEvent<HTMLDivElement>)=>{
  const a=drag.current;if(a?.moved)suppress.current=performance.now()+350;
  drag.current=null;held.current=false;pause();
  if(track.current?.hasPointerCapture(e.pointerId))track.current.releasePointerCapture(e.pointerId);
 };
 const go=(index:number)=>{
  const el=track.current;if(!el)return;pause();
  el.scrollTo({left:Math.max(0,el.scrollWidth-el.clientWidth)*index/Math.max(1,pages-1),behavior:reduced()||editing()?"auto":"smooth"});
 };
 const step=(direction:number)=>go((active+direction+pages)%pages);
 const previous=tr(["Previous cards","Cartes précédentes","البطاقات السابقة"],locale),next=tr(["Next cards","Cartes suivantes","البطاقات التالية"],locale);
 return <div ref={outer} className={s.rail} data-kf-discovery-rail={kind} data-overflow={overflow?"true":"false"} data-locale={locale} role="region" aria-label={label}
  onMouseEnter={()=>{hover.current=true;pause()}} onMouseLeave={()=>{hover.current=false;pause()}}
  onFocusCapture={pause} onBlurCapture={pause} onKeyDown={pause}>
  <div className={s.row}>
   <button type="button" className={s.arrow} hidden={!overflow} onClick={()=>step(-1)} aria-label={previous}><ChevronLeft size={19}/></button>
   <div ref={track} className={`${className} ${s.track}`} data-kf-discovery-track dir="ltr" tabIndex={overflow?0:undefined} aria-label={label}
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={()=>{drag.current=null;held.current=false;pause()}}
    onWheel={pause} onTouchEnd={pause} onDragStart={e=>{if(!editing())e.preventDefault()}}
    onScroll={()=>{const el=track.current;if(el&&(lastAuto.current===null||Math.abs(lastAuto.current-el.scrollLeft)>2))pause();update()}}
    onClickCapture={e=>{if(e.detail>0&&performance.now()<suppress.current){e.preventDefault();e.stopPropagation()}}}>
    {children}
   </div>
   <button type="button" className={s.arrow} hidden={!overflow} onClick={()=>step(1)} aria-label={next}><ChevronRight size={19}/></button>
  </div>
  {overflow&&<div className={s.pagination} aria-label={tr(["Card navigation","Navigation des cartes","التنقل بين البطاقات"],locale)}>
   {Array.from({length:pages},(_,i)=><button type="button" key={i} className={s.dot} aria-current={i===active?"true":undefined} aria-label={tr(["Page","Page","صفحة"],locale)+" "+(i+1)} onClick={()=>go(i)}/>)}
   <button type="button" className={s.motion} aria-pressed={paused} aria-label={paused?tr(["Resume automatic scrolling","Reprendre le défilement","استئناف التمرير"],locale):tr(["Pause automatic scrolling","Mettre le défilement en pause","إيقاف التمرير"],locale)} onClick={()=>{pause();setPaused(v=>!v)}}>{paused?<Play size={13}/>:<Pause size={13}/>}</button>
  </div>}
 </div>;
}
