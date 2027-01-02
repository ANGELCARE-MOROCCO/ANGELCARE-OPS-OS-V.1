"use client"
import { useState } from "react"
import { Check, CheckCircle2, Search, AlertCircle, Layers3 } from "lucide-react"
import SovereignModal from "./SovereignModal"
import styles from "./MediaVaultWorkspace.module.css"
import { MEDIA_FORMATS, MEDIA_FORMAT_LABELS, type MediaPlacementFormat } from "@/lib/social-command/media-placement-contract"
import type { SocialCampaign } from "@/lib/social-command/types"

type Receipt={id:string;filename:string;ok:boolean;error?:string}
type Props={assetIds:string[];campaigns:SocialCampaign[];mode:"assign"|"remove"|"verify";onClose:()=>void;onComplete:(failed:string[])=>void}
export default function BulkCampaignAssignment({assetIds,campaigns,mode,onClose,onComplete}:Props){
  const [ids]=useState([...new Set(assetIds)])
  const [targets,setTargets]=useState<Record<string,MediaPlacementFormat[]>>({})
  const [primary,setPrimary]=useState("")
  const [query,setQuery]=useState("")
  const [busy,setBusy]=useState(false)
  const [receipts,setReceipts]=useState<Receipt[]>([])
  const [finished,setFinished]=useState(false)
  const chosen=Object.keys(targets)
  const primaryId=chosen.includes(primary)?primary:chosen[0]||""
  const managing=mode!=="verify"
  const valid=mode==="remove"?chosen.length>0&&chosen.every(id=>targets[id].length>0):chosen.length>0
  const destinations=Object.values(targets).reduce((n,v)=>n+Math.max(v.length,1),0)
  const failed=receipts.filter(r=>!r.ok)
  const passed=receipts.filter(r=>r.ok).length
  const candidates=campaigns.filter(c=>c.status!=="archived")
  const visible=candidates.filter(c=>c.title.toLowerCase().includes(query.trim().toLowerCase()))
  const toggle=(id:string)=>setTargets(prev=>{const next={...prev};if(id in next)delete next[id];else next[id]=[];return next})
  const setFormats=(id:string,formats:MediaPlacementFormat[])=>setTargets(prev=>({...prev,[id]:formats}))
  const execute=async()=>{
    if(busy||(managing&&!valid))return
    const pending=finished?failed.map(r=>r.id):ids
    if(!pending.length)return
    const previous=finished?receipts.filter(r=>r.ok):[]
    const results=[...previous]
    setReceipts(results);setBusy(true);setFinished(false)
    try{
      for(let i=0;i<pending.length;i+=8){
        const batch=pending.slice(i,i+8)
        try{
          const response=await fetch("/api/social-command/media-vault/bulk-action",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({
            action:mode==="assign"?"assign-campaigns":mode==="remove"?"remove-campaign-formats":"verify-binary",assetIds:batch,
            ...(managing?{targets:chosen.map(campaignId=>({campaignId,formats:targets[campaignId]})),primaryCampaignId:primaryId}:{})
          })})
          const payload=await response.json()
          if(!response.ok||!payload.ok||!Array.isArray(payload.data?.results))throw new Error(payload.error||"No assignment receipt returned")
          const byId=new Map<string,Receipt>(payload.data.results.map((r:Receipt)=>[r.id,r]))
          results.push(...batch.map(id=>byId.get(id)||{id,filename:id,ok:false,error:"Missing server receipt; retry safely"}))
        }catch(e){results.push(...batch.map(id=>({id,filename:id,ok:false,error:e instanceof Error?e.message:String(e)})))}
        setReceipts([...results])
      }
    }finally{setBusy(false);setFinished(true);onComplete(results.filter(r=>!r.ok).map(r=>r.id))}
  }
  return <SovereignModal open={true} wide={true} onClose={()=>{if(!busy)onClose()}} title={mode==="assign"?"Assign campaigns & formats":mode==="remove"?"Remove campaign formats":"Verify native media"} kicker="MEDIA VAULT">
    <div className={styles.placement}>
      <div className={styles.placementSummary}><Layers3/><div><strong>{ids.length} selected asset{ids.length!==1?"s":""}</strong><p>{managing?`${chosen.length} campaigns · ${destinations} destinations · no duplicate files`:"Check the original Windows binary against its registry record."}</p></div></div>
      {managing&&!finished&&!busy&&<>
        <p>{mode==="remove"?"Choose only the campaign formats you want to unlink. Originals, other assignments and history stay unchanged.":"Choose each campaign and format independently. Assignment is saved even when storage verification is pending; publishing still requires a readable binary."}</p>
        <label className={styles.placementSearch}><Search/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find a campaign"/><span>{chosen.length} selected</span></label>
        <div className={styles.placementCampaigns}>{visible.map(c=>{
          const active=c.id in targets,formats=targets[c.id]||[]
          return <article key={c.id} className={active?styles.placementActive:""}>
            <label><input type="checkbox" checked={active} onChange={()=>toggle(c.id)}/><strong>{c.title}</strong><small>{c.status}</small></label>
            {active&&<div className={styles.formatChoices}>{mode==="assign"&&<button type="button" aria-pressed={!formats.length} onClick={()=>setFormats(c.id,[])}>Campaign only</button>}{MEDIA_FORMATS.map(f=><button key={f} type="button" aria-pressed={formats.includes(f)} onClick={()=>setFormats(c.id,formats.includes(f)?formats.filter(x=>x!==f):[...formats,f])}>{formats.includes(f)&&<Check/>}{MEDIA_FORMAT_LABELS[f]}</button>)}</div>}
          </article>
        })}{!visible.length&&<p>No campaigns match your search.</p>}</div>
        {mode==="assign"&&chosen.length>0&&<label className={styles.placementPrimary}>Primary campaign for assets without one<select value={primaryId} onChange={e=>setPrimary(e.target.value)}>{candidates.filter(c=>chosen.includes(c.id)).map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label>}
      </>}
      {mode==="verify"&&!busy&&!finished&&<p>Already-ready assets are checked without changing their registry. Incomplete records are finalized only if the physical file is readable and matches the upload receipt. Missing files require their original binaries.</p>}
      {(busy||finished)&&<section className={styles.placementResults} aria-live="polite">
        <div><strong>{receipts.length} / {ids.length} checked</strong><span>{passed} successful · {failed.length} need attention</span></div>
        <progress max={ids.length} value={receipts.length}/>
        {failed.length>0&&<ul>{failed.map(r=><li key={r.id}><AlertCircle/><div><b>{r.filename}</b><span>{r.error==="MEDIA_GATEWAY_BINARY_NOT_VERIFIED"?"Original binary is not accessible in native storage.":r.error}</span></div></li>)}</ul>}
        {finished&&!failed.length&&<p className={styles.placementSuccess}><CheckCircle2/>All selected files {mode==="assign"?"assigned successfully":mode==="remove"?"unlinked from selected formats":"verified successfully"}.</p>}
      </section>}
      <footer className={styles.placementFooter}>
        <button type="button" disabled={busy} onClick={onClose}>{finished?"Done":"Cancel"}</button>
        {(!finished||failed.length>0)&&<button type="button" disabled={busy||(managing&&!valid)} onClick={()=>void execute()}>{busy?(mode==="verify"?"Checking native storage…":"Saving assignments…"):finished?`Retry ${failed.length} failed`:mode==="assign"?`Assign ${ids.length} assets`:mode==="remove"?`Remove selected assignments`:"Verify files"}</button>}
      </footer>
    </div>
  </SovereignModal>
}

