'use client'
import {useEffect,useState} from 'react'
import type {XraySession} from './types'
import {CountryLabel} from './CountryFlagR15'
import styles from './store-xray.module.css'
export type RecordSelection={kind:'event'|'session';id:string;sessionKey?:string}|{kind:'aggregate';country:string;count:number;unit:string;minutes:number}
type Payload={event:Record<string,unknown>|null;session:XraySession|null;truncated:boolean}
export function XrayRecordDrawer({record,onClose,onSession,onLedger}:{record:RecordSelection;onClose:()=>void;onSession:(session:XraySession)=>void;onLedger:(country:string,session?:string)=>void}){
 const [data,setData]=useState<Payload|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(false)
 useEffect(()=>{
   setData(null);setError('');setLoading(false)
   if(record.kind==='aggregate')return
   const abort=new AbortController();setLoading(true)
   const q=new URLSearchParams({mode:'record',kind:record.kind,id:record.id})
   fetch('/api/angelcare-marketplace/analytics/xray/snapshot?'+q,{cache:'no-store',credentials:'same-origin',signal:abort.signal})
     .then(async r=>{const j=await r.json();if(!r.ok||!j.data)throw Error(j.error?.message||'Dossier indisponible');if(!abort.signal.aborted)setData(j.data)})
     .catch(e=>{if(!abort.signal.aborted)setError(e instanceof Error?e.message:'Dossier indisponible')})
     .finally(()=>{if(!abort.signal.aborted)setLoading(false)})
   return()=>abort.abort()
 },[record])
 useEffect(()=>{const close=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose()};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close)},[onClose])
 const sessionKey=record.kind==='aggregate'?'':data?.session?.sessionKey||record.sessionKey||(record.kind==='session'?record.id:'')
 const event=data?.event
 return <div className={styles.drawerBackdrop} onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><aside className={styles.drawer} role="dialog" aria-label="Dossier X-Ray 360">
 <div className={styles.drawerHead}><div><small>REGISTRE INTÉGRAL · XRAY 360</small><h2>{record.kind==='aggregate'?'Documents / signaux par territoire':record.kind==='event'?'Événement 360':'Session 360'}</h2><p>{record.kind==='aggregate'?<CountryLabel code={record.country}/>:record.id}</p></div><button type="button" autoFocus onClick={onClose} aria-label="Fermer">×</button></div>
 <div className={styles.drawerBody}>
 {record.kind==='aggregate'?<><section className={styles.detailSection}><h3><CountryLabel code={record.country}/></h3><p><strong>{record.count.toLocaleString('fr-FR')}</strong> {record.unit} · {record.minutes} min</p><p>Compteur agrégé par pays. Les documents d’origine ne conservent pas d’identifiant individuel, de route ou de lien session.</p></section><div className={styles.drawerActions}><button onClick={()=>onLedger(record.country)}>Explorer les observations navigateur du territoire</button></div></>:<>
 {loading?<p role="status">Chargement du dossier conservé…</p>:null}
 {error?<p role="alert">{error}</p>:null}
 {!loading&&!error&&data&&!event&&!data.session?<p>Ce dossier n’est plus présent dans le registre conservé.</p>:null}
 {event?<section className={styles.detailSection}><h3>Enregistrement exact</h3><dl>{Object.entries(event).filter(([k])=>k!=='metadata').map(([k,v])=><div key={k}><dt>{k}</dt><dd style={{overflowWrap:'anywhere'}}>{v==null?'—':String(v)}</dd></div>)}</dl><details><summary>Métadonnées techniques conservées</summary><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(event.metadata,null,2)}</pre></details></section>:null}
 {data?.session?<section className={styles.detailSection}><h3>Session associée</h3><p>{data.session.currentPage} · <CountryLabel code={data.session.network.countryCode}/></p><p>{data.session.pathway.length} derniers signaux dans le dossier natif</p><div className={styles.drawerActions}><button onClick={()=>onSession(data.session!)}>Ouvrir Visitor 360 complet</button></div></section>:null}
 {data?.truncated?<p>Résumé limité aux 5 000 événements les plus récents. Le registre paginé reste disponible pour le reste de l’historique.</p>:null}
 {sessionKey?<div className={styles.drawerActions}><button onClick={()=>onLedger('',sessionKey)}>Historique intégral par curseur</button><button onClick={()=>void navigator.clipboard.writeText(sessionKey)}>Copier Session ID</button></div>:null}
 </>}
 </div></aside></div>
}
