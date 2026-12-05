'use client'
import {useEffect,useId,useRef,useState} from 'react'
import {careOrbitLocation} from '@/angelcare-marketplace/navigation-care-orbit/client-controller'
import {readSelection,saveSelection,selectionHref} from '../atomic-offer-experience/selection'
import {B2BDetailBody} from './approved-detail/B2BDetailBody'
import {ui} from '../atomic-dossier/CommerceDesign'
import type {DiscoverySelection} from '../offer-discovery/model'
import type {B2BView} from './model'
export function B2BCommerceExperience({view,previewOnly=false,previewDiscovery}:{view:B2BView;previewOnly?:boolean;previewDiscovery?:DiscoverySelection}){
 const l=view.locale,prefix='business-'+useId().replaceAll(':',''),project=useRef<HTMLElement>(null),name=useRef<HTMLInputElement>(null),[brief,setBrief]=useState<Record<string,unknown>>({}),[notice,setNotice]=useState('')
 useEffect(()=>{setBrief(previewOnly?{}:readSelection(view.slug,l,new Set(['organizationName','projectBrief','b2bScope'])));setNotice('')},[view.id,l,previewOnly])
 function change(key:string,value:unknown){const next={...brief,[key]:value};setBrief(next);setNotice('');if(!previewOnly)saveSelection(view.slug,l,next)}
 function go(){if(!view.enabled){setNotice(ui[l].availability);return}if(previewOnly){setNotice(ui[l].preview);return}saveSelection(view.slug,l,brief);careOrbitLocation.assign(selectionHref(view.href,brief))}
 function focus(){if(view.hidden.includes('decision')){go();return}project.current?.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});name.current?.focus({preventScroll:true})}
 return <B2BDetailBody view={view} prefix={prefix} brief={brief} change={change} go={go} focus={focus} project={project} name={name} notice={notice} previewOnly={previewOnly} previewDiscovery={previewDiscovery}/>
}
