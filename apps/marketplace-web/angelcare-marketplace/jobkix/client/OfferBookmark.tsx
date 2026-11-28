'use client';
import { useEffect, useState } from 'react';
import { Bookmark } from 'lucide-react';
import type { Locale } from '../contracts';
import { t, errorText } from '../i18n';
import { href } from '../routes';
import { useCommand } from './commands';
import { useJobkixRouter } from './useJobkixRouter';
import css from '../components/opportunity.module.css';

type Status = { saved: boolean; version: number; collection: string; error?: 'AUTHENTICATION_REQUIRED'|'FORBIDDEN'|'DEPENDENCY_UNAVAILABLE' };
const requests = new Map<string, Array<(value: Status)=>void>>();
let queued = false;
/** One bounded, user-scoped read for simultaneously mounted cards; no private cache across sessions. */
function readStatus(id: string): Promise<Status> {
  return new Promise(resolve=>{
    requests.set(id,[...(requests.get(id)||[]),resolve]);
    if (queued) return;
    queued=true;
    queueMicrotask(()=>{ queued=false; const work=[...requests.entries()]; requests.clear();
      for(let start=0;start<work.length;start+=50){const chunk=work.slice(start,start+50);
        void fetch('/api/jobkix/saved-status?ids='+encodeURIComponent(chunk.map(([key])=>key).join(',')),{cache:'no-store'})
          .then(async response=>{if(!response.ok) throw response.status; const data=await response.json(); if(data.ok!==true||!Array.isArray(data.items))throw 503;
            for(const [key,listeners] of chunk){const row=data.items.find((v: {id:string})=>v.id===key); if(!row||typeof row.saved!=='boolean'||!Number.isSafeInteger(row.version)||typeof row.collection!=='string')throw 503;listeners.forEach(fn=>fn(row));}
          }).catch(code=>{for(const [,listeners] of chunk)listeners.forEach(fn=>fn({saved:false,version:0,collection:'default',error:code===401?'AUTHENTICATION_REQUIRED':code===403?'FORBIDDEN':'DEPENDENCY_UNAVAILABLE'}));});
      }
    });
  });
}
export function OfferBookmark({id,external,locale,returnTo}:{id:string;external:boolean;locale:Locale;returnTo:string}) {
  const [status,setStatus]=useState<Status|null>(null), command=useCommand(), router=useJobkixRouter();
  useEffect(()=>{let current=true;setStatus(null);void readStatus(id).then(value=>{if(current)setStatus(value);});const sync=(event:Event)=>{const value=(event as CustomEvent).detail;if(value?.id===id&&value.external===external&&typeof value.saved==='boolean'&&Number.isSafeInteger(value.version))setStatus({saved:value.saved,version:value.version,collection:value.collection||'default'});};window.addEventListener('jobkix:saved-changed',sync);return()=>{current=false;window.removeEventListener('jobkix:saved-changed',sync);};},[id,external]);
  async function save(){
    if(!status)return;
    if(status.error==='AUTHENTICATION_REQUIRED'){router.push(href(locale,'candidate/sign-in',new URLSearchParams({next:returnTo})));return;}
    if(status.error){setStatus(null);setStatus(await readStatus(id));return;}
    const result=await command.run(external?(status.saved?'external.saved.remove':'external.saved.save'):(status.saved?'saved.remove':'saved.save'),{vacancyId:id,collection:status.collection},status.version);
    if(result&&typeof result.version==='number'){setStatus({...status,saved:!status.saved,version:result.version});window.dispatchEvent(new CustomEvent('jobkix:saved-changed',{detail:{id,external,saved:!status.saved,version:result.version,collection:status.collection}}));}
  }
  const label=status?.saved?t(locale,'saved'):t(locale,'saveJob');
  return <div className={css.bookmarkWrap}><button type="button" className={css.bookmark} aria-label={label} title={status?.error==='FORBIDDEN'?errorText(locale,'FORBIDDEN'):label} aria-pressed={status&&!status.error?status.saved:undefined} disabled={!status||command.pending||status.error==='FORBIDDEN'} onClick={save}><Bookmark size={18} fill={status?.saved?'currentColor':'none'} aria-hidden="true"/></button>{command.error?<span className={css.cardError} role="alert">{errorText(locale,command.error.code)}<button type="button" onClick={()=>{void readStatus(id).then(setStatus);command.clearError();}}>{t(locale,'retry')}</button></span>:status?.error&&status.error!=='AUTHENTICATION_REQUIRED'&&status.error!=='FORBIDDEN'?<span className={css.cardError}>{errorText(locale,status.error)}</span>:null}</div>;
}
