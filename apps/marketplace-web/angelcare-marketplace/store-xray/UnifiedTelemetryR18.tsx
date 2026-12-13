'use client'
import {useEffect,useRef} from 'react'
import {usePathname,useSearchParams} from 'next/navigation'
import {subscribeConsent} from '@/components/compliance/consent-policy'
import {adultContextR18,adultAllowedR18,clearAdultContextR18,campaignContextR18} from './adult-context-r18'
import {publicRouteR18,dimensionR18,parentDomainR18,kidflixCategoriesR18} from './unified-policy-r18'
const endpoint='/api/angelcare-marketplace/analytics/xray/collect'
type Queued={event:Record<string,unknown>;at:number}
let pending:Queued[]=[],sending=false,retries=0,timer:ReturnType<typeof setTimeout>|undefined
const optedOut=()=>navigator.doNotTrack==='1'||Boolean((navigator as Navigator&{globalPrivacyControl?:boolean}).globalPrivacyControl)
function schedule(delay=1500){if(!timer)timer=setTimeout(()=>{timer=undefined;void flush()},delay)}
async function flush(){
 if(sending||!pending.length)return
 if(optedOut()){pending=[];return}
 const expired=pending.filter(x=>Date.now()-x.at>600000);if(expired.length)console.warn('[X-Ray R18] Expired delivery',expired.length)
 pending=pending.filter(x=>Date.now()-x.at<=600000);if(!pending.length)return
 sending=true;const batch=pending.slice(0,25);let delay=1500
 try{const r=await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mode:'unified-r18',events:batch.map(x=>x.event)}),credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',keepalive:true});if(r.ok){pending=pending.filter(x=>!batch.includes(x));retries=0}else if(r.status<500&&r.status!==429){pending=pending.filter(x=>!batch.includes(x));console.warn('[X-Ray R18] Batch rejected',r.status)}else{retries++;delay=r.status===429?Math.min(60000,Math.max(1000,Number(r.headers.get('retry-after')||2)*1000)):Math.min(30000,1500*2**retries)}}catch{retries++;delay=Math.min(30000,1500*2**retries)}finally{sending=false;if(retries>=5){console.warn('[X-Ray R18] Delivery exhausted',pending.length);pending=[];retries=0}else if(pending.length)schedule(delay)}
}
export function UnifiedTelemetryR18(){
 const pathname=usePathname(),params=useSearchParams(),lastPage=useRef('')
 useEffect(()=>{
  const route=publicRouteR18(pathname||'');if(!route||optedOut())return
  let lastActivity=Date.now(),maxScroll=0,ref=''
  try{const h=new URL(document.referrer).hostname;if(!parentDomainR18(h)||parentDomainR18(h)!==parentDomainR18(location.hostname))ref=h}catch{}
  const current={source:dimensionR18(params.get('utm_source')||ref)||'Direct',medium:dimensionR18(params.get('utm_medium')),campaign:dimensionR18(params.get('utm_campaign')),qr:dimensionR18(params.get('qr')||params.get('qr_id')||params.get('utm_id'))}
  const platform=/Android/i.test(navigator.userAgent)?(/; wv\)|\bwv\b/i.test(navigator.userAgent)?'android-webview':document.referrer.startsWith('android-app://')?'android-app':'android-browser'):/iPhone|iPad/i.test(navigator.userAgent)?'ios-browser':'desktop-browser'
  const emit=(kind:string,resource=route.resource)=>{if(optedOut())return;const identity=adultContextR18(route.world),traffic=campaignContextR18(route.world,current);pending.push({at:Date.now(),event:{id:crypto.randomUUID(),pathname:route.path,category:route.world==='kidflix'&&route.resource?(document.querySelector('[data-detail-workspace]')?.getAttribute('data-detail-workspace')||document.querySelector('[data-family]')?.getAttribute('data-family'))||route.category:route.category,kind,...traffic,platform,resource:dimensionR18(resource,100),...(identity?{session_key:identity.session,visitor_key:identity.visitor}:{})}});if(pending.length>200){pending.shift();console.warn('[X-Ray R18] Queue capacity reached')}schedule()}
  const activity=()=>{lastActivity=Date.now()}
  const click=(e:MouseEvent)=>{activity();const el=e.target instanceof Element?e.target.closest('a,button,[role="button"]'):null;if(!el)return;emit(el instanceof HTMLAnchorElement&&el.hasAttribute('download')?'resource_download':'click')}
  const scroll=()=>{activity();const n=Math.min(100,Math.floor(100*scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight)/25)*25);if(n>maxScroll){maxScroll=n;emit('scroll')}}
  const media=(e:Event)=>{if(e.target instanceof HTMLMediaElement)emit(e.type==='play'?'player_play':e.type==='pause'?'player_pause':'player_complete')}
  const journey=(e:Event)=>{const a=(e as CustomEvent).detail?.action,k=({share:'share',print:'print',download:'resource_download',start:'player_play',complete:'player_complete'}as Record<string,string>)[a];if(k)emit(k)}
  const resource=(e:Event)=>{const kind=(e as CustomEvent).detail?.kind;if(['resource_open','resource_download','print','share','player_play','player_pause','player_complete'].includes(kind))emit(kind)}
  const print=()=>emit('print'),error=()=>emit('error'),hide=()=>{if(document.visibilityState==='hidden')void flush()}
  const unsubscribe=subscribeConsent(()=>{if(route.world!=='kidflix'&&!adultAllowedR18(route.world)){clearAdultContextR18();pending=pending.map(x=>{const {session_key,visitor_key,...event}=x.event;return {...x,event}})}})
  const signature=pathname+'?'+params.toString();if(lastPage.current!==signature){lastPage.current=signature;emit('page_view');if(route.resource)emit('resource_open');if(current.qr)emit('qr_open')}
  const heartbeat=setInterval(()=>{if(document.visibilityState==='visible'&&Date.now()-lastActivity<90000)emit('heartbeat')},20000)
  document.addEventListener('click',click,true);document.addEventListener('scroll',scroll,{passive:true});document.addEventListener('keydown',activity,{passive:true});document.addEventListener('visibilitychange',hide)
  for(const kind of ['play','pause','ended'])document.addEventListener(kind,media,true)
  window.addEventListener('beforeprint',print);window.addEventListener('kidflix:visitor',journey);window.addEventListener('xray:resource',resource);window.addEventListener('error',error);window.addEventListener('pagehide',hide)
  return()=>{clearInterval(heartbeat);unsubscribe();document.removeEventListener('click',click,true);document.removeEventListener('scroll',scroll);document.removeEventListener('keydown',activity);document.removeEventListener('visibilitychange',hide);for(const kind of ['play','pause','ended'])document.removeEventListener(kind,media,true);window.removeEventListener('beforeprint',print);window.removeEventListener('kidflix:visitor',journey);window.removeEventListener('xray:resource',resource);window.removeEventListener('error',error);window.removeEventListener('pagehide',hide);void flush()}
 },[pathname,params])
 return null
}
