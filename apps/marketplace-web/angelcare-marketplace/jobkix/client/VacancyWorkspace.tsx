'use client';
import {useEffect,useRef,useState,type KeyboardEvent,type ReactNode} from 'react';
import Link from 'next/link';
import {useJobkixRouter as useRouter} from './useJobkixRouter';
import {ArrowRight,ArrowUpRight,ShieldCheck,FileCheck2} from 'lucide-react';
import type {Locale} from '../contracts';
import {v7} from '../vacancy-pm7-copy';
import {opportunityText as o} from '../opportunity-copy';
import s from '../vacancy-pm7.module.css';
export type VacancyPanelId='overview'|'role'|'fit'|'terms'|'international'|'employer'|'apply';
export interface VacancyPane{id:VacancyPanelId;label:string;content:ReactNode}
export function VacancyWorkspace({locale,panels,applyHref,external=false,originalLink=false,employerHref,employerName,actions,active,alreadyApplied,applyOpen,requirements,identity,preview=false}:{locale:Locale;panels:VacancyPane[];applyHref:string;external?:boolean;originalLink?:boolean;employerHref:string|null;employerName:string;actions:ReactNode;active:boolean;alreadyApplied:boolean;applyOpen:boolean;requirements?:ReactNode;identity?:ReactNode;preview?:boolean}){
 const router=useRouter(),copy=v7(locale),[selected,setSelected]=useState<VacancyPanelId>('overview');
 const tabRefs=useRef<Array<HTMLButtonElement|null>>([]),lastUrl=useRef('');
 useEffect(()=>{if(applyOpen)setSelected('apply');},[applyOpen]);
 const getHash=():VacancyPanelId=>{
  const h=window.location.hash.slice(1);
  if(h==='application')return 'apply';
  const matched=panels.find(p=>p.id===h)?.id;
  if(matched)return matched;
  return applyOpen||new URLSearchParams(window.location.search).get('apply')==='1'?'apply':'overview';
 };
 useEffect(()=>{
  const sync=()=>{const id=getHash();setSelected(id)};
  sync();window.addEventListener('hashchange',sync);
  return()=>window.removeEventListener('hashchange',sync);
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 function select(id:VacancyPanelId,focus=false){
  setSelected(id);
  if(typeof window!=='undefined'){
   const dest=window.location.pathname+window.location.search+'#'+id;
   if(lastUrl.current!==dest){window.history.replaceState(window.history.state,'',dest);lastUrl.current=dest;}
  }
  if(focus){const idx=panels.findIndex(p=>p.id===id);tabRefs.current[idx]?.focus();}
 }
 function keys(event:KeyboardEvent<HTMLButtonElement>,index:number){
  let next:number|null=null;
  const rtl=locale==='ar';
  if(event.key==='ArrowRight')next=(index+(rtl?-1:1)+panels.length)%panels.length;
  else if(event.key==='ArrowLeft')next=(index+(rtl?1:-1)+panels.length)%panels.length;
  else if(event.key==='Home')next=0;
  else if(event.key==='End')next=panels.length-1;
  if(next!==null){event.preventDefault();select(panels[next].id,true);}
 }
 const startApply=()=>{
  if(!active)return;
  if(external){window.location.assign(applyHref);return;}
  if(alreadyApplied){select('apply');return;}
  // Server initializes application documents and restores drafts with ?apply=1.
  if(!new URLSearchParams(window.location.search).has('apply')){
   router.push(applyHref+'#apply');
  }else select('apply');
 };
 return <div className={s.workspace}>
  <div className={s.mainRail}>
   <nav className={s.tabs} role="tablist" aria-label={copy.explore}>
    {panels.map((panel,index)=><button key={panel.id} ref={node=>{tabRefs.current[index]=node}} id={`jobkix-v7-tab-${panel.id}`} role="tab" aria-controls={`jobkix-v7-panel-${panel.id}`} aria-selected={selected===panel.id} tabIndex={selected===panel.id?0:-1} onClick={()=>select(panel.id)} onKeyDown={event=>keys(event,index)} className={selected===panel.id?s.active:''}><span>{panel.label}</span></button>)}
   </nav>
   {panels.map(panel=><section key={panel.id} id={`jobkix-v7-panel-${panel.id}`} role="tabpanel" aria-labelledby={`jobkix-v7-tab-${panel.id}`} tabIndex={0} className={s.panelViewport} hidden={selected!==panel.id} aria-hidden={selected!==panel.id}>{panel.content}</section>)}
  </div>
  <aside className={s.sidebar} aria-label={copy.action}>
   <div className={s.sideCard}>
    <h3>{o(locale,'next')}</h3>
    {active?<button type="button" onClick={startApply} className={s.primary}>{external?o(locale,originalLink?'originalVacancy':'externalApply'):alreadyApplied?o(locale,'viewApplication'):o(locale,'nativeApply')}{external?<ArrowUpRight size={16} aria-hidden="true"/>:<ArrowRight size={16} aria-hidden="true"/>}</button>:<div className={s.ended}>{preview?o(locale,'preview'):copy.closed}</div>}
    <div className={s.actionArea} aria-label={copy.saveShare}>{actions}</div>
    {requirements?<div className={s.requirements}>{requirements}</div>:null}
    {!external?<div className={s.consentHint}><FileCheck2 size={14} aria-hidden="true"/>{copy.applicationText}</div>:null}
    {identity?<div className={s.reviewScope}>{identity}</div>:null}
    <div className={s.contextLinks}>{employerHref?<Link className={s.sideLink} href={employerHref}>{employerName}<ArrowUpRight size={15} aria-hidden="true"/></Link>:null}<button onClick={()=>select('fit')} type="button" className={s.sideLink}><FileCheck2 size={15} aria-hidden="true"/>{o(locale,'fit')}<ArrowRight size={15} aria-hidden="true"/></button><small>{o(locale,'noScore')}</small></div>
   </div>
   {active?<div className={s.mobileApply}><button type="button" onClick={startApply} className={s.primary}>{external?o(locale,originalLink?'originalVacancy':'externalApply'):alreadyApplied?o(locale,'viewApplication'):o(locale,'nativeApply')}{external?<ArrowUpRight size={16}/>:<ArrowRight size={16}/>}</button></div>:null}
  </aside>
 </div>;
}
