'use client'
import {useState} from 'react'
import {FOT} from './fot-catalog'
import {WORLDS,BRANDS,PAGES,slots,type World,type Entry} from './model'
import s from './fot.module.css'
const endpoint='/api/angelcare-marketplace/admin/promo-studio/fot'
export function FotWorkspace({rows,initialWorld,onClose}:{rows:Entry[];initialWorld:World|null;onClose:()=>void}){
 const [mode,setMode]=useState<'blank'|'native'|'target'>(initialWorld?'target':'blank'),[world,setWorld]=useState<World|''>(initialWorld||''),[page,setPage]=useState(''),[slot,setSlot]=useState(''),[campaign,setCampaign]=useState(''),[from,setFrom]=useState(new Date().getUTCFullYear()+'-01-01'),[to,setTo]=useState((new Date().getUTCFullYear()+1)+'-01-01'),[preview,setPreview]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const eligible=rows.filter(e=>(!world||e.world===world)&&(!page||e.slot.startsWith(page+'.'))&&(!slot||e.slot===slot))
 const invalid=mode==='target'&&!world&&!campaign||!from||!to||to<=from
 function url(id:string,kind='pdf',download=false){const q=new URLSearchParams({id,kind,mode,from,to});if(download)q.set('download','1');if(world)q.set('world',world);if(page)q.set('page',page);if(slot)q.set('slot',slot);if(campaign)q.set('campaign',campaign);return endpoint+'?'+q}
 async function action(id:string,kind:string,download:boolean){
 if(invalid||busy)return;setBusy(true);setError('')
 try{const r=await fetch(url(id,kind,download),{cache:'no-store'});if(!r.ok)throw Error('Export indisponible (HTTP '+r.status+'). Vérifier le périmètre et réessayer.')
 const blob=await r.blob();if(!blob.type.includes(kind==='zip'?'application/zip':'application/pdf'))throw Error('Réponse export inattendue')
 const object=URL.createObjectURL(blob);if(download){const a=document.createElement('a');a.href=object;a.download=(id==='all'?'ANGELCARE-PROMO-FOT-R01':id)+'-'+mode+'.'+kind;a.click();setTimeout(()=>URL.revokeObjectURL(object),30000)}else setPreview(old=>{if(old)URL.revokeObjectURL(old);return object})
 }catch(e){setError(String(e))}finally{setBusy(false)}
 }
 function close(){if(preview)URL.revokeObjectURL(preview);onClose()}
 return <section className={s.fot}><header><strong>DOCUMENTATION FOT · PROMO STUDIO 360 · R01</strong><button onClick={close}>Retour au studio</button></header>
 <div className={s.worlds}>{WORLDS.map(w=><button key={w} data-active={world===w} onClick={()=>{setWorld(w);setPage('');setSlot('');setCampaign('');setMode('target')}}><img src={BRANDS[w].logo} alt=""/><b>{BRANDS[w].name}</b><small>{PAGES[w].length} pages · {PAGES[w].reduce((n,p)=>n+slots(w,p).length,0)} emplacements</small></button>)}</div>
 <div className={s.filters}>
 <label>Mode<select value={mode} onChange={e=>{setMode(e.target.value as typeof mode);if(e.target.value!=='target'){setWorld('');setPage('');setSlot('');setCampaign('')}}}><option value="blank">Formulaire vierge</option><option value="native">Extraction native</option><option value="target">Édition ciblée</option></select></label>
 <label>Monde<select value={world} onChange={e=>{setWorld(e.target.value as World|'');setPage('');setSlot('');setCampaign('')}}><option value="">Tous les mondes</option>{WORLDS.map(w=><option key={w} value={w}>{BRANDS[w].name}</option>)}</select></label>
 <label>Page<select disabled={!world} value={page} onChange={e=>{setPage(e.target.value);setSlot('');setCampaign('')}}><option value="">Toutes</option>{world&&PAGES[world].map(p=><option key={p}>{p}</option>)}</select></label>
 <label>Emplacement<select disabled={!world} value={slot} onChange={e=>{setSlot(e.target.value);setCampaign('')}}><option value="">Tous</option>{!page&&world&&<option value="logo">Logo</option>}{world&&(page?[page]:PAGES[world]).flatMap(p=>slots(world,p)).map(k=><option key={k}>{k}</option>)}</select></label>
 <label>Campagne<select disabled={mode==='blank'} value={campaign} onChange={e=>{setCampaign(e.target.value);if(e.target.value)setMode('target')}}><option value="">Toutes</option>{eligible.map(e=><option key={e.id} value={e.id}>{e.world} · {e.name} · {e.slot} · v{e.version}</option>)}</select></label>
 <label>Début UTC<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>Fin exclusive UTC<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label>
 </div>
 <div className={s.actions}><b>10 références · 90 sections · A4 paysage</b><button disabled={invalid||busy} onClick={()=>void action('all','pdf',false)}>Aperçu du dossier</button><button disabled={invalid||busy} onClick={()=>void action('all','pdf',true)}>PDF complet</button><button disabled={invalid||busy} onClick={()=>void action('all','zip',true)}>ZIP · 10 PDF</button>{busy&&<span role="status">Génération…</span>}</div>
 {error&&<p role="alert">{error}</p>}
 <table><thead><tr><th>Référence</th><th>Document opérationnel</th><th>Sections</th><th>Actions</th></tr></thead><tbody>{FOT.map(d=><tr key={d.id}><td>{d.id}</td><td>{d.title}</td><td>{d.sections.length}</td><td><button disabled={invalid||busy} onClick={()=>void action(d.id,'pdf',false)}>Aperçu / imprimer</button> <button disabled={invalid||busy} onClick={()=>void action(d.id,'pdf',true)}>PDF</button></td></tr>)}</tbody></table>
 <small>Les PDF sont en lecture seule. Les données programmées ne constituent pas une preuve de diffusion. Utiliser la commande d’impression du lecteur PDF. Les annexes conservent toutes les lignes exportées.</small>
 {preview&&<div className={s.preview}><div><a href={preview} target="_blank" rel="noreferrer">Ouvrir dans le lecteur PDF / imprimer</a><button onClick={()=>{URL.revokeObjectURL(preview);setPreview('')}}>Fermer</button></div><iframe title="Aperçu PDF FOT" src={preview}/></div>}</section>
}
