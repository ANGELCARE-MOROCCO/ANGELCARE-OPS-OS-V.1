'use client';
import {useEffect,useState} from 'react';
import type {Locale} from '../contracts';
import css from './recovery-r32.module.css';
type Row=Record<string,unknown>;
const obj=(v:unknown):Row=>v&&typeof v==='object'&&!Array.isArray(v)?v as Row:{};
const rows=(v:unknown):Row[]=>Array.isArray(v)?v.map(obj):[];
const num=(v:unknown)=>Number(v)||0;
async function api(body?:Row){
 const r=await fetch('/api/jobkix/supply/admin?view=recovery-r32',{method:body?'POST':'GET',cache:'no-store',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});
 const j=await r.json();if(!r.ok||!j.ok)throw Error(j.error?.message||'Recovery service unavailable');return obj(j.result);
}
export function RecoveryR32({locale,canEdit,query}:{locale:Locale;canEdit:boolean;query:string}){
 const t=(en:string,fr:string,ar:string)=>locale==='fr'?fr:locale==='ar'?ar:en;
 const [data,setData]=useState<Row>({}),[error,setError]=useState(''),[busy,setBusy]=useState(false),[mode,setMode]=useState('assess'),[country,setCountry]=useState(''),[source,setSource]=useState(''),[blocker,setBlocker]=useState(''),[limit,setLimit]=useState('10000'),[failedOnly,setFailedOnly]=useState(false),[sources,setSources]=useState<Row[]>([]);
 async function refresh(){try{setData(await api());setError('')}catch(e){setError(String(e))}}
 useEffect(()=>{void refresh();const timer=window.setInterval(()=>void refresh(),5000);return()=>window.clearInterval(timer)},[]);
 useEffect(()=>{fetch('/api/jobkix/supply/admin?view=sources',{cache:'no-store'}).then(r=>r.json()).then(r=>setSources(rows(r.result?.rows))).catch(()=>{})},[]);
 async function action(body:Row){setBusy(true);try{await api(body);await refresh()}catch(e){setError(String(e))}finally{setBusy(false)}}
 const jobs=rows(data.jobs),learning=rows(data.learning),failures=rows(data.recentFailures);
 const totals=jobs.reduce((a,j)=>{const c=obj(j.counts);for(const k of ['queued','running','retry','recovered','published','verified','assessed','unresolved','cancelled'])a[k]=(a[k]||0)+num(c[k]);return a},{} as Record<string,number>);
 const labels:Record<string,string>={queued:t('Queued','En attente','في الانتظار'),running:t('Running','En cours','قيد التنفيذ'),retry:t('Retry','Nouvelle tentative','إعادة المحاولة'),recovered:t('Recovered','Récupérées','تمت الاستعادة'),published:t('Published','Publiées','منشورة'),verified:t('Verified','Vérifiées','تم التحقق'),assessed:t('Assessed','Évaluées','تم التقييم'),unresolved:t('Unresolved','Non résolues','غير محلولة'),cancelled:t('Cancelled','Annulées','ملغاة')};
 return <section className={css.shell} aria-label="JobKix autonomous recovery">
 <header><div><small>JOBKIX / R32</small><h3>{t('Autonomous recovery centre','Centre de récupération autonome','مركز الاستعادة التلقائية')}</h3></div><button onClick={()=>void refresh()}>{t('Refresh','Actualiser','تحديث')}</button></header>
 {error&&<p role="alert" className={css.error}>{error}</p>}
 <div className={css.kpis}>{['queued','running','recovered','published','unresolved','verified'].map(k=><div key={k}><small>{labels[k]}</small><b>{num(totals[k]).toLocaleString()}</b></div>)}</div>
 <small>{t('Totals from the 15 most recent recovery jobs.','Totaux des 15 dernières opérations.','إجمالي آخر 15 عملية استعادة.')}</small>
 {canEdit&&<div className={css.controls}>
 <label>{t('Operation','Opération','العملية')}<select value={mode} onChange={e=>setMode(e.target.value)}><option value="assess">{t('Assess only','Évaluer','تقييم')}</option><option value="recover">{t('Recover without publishing','Récupérer sans publier','استعادة دون نشر')}</option><option value="publish">{t('Recover and publish','Récupérer et publier','استعادة ونشر')}</option><option value="verify">{t('Verify public database visibility','Vérifier la visibilité publique SQL','التحقق من ظهور قاعدة البيانات')}</option></select></label>
 <label>{t('Source','Source','المصدر')}<select value={source} onChange={e=>setSource(e.target.value)}><option value="">{t('All sources','Toutes les sources','كل المصادر')}</option>{sources.map(s=><option key={String(s.id)} value={String(s.id)}>{String(s.name||s.id)}</option>)}</select></label>
 <label>{t('Country','Pays','البلد')}<select value={country} onChange={e=>setCountry(e.target.value)}><option value="">{t('All countries','Tous les pays','كل البلدان')}</option>{[...new Set(sources.map(s=>String(s.country||'')).filter(x=>/^[A-Z]{2}$/.test(x)))].sort().map(c=><option key={c}>{c}</option>)}</select></label>
 <label>{t('Blocker','Blocage','العائق')}<select value={blocker} onChange={e=>setBlocker(e.target.value)}><option value="">{t('All','Tous','الكل')}</option>{['IDENTITY_INCOMPLETE','SOURCE_COUNTRY_REQUIRED','CHILD_SECTOR_EVIDENCE_REQUIRED','SOURCE_OBSERVATION_STALE','APPLICATION_DESTINATION_REQUIRED','PUBLICATION_RIGHTS_REQUIRED'].map(c=><option key={c}>{c}</option>)}</select></label>
 <label>{t('Batch limit','Limite du lot','حد الدفعة')}<select value={limit} onChange={e=>setLimit(e.target.value)}>{['100','1000','10000','100000'].map(c=><option key={c}>{c}</option>)}</select></label>
 <label className={css.check}><input type="checkbox" checked={failedOnly} onChange={e=>setFailedOnly(e.target.checked)}/>{t('Previously unresolved only','Échecs précédents uniquement','غير المحلولة سابقاً فقط')}</label>
 <button className={css.primary} disabled={busy} onClick={()=>void action({action:'r32.start',id:crypto.randomUUID(),mode,filter:{sourceId:source,country,blocker,limit:Number(limit),query,failedOnly}})}>{t('Launch recovery','Lancer la récupération','بدء الاستعادة')}</button>
 </div>}
 <div className={css.jobs}>{jobs.map(j=>{const c=obj(j.counts),total=num(j.total),pending=num(c.queued)+num(c.running)+num(c.retry),done=total-pending;return <article key={String(j.id)}><div className={css.jobHead}><strong>{String(j.mode)} · {String(j.state)}</strong><span>{done.toLocaleString()} / {total.toLocaleString()}</span></div><progress value={Math.max(0,done)} max={Math.max(1,total)}/><div className={css.metrics}>{Object.keys(labels).map(k=><span key={k}>{labels[k]}: <b>{num(c[k])}</b></span>)}</div>{canEdit&&['running','paused'].includes(String(j.state))&&<div className={css.actions}>{(j.state==='paused'?['resume','cancel']:['pause','cancel']).map(k=><button key={k} disabled={busy} onClick={()=>void action({action:'r32.control',id:j.id,operation:k})}>{k==='resume'?t('Resume','Reprendre','استئناف'):k==='pause'?t('Pause','Pause','إيقاف مؤقت'):t('Cancel','Annuler','إلغاء')}</button>)}</div>}</article>})}</div>
 <details><summary>{t('Source evidence observations','Observations des preuves source','ملاحظات أدلة المصدر')} · {learning.length}</summary>{learning.map((x,i)=><div className={css.detail} key={i}>{String(x.source_id).slice(0,12)} · {String(x.field)} · {String(x.strategy)} · {num(x.observations)}</div>)}</details>
 <details><summary>{t('Recent unresolved vacancies','Offres non résolues récentes','الوظائف غير المحلولة')} · {failures.length}</summary>{failures.map((x,i)=><div className={css.detail} key={i}><b>{String(x.title||x.vacancy_id)}</b> · {JSON.stringify(x.result).slice(0,600)}</div>)}</details>
 </section>
}
