'use client'
import {useState,useEffect} from 'react'
import {BD_FOT} from './fot-catalog'
import {useBDLanguage} from '../../bd-network/i18n'
import s from '../../bd-network/fot.module.css'
const endpoint='/api/angelcare-marketplace/admin/digital-customer-experience/bd-network-kidflix/fot'
const labels=Object.entries({"documents":"Documents","printables":"Imprimables","stories":"Histoires","learning":"Parcours","video":"Vidéos","audio":"Audio","visual-cards":"Cartes visuelles","presentations":"Présentations","assessments":"Évaluations","activities":"Activités","tools":"Outils","planners":"Planificateurs","forms":"Formulaires","community":"Communauté","commerce":"Ressources commerciales","bundles":"Collections"})
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
export default function BDFotWorkspace(){
 const {t}=useBDLanguage(),[mode,setMode]=useState('blank'),[filters,setFilters]=useState<Record<string,string>>({}),[from,setFrom]=useState(new Date().toISOString().slice(0,10)),[to,setTo]=useState(new Date(Date.now()+86400000).toISOString().slice(0,10)),[preview,setPreview]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('')
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview)},[preview])
 const put=(key:string,value:string)=>setFilters(old=>({...old,[key]:value}))
 const invalid=!from||!to||to<=from||Date.parse(to)-Date.parse(from)>366*86400000||['batch','manifest','entity','actor'].some(k=>filters[k]&&!uuid.test(filters[k]))
 async function download(id:string,format:string,save:boolean){if(invalid||busy)return;setBusy(true);setError('')
 try{const q=new URLSearchParams({id,format,mode,from,to,...Object.fromEntries(Object.entries(filters).filter(([,v])=>v))});if(save)q.set('download','1')
 const r=await fetch(endpoint+'?'+q,{cache:'no-store'});if(!r.ok){const j=await r.json().catch(()=>null);throw Error(j?.error?.message||'Export HTTP '+r.status)}
 const blob=await r.blob();if(!blob.type.includes(format==='zip'?'application/zip':'application/pdf'))throw Error('Réponse inattendue')
 const url=URL.createObjectURL(blob);if(save){const a=document.createElement('a');a.href=url;a.download=(id==='all'?'KIDFLIX-BD-FOT-R02':id)+'-'+mode+'.'+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)}else setPreview(url)
 }catch(e){setError(String(e))}finally{setBusy(false)}}
 return <section className={s.root} lang="fr" dir="ltr"><header><strong>KIDFLIX / BD NETWORK / FOT R02</strong><small>10 références · 90 sections · A4 paysage · UTC · Français</small></header>
 <div className={s.families}>{labels.map(([k,l])=><button key={k} data-active={filters.kind===k} onClick={()=>{put('kind',filters.kind===k?'':k);if(mode!=='blank')setMode('target')}}>{t(l)}</button>)}</div>
 <div className={s.filters}>
 <label>Mode<select value={mode} onChange={e=>{setMode(e.target.value);if(e.target.value==='native')setFilters({})}}><option value="blank">Formulaire vierge</option><option value="native">Extraction native</option><option value="target">Édition ciblée</option></select></label>
 <label>Type<select value={filters.kind||''} onChange={e=>put('kind',e.target.value)}><option value="">Catalogue</option>{labels.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></label>
 <label>Catégorie exacte<input value={filters.category||''} onChange={e=>put('category',e.target.value)}/></label>
 <label>État référence<select value={filters.reference||'all'} onChange={e=>put('reference',e.target.value)}><option value="all">Tous</option><option value="assigned">Attribuée</option><option value="empty">Vacante</option></select></label>
 <label>État règle<select value={filters.state||'all'} onChange={e=>put('state',e.target.value)}>{['all','unconfigured','running','waiting_reference','waiting_entity','waiting_positive_base','stopped','expired','limit'].map(v=><option key={v}>{v}</option>)}</select></label>
 {['batch','manifest','entity','actor'].map(k=><label key={k}>{({batch:'Batch / request UUID',manifest:'Manifeste UUID',entity:'Entité UUID',actor:'Opérateur (ID exact)'} as Record<string,string>)[k]}<input value={filters[k]||''} onChange={e=>put(k,e.target.value)}/></label>)}
 <label>Début UTC<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>Fin exclusive UTC<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label>
 <button onClick={()=>setFilters({})}>Réinitialiser filtres</button></div>
 <div className={s.actions}><b>Documentation opérationnelle · lecture seule</b><button disabled={busy||invalid} onClick={()=>void download('all','pdf',false)}>Aperçu du dossier</button><button disabled={busy||invalid} onClick={()=>void download('all','pdf',true)}>PDF complet</button><button disabled={busy||invalid} onClick={()=>void download('all','zip',true)}>ZIP · 10 PDF</button>{busy&&<span role="status">Génération…</span>}</div>
 {error&&<p role="alert">{error}</p>}<table><thead><tr><th>Référence</th><th>Document</th><th>Code</th><th>Sections</th><th>Actions</th></tr></thead><tbody>{BD_FOT.map(d=><tr key={d.id}><td>{d.id}</td><td>{d.title}</td><td>{d.code}</td><td>{d.sections.length}</td><td><button disabled={busy||invalid} onClick={()=>void download(d.id,'pdf',false)}>Aperçu / imprimer</button> <button disabled={busy||invalid} onClick={()=>void download(d.id,'pdf',true)}>PDF</button></td></tr>)}</tbody></table>
 <p>La période sélectionne les journaux; le registre et les règles reflètent l’instant du relevé. Les filtres de catégorie / état / batch reposent sur les cibles actuelles. Les périodes hors extraction sont N/D. Les reçus conservent les sélecteurs soumis; les anciennes cibles remplacées ne sont pas reconstituées. La projection SQL ne prouve pas le rendu public. Les valeurs BD ne sont pas des statistiques de clients, ventes ou avis. Impression via le lecteur PDF.</p>
 {preview&&<div className={s.preview}><a href={preview} target="_blank" rel="noreferrer">Ouvrir / imprimer dans le lecteur PDF</a><button onClick={()=>setPreview('')}>Fermer</button><iframe src={preview} title="Aperçu FOT BD Network"/></div>}
 </section>
}
