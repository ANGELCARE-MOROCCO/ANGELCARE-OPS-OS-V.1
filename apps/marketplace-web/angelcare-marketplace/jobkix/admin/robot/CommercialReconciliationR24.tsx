"use client";
import {useEffect,useState} from "react";
import {record,type Data} from "../../supply/robot/contracts";
import {read,command,text,copy,entries} from "./api";
import {Notice} from "./shared";
import css from "./operations-r3.module.css";
type Action="commercial.assess"|"commercial.reconcile"|"commercial.publish";
export function CommercialReconciliationR24({locale,canEdit,refresh}:{locale:string;canEdit:boolean;refresh:number}){
 const t=(en:string,fr:string,ar:string)=>copy(locale,en,fr,ar);
 const [q,setQ]=useState(""),[country,setCountry]=useState(""),[page,setPage]=useState(1),[size,setSize]=useState(100);
 const [rows,setRows]=useState<Data[]>([]),[count,setCount]=useState(0),[selection,setSelection]=useState<Data[]>([]);
 const [busy,setBusy]=useState(false),[loading,setLoading]=useState(false),[error,setError]=useState<unknown>(),[results,setResults]=useState<Data[]>([]),[rev,setRev]=useState(0);
 const [progress,setProgress]=useState({done:0,total:0}),[previewed,setPreviewed]=useState(false);
 useEffect(()=>{setPage(1);setSelection([]);setResults([]);setPreviewed(false)},[q,country,size]);
 useEffect(()=>{
  const c=new AbortController();setLoading(true);
  void read("commercial_r24",{q,country,page,size},c.signal).then(r=>{if(!c.signal.aborted){setRows(entries(r.rows));setCount(Number(r.count||0));setError(undefined)}})
  .catch(e=>{if(!c.signal.aborted)setError(e)}).finally(()=>{if(!c.signal.aborted)setLoading(false)});
  return()=>c.abort();
 },[q,country,page,size,refresh,rev]);
 function toggle(r:Data){setSelection(old=>old.some(x=>x.id===r.id)?old.filter(x=>x.id!==r.id):[...old,r]);setPreviewed(false)}
 function selectPage(){setSelection(old=>[...old,...rows.filter(r=>!old.some(x=>x.id===r.id))]);setPreviewed(false)}
 async function selectAll(){
  setBusy(true);setError(undefined);setPreviewed(false);
  try{
   const all:Data[]=[],seen=new Set<unknown>();
   for(let p=1;;p++){
    const response=await read("commercial_r24",{q,country,page:p,size:1000}),chunk=entries(response.rows);
    for(const row of chunk)if(!seen.has(row.id)){seen.add(row.id);all.push(row)}
    setProgress({done:all.length,total:Number(response.count||0)});
    if(chunk.length<1000||p*1000>=Number(response.count||0))break;
   }
   setSelection(all);
  }catch(e){setError(e)}finally{setBusy(false)}
 }
 async function run(action:Action,preview=false){
  if(!selection.length||busy)return;
  if(action==="commercial.publish"&&!window.confirm(t("Publish eligible selected vacancies?","Publier les offres éligibles sélectionnées ?","نشر الوظائف المؤهلة المحددة؟")))return;
  setBusy(true);setError(undefined);setResults([]);setPreviewed(false);
  const done:Data[]=[];setProgress({done:0,total:selection.length});
  for(let i=0;i<selection.length;i+=50){
   const group=selection.slice(i,i+50);
   try{
    const r=await command({action,preview,items:group.map(x=>({id:x.id,version:x.version}))});
    for(const item of entries(r.outcomes))done.push({...item,title:group.find(x=>x.id===item.id)?.title});
   }catch(e){for(const row of group)done.push({id:row.id,title:row.title,status:"blocked",message:e instanceof Error?e.message:text(e)})}
   setResults([...done]);setProgress({done:Math.min(i+50,selection.length),total:selection.length});
  }
  setBusy(false);setPreviewed(preview);
  if(!preview&&action!=="commercial.assess"){setSelection([]);setRev(x=>x+1)}
 }
 const disabled=busy||loading, pages=Math.max(1,Math.ceil(count/size));
 const missing=(r:Data,key:string)=>{const n=record(r.normalized),v=key==="country"?r.country:n[key];return !v||v==="unknown"||(Array.isArray(v)&&!v.length)};
 return <section className={css.root} aria-busy={busy||loading}>
  <header className={css.heading}><div><small>JOBKIX / R24 / ALL CHANNELS</small><h2>{t("Commercial reconciliation","Réconciliation commerciale","التسوية التجارية")}</h2><p>{t("Browser, API and imported vacancies · preserve confirmed fields","Offres web, API et importées · préserver les champs confirmés","وظائف الويب وواجهة API والاستيراد · الحفاظ على الحقول المؤكدة")}</p></div></header>
  <div className={css.tools}>
   <input placeholder={t("Search vacancy","Rechercher une offre","بحث عن وظيفة")} value={q} disabled={busy} onChange={e=>setQ(e.target.value)}/>
   <input placeholder={t("Country ISO","Pays ISO","رمز البلد")} maxLength={2} value={country} disabled={busy} onChange={e=>setCountry(e.target.value.toUpperCase())}/>
   <button disabled={disabled} onClick={()=>setRev(v=>v+1)}>{t("Refresh","Actualiser","تحديث")}</button>
  </div>
  <div className={css.bar}><strong>{selection.length} / {count}</strong><button disabled={disabled} onClick={selectPage}>{t("Select page","Sélectionner la page","تحديد الصفحة")}</button><button disabled={disabled||!count} onClick={()=>void selectAll()}>{t("All matching","Tous les résultats","كل النتائج")}</button><button disabled={busy} onClick={()=>{setSelection([]);setPreviewed(false)}}>{t("Clear","Effacer","مسح")}</button></div>
  {canEdit&&<div className={css.actions}>
   <button disabled={disabled||!selection.length} onClick={()=>void run("commercial.reconcile",true)}>{t("Preview suggestions","Aperçu des suggestions","معاينة الاقتراحات")}</button>
   <button disabled={disabled||!selection.length||!previewed} onClick={()=>void run("commercial.reconcile")}>{t("Apply missing fields","Compléter les champs","إكمال الحقول")}</button>
   <button disabled={disabled||!selection.length} onClick={()=>void run("commercial.assess")}>{t("Check readiness","Évaluer les offres","تقييم الجاهزية")}</button>
   <button className={css.primary} disabled={disabled||!selection.length} onClick={()=>void run("commercial.publish")}>{t("Publish eligible","Publier les offres éligibles","نشر المؤهل")}</button>
  </div>}
  <Notice error={error}/>
  {busy&&<p role="status">{progress.done} / {progress.total}</p>}
  <div className={css.table} data-compact="true"><table><thead><tr><th/><th>{t("Vacancy","Offre","الوظيفة")}</th><th>{t("Country","Pays","البلد")}</th><th>{t("Missing fields","Champs manquants","الحقول الناقصة")}</th><th>{t("State","État","الحالة")}</th></tr></thead>
  <tbody>{rows.map(r=><tr key={text(r.id)}><td><input aria-label={text(r.title)} type="checkbox" disabled={busy} checked={selection.some(x=>x.id===r.id)} onChange={()=>toggle(r)}/></td><td><b>{text(r.title)}</b><small>{text(r.company)}</small></td><td>{text(r.country)||"—"}</td><td>{["country","settingId","occupationId","duties","requirements","contractType"].filter(k=>missing(r,k)).join(" · ")||"—"}</td><td>{text(r.state)}</td></tr>)}</tbody></table></div>
  <footer className={css.bar}><span>{page}/{pages}</span><select value={size} disabled={busy} onChange={e=>setSize(Number(e.target.value))}>{[50,100,500,1000].map(n=><option key={n}>{n}</option>)}</select><button disabled={disabled||page<=1} onClick={()=>setPage(p=>p-1)}>‹</button><button disabled={disabled||page>=pages} onClick={()=>setPage(p=>p+1)}>›</button></footer>
  {!!results.length&&<section className={css.receipts}><h3>{t("Results","Résultats","النتائج")} · {results.length}</h3>{results.map((r,i)=><div key={i}><b>{text(r.title)}</b><small>{text(r.status)} · {text(r.message)} {JSON.stringify(r.patch||r.reasons||record(r.assessment).reasons||r.issues||{})}</small></div>)}</section>}
 </section>
}
