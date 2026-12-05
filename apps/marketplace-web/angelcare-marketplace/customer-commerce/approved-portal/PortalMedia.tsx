'use client'
import {useContext,useEffect,useState,type ReactNode} from 'react'
import {ImageryContext} from '../../marketplace-imagery/Runtime'
import {emptyConfig,type Config} from '../../marketplace-imagery/model'
/** Reuse existing published homepage editorial slots; catalogue/child images never consume editorial overrides. */
export function PortalMedia({children}:{children:ReactNode}){
 const inherited=useContext(ImageryContext),[config,setConfig]=useState<Config>(emptyConfig),[shared,setShared]=useState<Config>(emptyConfig)
 useEffect(()=>{const controller=new AbortController();fetch('/api/angelcare-marketplace/imagery?page=home',{signal:controller.signal,cache:'no-store'}).then(async r=>{if(!r.ok)throw Error('imagery');return r.json()}).then(v=>{if(controller.signal.aborted)return;setConfig(v.config||emptyConfig());setShared(v.shared||emptyConfig())}).catch(()=>{});return()=>controller.abort()},[])
 return <ImageryContext.Provider value={{...inherited,page:'home',config,shared,editing:false,selected:'',register:()=>{}}}>{children}</ImageryContext.Provider>
}
