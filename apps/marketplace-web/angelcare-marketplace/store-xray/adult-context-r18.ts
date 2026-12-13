'use client'
import {consentAnalyticsAllowed} from '@/components/compliance/consent-policy'
import {parentDomainR18,type WorldR18} from './unified-policy-r18'
const memory=new Map<string,string>()
function cookie(n:string){try{return decodeURIComponent(document.cookie.split('; ').find(v=>v.startsWith(n+'='))?.slice(n.length+1)||'')}catch{return ''}}
function put(n:string,v:string,seconds:number){const parent=parentDomainR18(location.hostname);document.cookie=n+'='+encodeURIComponent(v)+'; Path=/; Max-Age='+seconds+'; SameSite=Lax'+(parent?'; Domain='+parent:'')+(location.protocol==='https:'?'; Secure':'')}
export function adultAllowedR18(world:WorldR18){return world!=='kidflix'&&consentAnalyticsAllowed(world==='jobkix'?'jobkix':'angelcare')&&navigator.doNotTrack!=='1'&&!(navigator as Navigator&{globalPrivacyControl?:boolean}).globalPrivacyControl}
export function adultContextR18(world:WorldR18){
 if(!adultAllowedR18(world))return null
 const now=Date.now(),stored=cookie('ac_xray_s18').split('|');let session=stored[0]||memory.get('s')||'',visitor=cookie('ac_xray_v18')||memory.get('v')||''
 if(!session||now-Number(stored[1]||memory.get('at')||0)>1800000)session='s-'+crypto.randomUUID()
 if(!visitor){try{visitor=localStorage.getItem('ac_marketplace_xray_visitor')||''}catch{};if(!visitor)visitor='v-'+crypto.randomUUID()}
 if(!/^[a-z0-9-]{1,100}$/i.test(session))session='s-'+crypto.randomUUID()
 if(!/^[a-z0-9-]{1,100}$/i.test(visitor))visitor='v-'+crypto.randomUUID()
 memory.set('s',session);memory.set('v',visitor);memory.set('at',String(now));put('ac_xray_s18',session+'|'+now,1800);put('ac_xray_v18',visitor,2592000)
 return {session,visitor}
}
export function clearAdultContextR18(){memory.clear();for(const n of ['ac_xray_s18','ac_xray_v18','ac_xray_touch18'])put(n,'',0)}
export function campaignContextR18(world:WorldR18,current:{source:string;medium:string;campaign:string;qr:string}){
 if(!adultAllowedR18(world))return current
 let prior:typeof current|null=null;try{prior=JSON.parse(cookie('ac_xray_touch18')||'null')}catch{}
 const explicit=Boolean(current.campaign||current.qr||current.source!=='Direct'),value=explicit?current:prior||current
 if(explicit||!prior)put('ac_xray_touch18',JSON.stringify(value),1800)
 return value
}
