'use client'
import {readConsent} from '@/components/compliance/consent-policy'
import {parentDomainR18,type WorldR18} from './unified-policy-r18'
const memory=new Map<string,string>()
function cookie(n:string){try{return decodeURIComponent(document.cookie.split('; ').find(v=>v.startsWith(n+'='))?.slice(n.length+1)||'')}catch{return ''}}
function put(n:string,v:string,seconds:number){try{const parent=parentDomainR18(location.hostname);document.cookie=n+'='+encodeURIComponent(v)+'; Path=/; Max-Age='+seconds+'; SameSite=Lax'+(parent?'; Domain='+parent:'')+(location.protocol==='https:'?'; Secure':'')}catch{}}
export function adultAllowedR18(world:WorldR18){if(world==='kidflix')return false;const scope=world==='jobkix'?'jobkix':'angelcare',local=readConsent(scope);return (local?local.analytics:cookie('ac_xray_c18_'+scope)==='1')&&navigator.doNotTrack!=='1'&&!(navigator as Navigator&{globalPrivacyControl?:boolean}).globalPrivacyControl}
export function adultContextR18(world:WorldR18){
 if(!adultAllowedR18(world))return null
 put('ac_xray_c18_'+(world==='jobkix'?'jobkix':'angelcare'),'1',2592000)
 const now=Date.now(),stored=cookie('ac_xray_s18').split('|');let session=stored[0]||memory.get('s')||'',visitor=cookie('ac_xray_v18')||memory.get('v')||''
 if(!session||now-Number(stored[1]||memory.get('at')||0)>1800000)session='s-'+crypto.randomUUID()
 if(!visitor){try{if(!localStorage.getItem('ac_xray_legacy_migrated')){visitor=localStorage.getItem('ac_marketplace_xray_visitor')||'';localStorage.setItem('ac_xray_legacy_migrated','1')}}catch{};if(!visitor)visitor='v-'+crypto.randomUUID()}
 if(!/^[a-z0-9-]{1,100}$/i.test(session))session='s-'+crypto.randomUUID()
 if(!/^[a-z0-9-]{1,100}$/i.test(visitor))visitor='v-'+crypto.randomUUID()
 memory.set('s',session);memory.set('v',visitor);memory.set('at',String(now));put('ac_xray_s18',session+'|'+now,1800);put('ac_xray_v18',visitor,2592000)
 return {session,visitor}
}
export function clearAdultContextR18(){memory.clear();for(const n of ['ac_xray_s18','ac_xray_v18','ac_xray_touch18','ac_xray_c18_angelcare','ac_xray_c18_jobkix'])put(n,'',0);try{for(const key of ['ac_marketplace_xray_visitor','ac_marketplace_xray_first_touch','ac_marketplace_xray_last_touch'])localStorage.removeItem(key);for(const key of ['ac_marketplace_xray_session','ac_marketplace_xray_landing','ac_marketplace_xray_started_at','ac_marketplace_xray_started'])sessionStorage.removeItem(key)}catch{}}
export function campaignContextR18(world:WorldR18,current:{source:string;medium:string;campaign:string;qr:string}){
 if(!adultAllowedR18(world))return current
 let prior:typeof current|null=null;try{prior=JSON.parse(cookie('ac_xray_touch18')||'null')}catch{}
 const explicit=Boolean(current.campaign||current.qr||current.source!=='Direct'),value=explicit?current:prior||current
 if(explicit||!prior)put('ac_xray_touch18',JSON.stringify(value),1800)
 return value
}
