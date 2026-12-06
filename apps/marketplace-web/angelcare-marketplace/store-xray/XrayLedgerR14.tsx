'use client'
import { CountryLabel } from './CountryFlagR15'
import { useEffect,useState } from 'react'
import styles from './store-xray.module.css'
import type {RecordSelection} from './XrayRecordDrawer'
type Cursor={at:string;id:string}
type Row={at:string;id:string;session_key:string|null;country:string;route:string;device:string;kind:string;n:number}
type Payload={rows:Row[];coverageSince:string|null}
export function XrayLedgerR14({initialCountry='',initialMinutes=1440,initialSession='',onRecord}:{initialCountry?:string;initialMinutes?:number;initialSession?:string;onRecord?:(record:RecordSelection)=>void}={}){
 const [mode,setMode]=useState<'events'|'sessions'>(initialSession?'events':initialCountry?'sessions':'events')
 const [windowMinutes,setWindowMinutes]=useState(String(initialMinutes))
 const [country,setCountry]=useState(initialCountry)
 const [session,setSession]=useState(initialSession)
 const [kind,setKind]=useState('')
 const [cursors,setCursors]=useState<Cursor[]>([])
 const [data,setData]=useState<Payload|null>(null)
 const [loading,setLoading]=useState(false)
 const [error,setError]=useState('')
 const [revision,setRevision]=useState(0)
 const cursor=cursors[cursors.length-1]
 const beforeAt=cursor?.at||'',beforeId=cursor?.id||''
 useEffect(()=>{
  const abort=new AbortController()
  setLoading(true);setError('');setData(null)
  const timer=window.setTimeout(()=>{
   const p=new URLSearchParams({window:windowMinutes,mode,country,session,kind})
   if(beforeAt){p.set('beforeAt',beforeAt);p.set('beforeId',beforeId)}
   fetch('/api/angelcare-marketplace/analytics/xray/snapshot?'+p,{signal:abort.signal,credentials:'same-origin',cache:'no-store'})
    .then(async res=>{const body=await res.json() as {data?:Payload;error?:{message?:string}};if(!res.ok||!body.data||!Array.isArray(body.data.rows))throw Error(body.error?.message||'Registre indisponible');if(!abort.signal.aborted)setData(body.data)})
    .catch(e=>{if(!abort.signal.aborted)setError(e instanceof Error?e.message:'Registre indisponible')})
    .finally(()=>{if(!abort.signal.aborted)setLoading(false)})
  },250)
  return ()=>{window.clearTimeout(timer);abort.abort()}
 },[mode,windowMinutes,country,session,kind,beforeAt,beforeId,revision])
 const rows=data?.rows.slice(0,100)||[],last=rows[rows.length-1],more=(data?.rows.length||0)>100
 const reset=()=>setCursors([])
 const selection=(row:Row):RecordSelection=>row.kind==='xray_origin_document'||row.kind==='xray_aggregate_page'?{kind:'aggregate',country:row.country,count:row.n,unit:row.kind==='xray_origin_document'?'documents':'signaux de page',minutes:1}:{kind:mode==='events'?'event':'session',id:mode==='events'?row.id:row.session_key||row.id,sessionKey:row.session_key||undefined}
 return <section className={styles.panel}><div className={styles.cardHead}><h3>REGISTRE R14 · accès paginé aux données conservées</h3></div>
 <div className={styles.r14Register}><div className={styles.r14Bar}>
 <button data-active={mode==='events'} onClick={()=>{reset();setMode('events')}}>Événements</button>
 <button data-active={mode==='sessions'} onClick={()=>{reset();setMode('sessions')}}>Sessions indexées</button>
 <select aria-label="Période" value={windowMinutes} onChange={e=>{reset();setWindowMinutes(e.target.value)}}>{![30,1440,10080,43200,0].includes(initialMinutes)&&<option value={initialMinutes}>{initialMinutes} min</option>}<option value="30">30 min</option><option value="1440">24 h</option><option value="10080">7 jours</option><option value="43200">30 jours</option><option value="0">Tout le registre conservé</option></select>
 <input aria-label="Pays ISO" placeholder="Pays ISO" value={country} maxLength={2} onChange={e=>{reset();setCountry(e.target.value.toUpperCase())}}/>
 <input aria-label="Type événement" placeholder="Type (ex. heartbeat)" value={kind} maxLength={48} onChange={e=>{reset();setKind(e.target.value)}}/>
 <input className={styles.r14SessionInput} aria-label="Identifiant de session" placeholder="Session exacte" maxLength={160} value={session} onChange={e=>{reset();setSession(e.target.value)}}/>
 <button onClick={()=>{reset();setCountry('');setSession('');setKind('')}}>Réinitialiser</button><button disabled={loading} onClick={()=>{reset();setRevision(v=>v+1)}}>Actualiser</button>
 </div>
 <div className={styles.r14Caption}>Pages de 100 · accès par curseur sans plafond global. Les sessions couvrent les événements conservés; documents et signaux de page sont des compteurs distincts.</div>
 {mode==='sessions'&&data?.coverageSince?<div className={styles.r14Caption}>Début de couverture : {new Date(data.coverageSince).toLocaleString('fr-FR')}</div>:null}
 {error?<div role="alert" className={styles.errorBanner}>{error}</div>:null}
 <div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>Horodatage</th><th>Pays</th><th>Session</th><th>Route</th><th>Appareil</th><th>Signal</th><th>Événements R14</th><th>Action</th></tr></thead>
 <tbody>{rows.map(row=><tr key={row.id} onClick={()=>onRecord?.(selection(row))} style={onRecord?{cursor:'pointer'}:undefined}><td>{new Date(row.at).toLocaleString('fr-FR')}</td><td><CountryLabel code={row.country}/></td><td>{row.session_key||'—'}</td><td>{row.route}</td><td>{row.device}</td><td>{row.kind.replace(/^xray_/,'')}</td><td>{row.n.toLocaleString('fr-FR')}</td><td>{onRecord?<button onClick={e=>{e.stopPropagation();onRecord(selection(row))}}>Dossier 360</button>:null}{row.session_key?<button onClick={e=>{e.stopPropagation();reset();setSession(row.session_key||'');setMode('events');setKind('')}}>Historique</button>:null}</td></tr>)}</tbody></table></div>
 {!rows.length?<div className={styles.r14Caption} role="status">{loading?'Chargement…':error?'Source indisponible':'Aucun résultat pour ces filtres.'}</div>:null}
 <div className={styles.r14Bar}><button disabled={loading||!cursors.length} onClick={()=>setCursors(v=>v.slice(0,-1))}>Précédent</button><span>Page {cursors.length+1} · {rows.length} lignes</span><button disabled={loading||!more||!last} onClick={()=>{if(last)setCursors(v=>[...v,{at:last.at,id:last.id}])}}>Suivant</button></div>
 </div></section>
}
