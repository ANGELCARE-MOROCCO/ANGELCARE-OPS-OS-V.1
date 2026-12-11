"use client";
import {useEffect,useRef,useState,type PointerEvent} from "react";
import {asset,type Row} from "./model";
import {Source,Button,type PlayerProps} from "./shared";
import {local,t} from "./copy";
import {useNativeView} from "./workspace/view-controls";
import {displayFormat} from "./published-media";
import {VisualCollectionActions} from "./VisualCollectionActions";
import s from "./visual-artwork.module.css";
export function VisualArtwork({p,cards,index,select}:{p:PlayerProps;cards:Row[];index:number;select:(index:number)=>void}){
 const {m,d,locale}=p,card=cards[index],a=asset(m,card?.assetId);
 const [zoom,setZoom]=useState(1);
 const pointers=useRef(new Map<number,{x:number;y:number}>()),gesture=useRef<{x:number;y:number;id:number}|null>(null),pinch=useRef<{distance:number;zoom:number}|null>(null);
 const canvas=useRef<HTMLDivElement>(null);
 useEffect(()=>{setZoom(1);pointers.current.clear();gesture.current=null;pinch.current=null;canvas.current?.scrollTo(0,0);},[index]);
 const isImage=!!a?.mime.startsWith("image/"),canZoom=isImage&&d.allowZoom!==false,clamp=(v:number)=>Math.min(3,Math.max(1,v));
 useNativeView({enabled:!!card&&isImage,identity:String(card?.id),format:displayFormat(a?.mime),zoom:canZoom?zoom:undefined,min:1,max:3,step:delta=>setZoom(v=>clamp(v+delta)),fit:canZoom?()=>{setZoom(1);canvas.current?.scrollTo(0,0)}:undefined});
 if(!card||!a)return null;
 const step=(n:number)=>{if(n>=0&&n<cards.length)select(n);};
 const down=(e:PointerEvent<HTMLDivElement>)=>{
  if(!isImage||e.button!==0)return;
  pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.current.size===1)gesture.current={id:e.pointerId,x:e.clientX,y:e.clientY};
  if(pointers.current.size===2&&canZoom){
   const [a,b]=[...pointers.current.values()];pinch.current={distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),zoom};gesture.current=null;
   for(const id of pointers.current.keys())try{e.currentTarget.setPointerCapture(id);}catch{}
  }
 };
 const move=(e:PointerEvent<HTMLDivElement>)=>{
  if(!pointers.current.has(e.pointerId))return;
  pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch.current&&pointers.current.size===2){
   const [a,b]=[...pointers.current.values()];setZoom(clamp(pinch.current.zoom*Math.hypot(a.x-b.x,a.y-b.y)/pinch.current.distance));
  }else if(gesture.current&&zoom===1&&Math.abs(e.clientX-gesture.current.x)>8&&Math.abs(e.clientX-gesture.current.x)>Math.abs(e.clientY-gesture.current.y)){
   try{e.currentTarget.setPointerCapture(e.pointerId);}catch{}
  }
 };
 const end=(e:PointerEvent<HTMLDivElement>,cancel=false)=>{
  const g=gesture.current,wasPinch=!!pinch.current;
  pointers.current.delete(e.pointerId);
  if(pointers.current.size===0){gesture.current=null;pinch.current=null;}
  if(!cancel&&!wasPinch&&g?.id===e.pointerId&&zoom===1){
   const dx=e.clientX-g.x,dy=e.clientY-g.y;
   if(Math.abs(dx)>35&&Math.abs(dx)>Math.abs(dy)*1.25)step(index+(dx<0?1:-1)*(locale==="ar"?-1:1));
  }
 };
 const content=<div className={s.canvas} data-kf-visual-canvas data-zoomed={zoom>1} ref={canvas}
   onPointerDown={down} onPointerMove={move} onPointerUp={e=>end(e)} onPointerCancel={e=>end(e,true)} onLostPointerCapture={e=>end(e,true)}>
   <div className={s.artwork} style={{width:isImage&&zoom>1?zoom*100+"%":undefined}}>
    <Source key={String(card.assetId)} m={m} id={card.assetId} locale={locale} alt={local(card,"alt",locale)||local(card,"title",locale)} className={s.image} primaryView={!isImage} allowZoom={d.allowZoom!==false}/>
   </div>
  </div>;
 const controls=<div className={s.controls} data-kidflix-view-tools>
   <Button icon="ChevronLeft" disabled={index===0} aria-label={t("previous",locale)} onClick={()=>step(index-1)}>{t("previous",locale)}</Button>
   <output aria-live="polite">{index+1} / {cards.length}</output>
   <Button icon="ChevronRight" disabled={index===cards.length-1} aria-label={t("next",locale)} onClick={()=>step(index+1)}>{t("next",locale)}</Button>
  </div>;
 return <section className={s.viewer} data-kidflix-visual-artwork="r5" aria-label={local(card,"title",locale)||m.title}
   onKeyDown={e=>{if(e.target!==e.currentTarget)return;if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();step(index+(e.key==="ArrowRight"?1:-1)*(locale==="ar"?-1:1));}}} tabIndex={0}>
   {content}{controls}
   <VisualCollectionActions p={p} activeId={card.assetId}/>
  </section>;
}
