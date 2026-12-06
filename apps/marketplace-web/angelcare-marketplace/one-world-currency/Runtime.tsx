'use client'
import {createContext,useContext,useEffect,useState,type ReactNode} from 'react'
import {calculateWholeUnitQuote} from './finance'
export type Market={currency:string|null;pricingCurrency:string|null;effectiveRate:string|null;mode:string;stale:boolean;ready?:boolean}
const initial:Market={currency:null,pricingCurrency:null,effectiveRate:null,mode:'shadow',stale:false,ready:true}
const pending:Market={...initial,ready:false}
const CurrencyContext=createContext<Market>(initial)
export function MarketCurrencyProvider({children,enabled=true,seed}:{children:ReactNode;enabled?:boolean;seed?:Market|null}){
 const [market,setMarket]=useState<Market>(()=>enabled?(seed?.pricingCurrency?{...seed,ready:true}:pending):initial)
 useEffect(()=>{
  if(!enabled){setMarket(initial);return}
  const controller=new AbortController()
  let running=false
  const refresh=async()=>{if(running||document.visibilityState==='hidden')return;running=true;try{const r=await fetch('/api/angelcare-marketplace/public/currency',{cache:'no-store',signal:controller.signal});if(!r.ok)throw Error('FX unavailable');const next=await r.json();if(!controller.signal.aborted&&next&&typeof next==='object'&&next.pricingCurrency)setMarket({...next,ready:true})}catch{/* Preserve the last approved projection; never flash source prices on refresh failure. */}finally{running=false}}
  void refresh()
  const timer=setInterval(()=>void refresh(),60000)
  document.addEventListener('visibilitychange',refresh)
  window.addEventListener('focus',refresh)
  return()=>{controller.abort();clearInterval(timer);document.removeEventListener('visibilitychange',refresh);window.removeEventListener('focus',refresh)}
 },[enabled])
 return <CurrencyContext.Provider value={enabled?market:initial}>{children}</CurrencyContext.Provider>
}
export const useMarketCurrency=()=>useContext(CurrencyContext)
function sourceCode(code:string){const c=code.trim().toUpperCase();return ['DH','DHS','درهم'].includes(c)?'MAD':c}
function converted(amount:number|null,currency:string,m:Market){
 if(amount===null||!Number.isFinite(amount)||amount<0||m.mode!=='live'||!m.currency||!m.pricingCurrency||!m.effectiveRate||sourceCode(currency)!==m.pricingCurrency||m.currency===m.pricingCurrency)return null
 try{const q=calculateWholeUnitQuote({amount:amount.toFixed(12),rate:m.effectiveRate,currency:m.currency});const value=Number(q.amount);return Number.isFinite(value)?{value,currency:q.currency}:null}catch{return null}
}
function note(locale:string,stale:boolean){return stale?(locale==='fr'?' · taux ancien':locale==='ar'?' · سعر صرف قديم':' · stale rate'):''}
export function marketMoney(amount:number|null,currency:string,fallback:string,locale:string,m:Market){
 if(m.ready===false&&amount!==null&&Number.isFinite(amount)&&sourceCode(currency)==='MAD')return '—'
 const q=converted(amount,currency,m);if(!q)return fallback
 try{return new Intl.NumberFormat(locale,{style:'currency',currency:q.currency}).format(q.value)+note(locale,m.stale)}catch{return fallback}
}
export function marketPriceLabel<T extends {price:number|null;currency:string;priceMode:string;locale:string}>(v:T,m:Market,format:(v:T)=>string){
 const fallback=format(v);if(/quote|request|quotation/.test(v.priceMode))return fallback
 if(m.ready===false&&v.price!==null&&Number.isFinite(v.price)&&sourceCode(v.currency)==='MAD')return '—'
 const q=converted(v.price,v.currency,m);if(!q)return fallback
 return format({...v,price:q.value,currency:q.currency})+note(v.locale,m.stale)
}

export function marketOfferLabel(item:{price_amount:number|null;currency_label:string;price_mode:string},locale:string,fallback:string,m:Market){
 if(/quote|request|quotation/.test(item.price_mode))return fallback
 if(m.ready===false&&item.price_amount!==null&&Number.isFinite(item.price_amount)&&sourceCode(item.currency_label)==='MAD')return '—'
 const q=converted(item.price_amount,item.currency_label,m);if(!q)return fallback
 const label=marketMoney(item.price_amount,item.currency_label,fallback,locale,m)
 return label===fallback?fallback:(item.price_mode==='starting_from'?(locale==='fr'?'À partir de ':locale==='ar'?'ابتداءً من ':'From '):'')+label
}
