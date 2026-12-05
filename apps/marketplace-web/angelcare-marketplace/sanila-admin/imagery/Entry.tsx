'use client'
import {useCallback,useEffect,useState,type ContextType} from 'react'
import {UI} from '../../digital-customer-experience/components/ui'
import {BASE,type Bootstrap} from '../../digital-customer-experience/types'
import {ImageryStudio} from './Studio'
import {query} from './client'

export function SanilaImageryEntry(){
 const [boot,setBoot]=useState<Bootstrap|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState('')
 const refresh=useCallback(async()=>{const next=await query<Bootstrap>({op:'bootstrap'});setBoot(next);setError('')},[])
 useEffect(()=>{void refresh().catch(e=>setError(e instanceof Error?e.message:'SANILA imagery unavailable'))},[refresh])
 if(error)return <p role="alert">{error}</p>
 if(!boot)return <p>Chargement du studio SANILA…</p>
 const ui:ContextType<typeof UI>={
  locale:'fr',boot,refresh,
  notify:(message)=>setNotice(message),
  open:(id,tab,language)=>{const url=new URL(BASE,window.location.origin);url.searchParams.set('record',id);if(tab)url.searchParams.set('tab',tab);if(language)url.searchParams.set('edition',language);window.open(url.toString(),'_blank','noopener,noreferrer')},
  create:()=>{},preview:()=>{},
 }
 return <UI.Provider value={ui}>{notice?<p role="status">{notice}</p>:null}<ImageryStudio/></UI.Provider>
}
