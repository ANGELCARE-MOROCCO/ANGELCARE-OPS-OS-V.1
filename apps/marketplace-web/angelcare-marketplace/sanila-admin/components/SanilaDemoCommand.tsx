'use client'

/* eslint-disable @typescript-eslint/no-explicit-any */
import { FormEvent, useEffect, useMemo, useState } from 'react'
import { Check, ChevronDown, KeyRound, MoreHorizontal, ShieldCheck, UserCheck, XCircle } from 'lucide-react'
import type { SanilaAdminRow } from '../types'
import styles from '../sanila-admin.module.css'

function value(row: SanilaAdminRow, key: string) { return row[key] == null ? '' : String(row[key]) }

export function SanilaDemoCommand({ config, grants, inquiries }: { config: SanilaAdminRow | null; grants: SanilaAdminRow[]; inquiries: SanilaAdminRow[] }) {
  const [rows, setRows] = useState(grants)
  const [message, setMessage] = useState('')
  const [busy,setBusy]=useState(false)
  const [search,setSearch]=useState(''),[status,setStatus]=useState('all'),[page,setPage]=useState(1),[size,setSize]=useState(50),[selected,setSelected]=useState<string[]>([]),[detail,setDetail]=useState<string|null>(null)
  const visible=rows.filter(r=>(status==='all'||value(r,'status')===status)&&['requester_name','requester_email','id','status'].some(k=>value(r,k).toLowerCase().includes(search.toLowerCase())))
  const current=rows.find(r=>value(r,'id')===detail)
  const [pin, setPin] = useState<string | null>(null)
  const demoInquiries = useMemo(() => inquiries.filter((row) => value(row, 'source_route').endsWith('/demonstration')), [inquiries])
  const [inquiryId, setInquiryId] = useState(value(demoInquiries[0] || {}, 'id'))
  const [policyType, setPolicyType] = useState('single_use')
  useEffect(()=>{const q=new URLSearchParams(window.location.search);const id=q.get('inquiry');if(id&&demoInquiries.some(r=>value(r,'id')===id))setInquiryId(id);const grant=q.get('grant');if(grant&&grants.some(r=>value(r,'id')===grant))setDetail(grant)},[demoInquiries,grants])

  async function act(payload:Record<string,unknown>, quiet=false) {
    if(!quiet){setBusy(true);setMessage('Action en cours…');setPin(null)}
    try{const response=await fetch('/api/angelcare-marketplace/admin/sanila-demo',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});const result=await response.json();if(!response.ok||!result.ok)throw Error(result.error||'Action impossible.');if(result.pin)setPin(result.pin);if(result.grant)setRows(old=>[result.grant,...old.filter(r=>value(r,'id')!==String(result.grant.id))]);if(!quiet)setMessage('Dossier mis à jour.');return true}catch(e){if(!quiet)setMessage(String(e));return false}finally{if(!quiet)setBusy(false)}
  }
  async function bulk(action:string){setBusy(true);setPin(null);let ok=0;try{for(const grantId of selected)if(await act({action,grantId},true))ok++;setMessage(ok+' / '+selected.length+' dossiers modifiés.');setSelected([])}finally{setBusy(false)}}
  function createGrant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fd = new FormData(event.currentTarget)
    const absoluteValue = String(fd.get('absoluteExpiresAt') || '')
    void act({ action: 'create_grant', publicInquiryId: inquiryId, policyType, approveNow: fd.get('approveNow')==='on', maxUses: fd.get('maxUses'), activationDurationMinutes: fd.get('activationDurationMinutes'), absoluteExpiresAt: absoluteValue ? new Date(absoluteValue).toISOString() : null, notes: fd.get('notes') })
  }

  return <div className={styles.root}>
    {message ? <div className={styles.notice}>{message}</div> : null}
    {pin ? <div className={styles.notice}><KeyRound size={15}/> PIN affiché une seule fois · <strong>{pin}</strong></div> : null}
    <div className={styles.grid3}>
      <article className={styles.card}><span>MASTER DEMO</span><strong className={config ? styles.good : styles.warn}>{config ? 'ONLINE' : 'ABSENT'}</strong><small className={styles.muted}>{config ? `Seed ${value(config,'seed_version')} · ${value(config,'safety_status')}` : 'Configuration non provisionnée'}</small></article>
      <article className={styles.card}><span>DEMANDES DEMO</span><strong>{demoInquiries.length}</strong><small className={styles.muted}>Source SANILA /demonstration uniquement</small></article>
      <article className={styles.card}><span>GRANTS</span><strong>{rows.length}</strong><small className={styles.muted}>{rows.filter((row)=>value(row,'approval_state')==='approved').length} approuvés</small></article>
    </div>

    <section className={styles.panel}>
      <div className={styles.sectionHead}><div><span>ÉMISSION CONTRÔLÉE</span><h2>Créer un accès depuis une demande SANILA.</h2></div><ShieldCheck size={20}/></div>
      <form onSubmit={createGrant} className={styles.grid3}>
        <label>Demande<select required value={inquiryId} onChange={(event)=>setInquiryId(event.target.value)}><option value="">Sélectionner…</option>{demoInquiries.map((row)=><option key={value(row,'id')} value={value(row,'id')}>{value(row,'public_reference')} · {value(row,'full_name')} · {value(row,'organization')}</option>)}</select></label>
        <label>Politique<select value={policyType} onChange={(event)=>setPolicyType(event.target.value)}><option value="single_use">Usage unique</option><option value="n_uses">N usages</option><option value="unlimited">Illimité</option></select></label>
        {policyType==='n_uses'?<label>Usages<input name="maxUses" type="number" min="1" max="100" defaultValue="3"/></label>:<div/>}
        <label>Durée après activation<input name="activationDurationMinutes" type="number" min="1" placeholder="720 min"/></label>
        <label>Expiration fixe<input name="absoluteExpiresAt" type="datetime-local"/></label>
        <label>Notes<input name="notes" maxLength={1000}/></label><label><span><input name="approveNow" type="checkbox" defaultChecked/> Émettre et approuver immédiatement</span></label>
        <div><button className={styles.primaryButton} disabled={busy||!config||!inquiryId} type="submit"><UserCheck size={14}/> Créer le grant</button></div>
      </form>
    </section>

    <section className={styles.panel}>
      <div className={styles.sectionHead}><div><span>GRANTS & APPROBATIONS</span><h2>Cycle de vie complet.</h2></div><span className={styles.tag}>{rows.length} dossiers</span></div>
      <div className={styles.toolbar}><input aria-label="Recherche" value={search} placeholder="Prospect, email, grant…" onChange={e=>{setSearch(e.target.value);setPage(1)}}/><select aria-label="Statut" value={status} onChange={e=>{setStatus(e.target.value);setPage(1)}}>{["all",...new Set(rows.map(r=>value(r,"status")))].map(s=><option key={s}>{s}</option>)}</select><div className={styles.actions}><button disabled={!selected.length||busy} onClick={()=>void bulk("approve")}>Approuver ({selected.length})</button><button disabled={!selected.length||busy} onClick={()=>void bulk("suspend")}>Suspendre</button><button disabled={!selected.length||busy} onClick={()=>{if(confirm("Révoquer les accès sélectionnés ?"))void bulk("revoke")}}>Révoquer</button></div></div><div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>Prospect</th><th>État</th><th>Politique</th><th>Usage</th><th>PIN</th><th>Expiration</th><th>Actions</th></tr></thead><tbody>{visible.slice((page-1)*size,page*size).map((row)=><tr key={value(row,'id')}><td><input aria-label="Sélectionner" type="checkbox" checked={selected.includes(value(row,"id"))} onChange={e=>setSelected(old=>e.target.checked?[...old,value(row,"id")]:old.filter(id=>id!==value(row,"id")))}/><button type="button" className={styles.textButton} onClick={()=>setDetail(value(row,"id"))}><b>{value(row,'requester_name')||'—'}</b></button><br/><span className={styles.muted}>{value(row,'requester_email')||'—'}</span></td><td><span className={styles.tag} data-tone={value(row,'approval_state')==='approved'?undefined:'warn'}>{value(row,'approval_state')}</span><br/><small>{value(row,'status')}</small></td><td>{value(row,'policy_type')}</td><td>{value(row,'used_count')||'0'} / {value(row,'max_uses')||'∞'}</td><td>••••{value(row,'pin_last4')||'—'}</td><td>{value(row,'effective_expires_at')||value(row,'absolute_expires_at')||'—'}</td><td><div className={styles.actions}><button disabled={busy} onClick={()=>void act({action:'approve',grantId:value(row,'id')})}><Check size={12}/> Approuver</button><button disabled={busy} onClick={()=>void act({action:'needs_info',grantId:value(row,'id')})}>Info requise</button><details><summary><MoreHorizontal size={14}/></summary><div><button disabled={busy} onClick={()=>void act({action:'under_review',grantId:value(row,'id')})}>Sous revue</button><button disabled={busy} onClick={()=>void act({action:'suspend',grantId:value(row,'id')})}>Suspendre</button><button disabled={busy} onClick={()=>void act({action:'reactivate',grantId:value(row,'id')})}>Réactiver</button><button onClick={()=>{const expiry=window.prompt('Nouvelle expiration ISO');if(expiry)void act({action:'extend',grantId:value(row,'id'),absoluteExpiresAt:expiry})}}>Prolonger</button><button onClick={()=>{if(window.confirm('Régénérer le PIN et invalider les sessions ?'))void act({action:'regenerate_pin',grantId:value(row,'id')})}}><KeyRound size={12}/> Régénérer PIN</button><button disabled={busy} onClick={()=>void act({action:'reject',grantId:value(row,'id')})}><XCircle size={12}/> Rejeter</button><button onClick={()=>{if(window.confirm('Révoquer définitivement ce grant ?'))void act({action:'revoke',grantId:value(row,'id')})}}>Révoquer</button></div></details></div></td></tr>)}</tbody></table></div><div className={styles.toolbar}><span>{visible.length} dossiers chargés</span><div className={styles.actions}><button disabled={page<=1} onClick={()=>setPage(v=>v-1)}>Précédent</button><span>{page} / {Math.max(1,Math.ceil(visible.length/size))}</span><button disabled={page*size>=visible.length} onClick={()=>setPage(v=>v+1)}>Suivant</button><select aria-label="Lignes" value={size} onChange={e=>{setSize(Number(e.target.value));setPage(1)}}>{[25,50,100].map(n=><option key={n}>{n}</option>)}</select></div></div>
    </section>{current?<aside className={styles.drawer} role="dialog" aria-label="Dossier accès"><div className={styles.sectionHead}><h2>Dossier · {value(current,'requester_name')}</h2><button onClick={()=>setDetail(null)}>Fermer ×</button></div><dl className={styles.facts}>{['id','requester_email','requester_phone','approval_state','status','policy_type','max_uses','used_count','pin_last4','absolute_expires_at','effective_expires_at','last_access_at','notes'].map(k=><div key={k}><dt>{k}</dt><dd>{value(current,k)||'—'}</dd></div>)}</dl><div className={styles.actions}>{['approve','needs_info','under_review','suspend','reactivate','reject','revoke','regenerate_pin'].map(action=><button disabled={busy||value(current,'status')==='revoked'} key={action} onClick={()=>{if(['revoke','regenerate_pin'].includes(action)&&!confirm('Confirmer '+action+' ?'))return;void act({action,grantId:detail})}}>{action}</button>)}</div></aside>:null}
  </div>
}
