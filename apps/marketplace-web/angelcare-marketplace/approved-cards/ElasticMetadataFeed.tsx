'use client'
import {useEffect,useRef,useState,type ReactNode,type CSSProperties} from 'react'
import type {CatalogLocale} from '../catalog-discovery/types'
import s from './approved-cards.module.css'
type Callback=()=>void
const sizes=new Map<Element,Callback>(),views=new Map<Element,(visible:boolean)=>void>(),visibility=new Set<Callback>()
let resize:ResizeObserver|undefined,intersection:IntersectionObserver|undefined
const notifyVisibility=()=>visibility.forEach(fn=>fn())
function observeSize(node:Element,fn:Callback){if(!resize)resize=new ResizeObserver(entries=>{const callbacks=new Set(entries.map(e=>sizes.get(e.target)));callbacks.forEach(f=>f?.())});sizes.set(node,fn);resize.observe(node);return()=>{resize?.unobserve(node);sizes.delete(node);if(!sizes.size){resize?.disconnect();resize=undefined}}}
function observeView(node:Element,fn:(visible:boolean)=>void){if(!intersection)intersection=new IntersectionObserver(entries=>entries.forEach(e=>views.get(e.target)?.(e.isIntersecting)));views.set(node,fn);intersection.observe(node);return()=>{intersection?.unobserve(node);views.delete(node);if(!views.size){intersection?.disconnect();intersection=undefined}}}
function observeDocument(fn:Callback){if(!visibility.size)document.addEventListener('visibilitychange',notifyVisibility);visibility.add(fn);return()=>{visibility.delete(fn);if(!visibility.size)document.removeEventListener('visibilitychange',notifyVisibility)}}
/** Overflow-only noninteractive metadata. One observer pool; duplicate is visual only. */
export function ElasticMetadataFeed({children,locale,label}:{children:ReactNode;locale:CatalogLocale;label:string}){
 const viewport=useRef<HTMLDivElement>(null),group=useRef<HTMLSpanElement>(null)
 const [distance,setDistance]=useState(0),[visible,setVisible]=useState(false),[active,setActive]=useState(true),[manual,setManual]=useState(false)
 useEffect(()=>{const v=viewport.current,g=group.current;if(!v||!g)return
  const measure=()=>{const w=g.getBoundingClientRect().width;setDistance(w>v.clientWidth+1?w+8:0)}
  measure();const offV=observeSize(v,measure),offG=observeSize(g,measure),offI=observeView(v,setVisible)
  const update=()=>setActive(!document.hidden);update();const offD=observeDocument(update)
  return()=>{offV();offG();offI();offD()}
 },[])
 return <div ref={viewport} className={s.feed} data-elastic-feed="r2" data-overflow={distance>0} data-running={visible&&active&&!manual} data-manual={manual} tabIndex={distance>0?0:undefined} role={distance>0?'group':undefined} aria-label={distance>0?label:undefined} dir="ltr" onPointerDown={()=>setManual(true)} onFocus={()=>setManual(true)} onBlur={()=>setManual(false)} style={{'--feed-distance':distance+'px','--feed-duration':Math.max(8,distance/24)+'s'} as CSSProperties}>
  <span className={s.feedTrack}><span ref={group} className={s.feedGroup} dir={locale==='ar'?'rtl':'ltr'}>{children}</span>{distance>0?<span className={s.feedCopy} dir={locale==='ar'?'rtl':'ltr'} aria-hidden="true">{children}</span>:null}</span>
 </div>
}
