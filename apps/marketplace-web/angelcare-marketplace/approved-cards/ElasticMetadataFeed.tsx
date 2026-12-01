'use client'
import {useEffect,useRef,useState,type ReactNode,type CSSProperties} from 'react'
import type {CatalogLocale} from '../catalog-discovery/types'
import s from './approved-cards.module.css'
/** Overflow-only motion for noninteractive metadata. Duplicate content is visual only. */
export function ElasticMetadataFeed({children,locale,label}:{children:ReactNode;locale:CatalogLocale;label:string}){
 const viewport=useRef<HTMLDivElement>(null),group=useRef<HTMLSpanElement>(null)
 const [distance,setDistance]=useState(0),[visible,setVisible]=useState(false),[active,setActive]=useState(true),[manual,setManual]=useState(false)
 useEffect(()=>{const v=viewport.current,g=group.current;if(!v||!g)return
  const measure=()=>{const w=g.getBoundingClientRect().width;setDistance(w>v.clientWidth+1?w+8:0)}
  measure();const resize=new ResizeObserver(measure);resize.observe(v);resize.observe(g)
  const intersection=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting));intersection.observe(v)
  const visibility=()=>setActive(!document.hidden);visibility();document.addEventListener('visibilitychange',visibility)
  return()=>{resize.disconnect();intersection.disconnect();document.removeEventListener('visibilitychange',visibility)}
 },[])
 return <div ref={viewport} className={s.feed} data-elastic-feed="r2" data-overflow={distance>0} data-running={visible&&active&&!manual} data-manual={manual} tabIndex={distance>0?0:undefined} role={distance>0?'group':undefined} aria-label={distance>0?label:undefined} dir="ltr" onPointerDown={()=>setManual(true)} onFocus={()=>setManual(true)} style={{'--feed-distance':distance+'px','--feed-duration':Math.max(8,distance/24)+'s'} as CSSProperties}>
  <span className={s.feedTrack}><span ref={group} className={s.feedGroup} dir={locale==='ar'?'rtl':'ltr'}>{children}</span>{distance>0?<span className={s.feedCopy} dir={locale==='ar'?'rtl':'ltr'} aria-hidden="true">{children}</span>:null}</span>
 </div>
}
