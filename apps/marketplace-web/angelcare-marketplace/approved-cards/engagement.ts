'use client'
import {useCallback,useEffect,useSyncExternalStore} from 'react'
import {tr,type CardItem} from './model'
import type {CatalogLocale} from '../catalog-discovery/types'
type Snapshot={saved:string[];compared:string[];pending:string[];error:string}
type Store={snapshot:Snapshot;listeners:Set<()=>void>;loading:Promise<void>|null;loadedAt:number;revision:number;locks:Set<string>}
const empty:Snapshot={saved:[],compared:[],pending:[],error:''},stores=new Map<string,Store>()
function storeFor(locale:CatalogLocale){let store=stores.get(locale);if(!store){store={snapshot:empty,listeners:new Set(),loading:null,loadedAt:0,revision:0,locks:new Set()};stores.set(locale,store)}return store}
function publish(store:Store,patch:Partial<Snapshot>){store.snapshot={...store.snapshot,...patch};store.listeners.forEach(listener=>listener())}
async function load(store:Store){
 if(store.loading)return store.loading
 if(Date.now()-store.loadedAt<30000)return
 const revision=store.revision
 store.loading=(async()=>{try{const response=await fetch('/api/angelcare-marketplace/homepage/engagement',{cache:'no-store',credentials:'same-origin'});if(!response.ok)return;const payload=await response.json();if(!Array.isArray(payload?.data)||store.revision!==revision)return;const list=(type:string)=>[...new Set<string>(payload.data.flatMap((row:Record<string,unknown>)=>row.selection_type===type&&typeof row.catalog_item_id==='string'?[row.catalog_item_id]:[]))];publish(store,{saved:list('saved').slice(0,120),compared:list('compare').slice(0,4)});store.loadedAt=Date.now()}catch{/* A failed read must not manufacture a selected state. */}finally{store.loading=null}})()
 return store.loading
}
export function useCardEngagement(item:CardItem,locale:CatalogLocale,enabled:boolean){
 const store=storeFor(locale),subscribe=useCallback((listener:()=>void)=>{if(!enabled)return()=>{};store.listeners.add(listener);return()=>{store.listeners.delete(listener)}},[store,enabled])
 const state=useSyncExternalStore(subscribe,()=>enabled?store.snapshot:empty,()=>empty)
 useEffect(()=>{if(enabled)void load(store)},[enabled,store])
 async function select(type:'saved'|'compare'){
  await load(store)
  const field=type==='saved'?'saved':'compared',selected=store.snapshot[field],active=!selected.includes(item.id),key=`${type}:${item.id}`
  if(store.locks.has(key)||(type==='compare'&&[...store.locks].some(k=>k.startsWith('compare:'))))return
  if(type==='compare'&&active&&selected.length>=4){publish(store,{error:tr(['Vous pouvez comparer jusqu’à 4 offres.','You can compare up to 4 offers.','يمكن مقارنة أربعة عروض كحد أقصى.'],locale)});return}
  store.revision++;store.locks.add(key);publish(store,{pending:[...store.locks],error:''})
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000)
  try{const response=await fetch('/api/angelcare-marketplace/homepage/engagement',{method:'POST',credentials:'same-origin',signal:controller.signal,headers:{'content-type':'application/json'},body:JSON.stringify({event_name:'storefront.selection_changed',catalog_item_id:item.id,selection_type:type,active,locale,category_key:item.category_key||null,route:window.location.pathname})});if(!response.ok)throw Error('selection');publish(store,{[field]:active?[...new Set([...store.snapshot[field],item.id])]:store.snapshot[field].filter(id=>id!==item.id)});store.loadedAt=Date.now()}catch{publish(store,{error:tr(['Votre choix n’a pas été enregistré. Réessayez.','Your selection was not saved. Please retry.','لم يتم حفظ اختيارك. حاول مجدداً.'],locale)})}finally{clearTimeout(timer);store.locks.delete(key);publish(store,{pending:[...store.locks]})}
 }
 return{saved:state.saved.includes(item.id),compared:state.compared.includes(item.id),saveBusy:state.pending.includes('saved:'+item.id),compareBusy:state.pending.some(k=>k.startsWith('compare:')),error:state.error,save:()=>void select('saved'),compare:()=>void select('compare')}
}
