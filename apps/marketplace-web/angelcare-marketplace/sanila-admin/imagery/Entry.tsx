'use client'
import {useEffect,useState,type ContextType} from 'react'
import {UI} from '../../digital-customer-experience/components/ui'
import {ImageryStudio} from './Studio'
import {query} from './client'
export function SanilaImageryEntry(){const [actor,setActor]=useState<any>(null),[error,setError]=useState('');useEffect(()=>{query<any>({op:'bootstrap'}).then(setActor).catch(e=>setError(e.message))},[]);if(error)return <p role="alert">{error}</p>;if(!actor)return <p>Chargement du studio SANILA…</p>;return <UI.Provider value={{locale:'fr',boot:{actor},open:(id:string)=>{window.open('/angelcare-marketplace/admin/digital-customer-experience?record='+encodeURIComponent(id),'_blank','noopener,noreferrer')},refresh:async()=>{},notify:()=>{},create:()=>{},preview:()=>{}} as ContextType<typeof UI>}><ImageryStudio/></UI.Provider>}
