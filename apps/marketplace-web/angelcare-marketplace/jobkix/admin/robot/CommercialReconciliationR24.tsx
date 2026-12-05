"use client";
import {useEffect,useState} from "react";
import {record,type Data} from "../../supply/robot/contracts";
import {read,command,text,copy,entries} from "./api";
import {Notice} from "./shared";
import css from "./operations-r3.module.css";
type Action="commercial.assess"|"commercial.reconcile"|"commercial.publish"|"commercial.confirm"|"commercial.undo";
export function CommercialReconciliationR24({locale,canEdit,refresh}:{locale:string;canEdit:boolean;refresh:number}){
 const t=(en:string,fr:string,ar:string)=>copy(locale,en,fr,ar);
 const [q,setQ]=useState(""),[country,setCountry]=useState(""),[page,setPage]=useState(1),[size,setSize]=useState(100);
 const [rows,setRows]=useState<Data[]>([]),[count,setCount]=useState(0),[selection,setSelection]=useState<Data[]>([]);
 const [busy,setBusy]=useState(false),[loading,setLoading]=useState(false),[error,setError]=useState<unknown>(),[results,setResults]=useState<Data[]>([]),[rev,setRev]=useState(0);
 const [progress,setProgress]=useState({done:0,total:0}),[previewed,setPreviewed]=useState(false),[recovery,setRecovery]=useState<Data>({});
 async function recover(){
  setBusy(true);setError(undefined);
  try{
   const r=await command({action:"commercial.recover",filter:{allMatching,q,country},items:allMatching?null:selection.map(x=>({id:x.id,version:x.version}))});
   setRecovery(r);setSelection([]);setAllMatching(false);setPreviewed(false);
  }catch(e){setError(e)}finally{setBusy(false)}
 }
 const [allMatching,setAllMatching]=useState(false),[jobId,setJobId]=useState(""),[previewJobId,setPreviewJobId]=useState(""),[job,setJob]=useState<Data>({}),[jobs,setJobs]=useState<Data[]>([]),[resultPage,setResultPage]=useState(1),[jobHistory,setJobHistory]=useState(false);
 const activeJob=job.state==="queued"||job.state==="running";
 useEffect(()=>{
   if(!jobId)return;
   const c=new AbortController();
   let timer:ReturnType<typeof setTimeout>;
   const poll=async()=>{try{
    const r=await read("commercial_job_r24",{id:jobId,page:resultPage},c.signal);
    if(c.signal.aborted)return;
    const j=record(r.job);setJob(j);setResults(entries(r.rows).map(x=>({...record(x.result),id:x.vacancy_id,status:x.state})));
    const complete=["completed","completed_with_errors","cancelled"].includes(text(j.state));
    setProgress({done:Number(j.done||0)+Number(j.failed||0)+Number(j.cancelled||0),total:Number(j.total||0)});
    if(!complete)timer=setTimeout(()=>void poll(),2500);
    else{setRev(v=>v+1);if(j.action==="preview"&&j.state!=="cancelled"){setPreviewed(true);setPreviewJobId(text(j.id))}else{setSelection([]);setAllMatching(false)}}
   }catch(e){if(!c.signal.aborted){setError(e);timer=setTimeout(()=>void poll(),5000)}}};
   void poll();return()=>{c.abort();clearTimeout(timer)};
 },[jobId,resultPage]);
 async function jobControl(action:"commercial.job.cancel"|"commercial.job.retry"){setBusy(true);try{await command({action,id:jobId});setResultPage(1);const id=jobId;setJobId("");setJob({});setTimeout(()=>setJobId(id),0)}catch(e){setError(e)}finally{setBusy(false)}}
 async function loadJobs(){setBusy(true);try{const r=await read("commercial_jobs_r24");setJobs(entries(r.rows));setJobHistory(true)}catch(e){setError(e)}finally{setBusy(false)}}
 
 const [field,setField]=useState("settingId"),[value,setValue]=useState(""),[confirmed,setConfirmed]=useState(false),[remember,setRemember]=useState(false),[rules,setRules]=useState<Data[]>([]),[taxonomy,setTaxonomy]=useState<Data[]>([]),[rulePage,setRulePage]=useState(0);
 useEffect(()=>{const c=new AbortController();void read("taxonomy",{},c.signal).then(r=>setTaxonomy(entries(r.rows))).catch(e=>{if(!c.signal.aborted)setError(e)});return()=>c.abort()},[]);
 useEffect(()=>{setConfirmed(false)},[selection,allMatching,field,value]);
 async function loadRules(p=1){setBusy(true);try{const r=await read("commercial_rules_r24",{page:p});setRules(entries(r.rows));setRulePage(p)}catch(e){setError(e)}finally{setBusy(false)}}
 async function disableRule(r:Data){setBusy(true);try{await command({action:"commercial.rule.disable",id:r.id,version:r.version});const next=await read("commercial_rules_r24",{page:rulePage||1});setRules(entries(next.rows))}catch(e){setError(e)}finally{setBusy(false)}}
 useEffect(()=>{setPage(1);setSelection([]);setAllMatching(false);setResults([]);setPreviewed(false)},[q,country,size]);
 useEffect(()=>{
  const c=new AbortController();setLoading(true);
  void read("commercial_r24",{q,country,page,size},c.signal).then(r=>{if(!c.signal.aborted){setRows(entries(r.rows));setCount(Number(r.count||0));setError(undefined)}})
  .catch(e=>{if(!c.signal.aborted)setError(e)}).finally(()=>{if(!c.signal.aborted)setLoading(false)});
  return()=>c.abort();
 },[q,country,page,size,refresh,rev]);
 function toggle(r:Data){setAllMatching(false);setSelection(old=>old.some(x=>x.id===r.id)?old.filter(x=>x.id!==r.id):[...old,r]);setPreviewed(false)}
 function selectPage(){setAllMatching(false);setSelection(old=>[...old,...rows.filter(r=>!old.some(x=>x.id===r.id))]);setPreviewed(false)}
 async function selectAll(){setAllMatching(true);setSelection([]);setPreviewed(false)}
 async function run(action:Action,preview=false){
  if((!selection.length&&!allMatching)||busy||activeJob)return;
  if(action==="commercial.confirm"&&(!confirmed||!value.trim()))return;
  if(action==="commercial.publish"&&!window.confirm(t("Publish eligible selected vacancies?","Publier les offres éligibles sélectionnées ?","نشر الوظائف المؤهلة المحددة؟")))return;
  setBusy(true);setError(undefined);setResults([]);setPreviewed(false);
  try{
    const operation=preview?"preview":action.replace("commercial.","");
    const r=await command({action:"commercial.job.start",operation,field,value,confirmed:action==="commercial.publish"||confirmed,remember,filter:{allMatching,q,country,previewJobId:action==="commercial.reconcile"&&!preview?previewJobId:""},items:allMatching?null:selection.map(x=>({id:x.id,version:x.version,evidenceUrl:x.canonical_url}))});
    setJob({id:r.id,state:r.state,action:operation,total:r.total});setProgress({done:0,total:Number(r.total||0)});setResultPage(1);setJobId(text(r.id));
  }catch(e){setError(e)}finally{setBusy(false)}
 }
 const disabled=busy||loading||activeJob, selectedCount=allMatching?count:selection.length, pages=Math.max(1,Math.ceil(count/size));
 const missing=(r:Data,key:string)=>{const n=record(r.normalized),v=key==="country"?r.country:n[key];return !v||v==="unknown"||(key==="country"&&n.countryEvidence!=="source")||(Array.isArray(v)&&!v.length)};
 return <section className={css.root} aria-busy={busy||loading}>
  <header className={css.heading}><div><small>JOBKIX / R24 / ALL CHANNELS</small><h2>{t("Commercial reconciliation","Réconciliation commerciale","التسوية التجارية")}</h2><p>{t("Browser, API and imported vacancies · preserve confirmed fields","Offres web, API et importées · préserver les champs confirmés","وظائف الويب وواجهة API والاستيراد · الحفاظ على الحقول المؤكدة")}</p></div></header>
  <div className={css.tools}>
   <input placeholder={t("Search vacancy","Rechercher une offre","بحث عن وظيفة")} value={q} disabled={busy||activeJob} onChange={e=>setQ(e.target.value)}/>
   <input placeholder={t("Country ISO","Pays ISO","رمز البلد")} maxLength={2} value={country} disabled={busy||activeJob} onChange={e=>setCountry(e.target.value.toUpperCase())}/>
   <button disabled={disabled} onClick={()=>setRev(v=>v+1)}>{t("Refresh","Actualiser","تحديث")}</button>
  </div>
  <div className={css.bar}><strong>{selectedCount} / {count}</strong><button disabled={disabled} onClick={selectPage}>{t("Select page","Sélectionner la page","تحديد الصفحة")}</button><button disabled={disabled||!count} onClick={()=>void selectAll()}>{t("All matching","Tous les résultats","كل النتائج")}</button><button disabled={busy} onClick={()=>{setSelection([]);setAllMatching(false);setPreviewed(false)}}>{t("Clear","Effacer","مسح")}</button></div>
  {canEdit&&<div className={css.actions}>
   <button disabled={disabled||!selectedCount} onClick={()=>void recover()}>{t("Recover missing data","Récupérer les données manquantes","استعادة البيانات الناقصة")}</button>
   <button disabled={disabled||!selectedCount} onClick={()=>void run("commercial.reconcile",true)}>{t("Preview suggestions","Aperçu des suggestions","معاينة الاقتراحات")}</button>
   <button disabled={disabled||!selectedCount||!previewed} onClick={()=>void run("commercial.reconcile")}>{t("Apply missing fields","Compléter les champs","إكمال الحقول")}</button>
   <button disabled={disabled||!selectedCount} onClick={()=>void run("commercial.assess")}>{t("Check readiness","Évaluer les offres","تقييم الجاهزية")}</button>
   <button disabled={disabled||!selectedCount} onClick={()=>void run("commercial.undo")}>{t("Undo last correction","Annuler la dernière correction","إلغاء آخر تصحيح")}</button>
   <button className={css.primary} disabled={disabled||!selectedCount} onClick={()=>void run("commercial.publish")}>{t("Publish eligible","Publier les offres éligibles","نشر المؤهل")}</button>
  </div>}
  {canEdit&&<div className={css.tools}>
    <strong>{t("Group completion","Compléter un groupe","إكمال مجموعة")}</strong>
    <select aria-label="Field" disabled={busy} value={field} onChange={e=>{setField(e.target.value);setValue("")}}><option value="country">{t("Country","Pays","البلد")}</option><option value="settingId">{t("Sector / setting","Secteur / contexte","القطاع")}</option><option value="occupationId">{t("Occupation","Métier","المهنة")}</option></select>
    {field==="country"?<input aria-label="Country ISO" disabled={busy} maxLength={2} value={value} onChange={e=>setValue(e.target.value.toUpperCase())}/>:<select aria-label="Taxonomy value" disabled={busy} value={value} onChange={e=>setValue(e.target.value)}><option value="">—</option>{taxonomy.filter(r=>r.kind===(field==="settingId"?"setting":"occupation")&&r.status==="published").map(r=><option key={text(r.key)} value={text(r.key)}>{text(record(r.localized_names)[locale]||r.source_name_en||r.key)}</option>)}</select>}
    {field!=="country"&&<label><input type="checkbox" checked={remember} disabled={busy} onChange={e=>setRemember(e.target.checked)}/>{t("Remember source + exact title mapping","Mémoriser source + titre exact","حفظ المصدر والعنوان المطابق")}</label>}
    <label><input type="checkbox" disabled={busy||!selectedCount} checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>{t("Selected original offers support this value","Les offres originales sélectionnées justifient cette valeur","المصادر الأصلية المحددة تؤكد القيمة")}</label>
    <button disabled={disabled||!selectedCount||!confirmed||!value.trim()} onClick={()=>void run("commercial.confirm")}>{t("Fill selected missing fields","Compléter les champs sélectionnés","إكمال الحقول المحددة")}</button>
    <button disabled={busy} onClick={()=>void loadRules()}>{t("Saved mappings","Règles enregistrées","القواعد المحفوظة")}</button>
  </div>}
  {rulePage>0&&<div className={css.receipts}><h3>{t("Reusable mapping suggestions","Suggestions réutilisables","اقتراحات قابلة لإعادة الاستخدام")}</h3>{rules.map(r=><div key={text(r.id)}><b>{text(r.title_key)}</b><small>{text(r.field)} → {text(r.value)}</small>{canEdit&&<button disabled={busy} onClick={()=>void disableRule(r)}>{t("Disable","Désactiver","تعطيل")}</button>}</div>)}<button disabled={busy||rulePage<=1} onClick={()=>void loadRules(rulePage-1)}>‹</button><button disabled={busy||rules.length<50} onClick={()=>void loadRules(rulePage+1)}>›</button><button onClick={()=>setRulePage(0)}>{t("Close","Fermer","إغلاق")}</button></div>}
  <Notice error={error}/>
  {!!recovery.selected&&<div className={css.receipts}><strong>{t("Recovery queued","Récupération en file","الاستعادة في الطابور")} · {text(recovery.queued)}/{text(recovery.selected)}</strong>{entries(recovery.missions).map(m=><div key={text(m.id)}><small>{text(m.id)} · {text(m.count)}</small></div>)}{entries(recovery.failures).map((f,i)=><div key={i}><small>{text(f.reason)} · {text(f.count)}</small></div>)}</div>}
  <div className={css.bar}>
   <button disabled={busy} onClick={()=>void loadJobs()}>{t("Bulk job history","Historique des lots","سجل العمليات")}</button>
   {jobId&&<><strong>{text(job.state)} · {progress.done} / {progress.total}</strong><small>{t("Errors","Erreurs","أخطاء")}: {Number(job.failed||0)}</small>
   {activeJob&&<button disabled={busy} onClick={()=>void jobControl("commercial.job.cancel")}>{t("Cancel job","Annuler le lot","إلغاء العملية")}</button>}
   {job.state==="completed_with_errors"&&<button disabled={busy} onClick={()=>void jobControl("commercial.job.retry")}>{t("Retry unchanged failures","Relancer les échecs inchangés","إعادة المحاولة")}</button>}
   <button disabled={resultPage<=1} onClick={()=>setResultPage(p=>p-1)}>‹</button><button disabled={results.length<100} onClick={()=>setResultPage(p=>p+1)}>›</button></>}
  </div>
  {jobHistory&&<div className={css.receipts}>{jobs.map(j=><div key={text(j.id)}><b>{text(j.action)}</b><small>{text(j.state)} · {text(j.done)}/{text(j.total)}</small><button disabled={activeJob} onClick={()=>{setJob(j);setJobId(text(j.id));setResultPage(1);setJobHistory(false)}}>{t("Open","Ouvrir","فتح")}</button></div>)}<button onClick={()=>setJobHistory(false)}>{t("Close","Fermer","إغلاق")}</button></div>}
  <div className={css.table} data-compact="true"><table><thead><tr><th/><th>{t("Vacancy","Offre","الوظيفة")}</th><th>{t("Country","Pays","البلد")}</th><th>{t("Missing fields","Champs manquants","الحقول الناقصة")}</th><th>{t("Publication readiness","Prêt à publier","جاهزية النشر")}</th></tr></thead>
  <tbody>{rows.map(r=><tr key={text(r.id)}><td><input aria-label={text(r.title)} type="checkbox" disabled={busy||activeJob||allMatching} checked={allMatching||selection.some(x=>x.id===r.id)} onChange={()=>toggle(r)}/></td><td><b>{text(r.title)}</b><small>{text(r.company)}</small><a href={text(r.canonical_url)} target="_blank" rel="noopener noreferrer nofollow">{t("Original","Original","الأصل")}</a></td><td>{text(r.country)||"—"}</td><td>{["applicationUrl","country","settingId","occupationId","duties","requirements"].filter(k=>missing(r,k)).join(" · ")||"—"}</td><td>{record(r.assessment).eligible===true?t("Ready","Prête","جاهزة"):t("Needs recovery","À compléter","تحتاج استكمال")}<small>{Array.isArray(record(r.assessment).reasons)?(record(r.assessment).reasons as unknown[]).map(text).join(" · "):""}</small></td></tr>)}</tbody></table></div>
  <footer className={css.bar}><span>{page}/{pages}</span><select value={size} disabled={busy} onChange={e=>setSize(Number(e.target.value))}>{[50,100,500,1000].map(n=><option key={n}>{n}</option>)}</select><button disabled={disabled||page<=1} onClick={()=>setPage(p=>p-1)}>‹</button><button disabled={disabled||page>=pages} onClick={()=>setPage(p=>p+1)}>›</button></footer>
  {!!results.length&&<section className={css.receipts}><h3>{t("Results","Résultats","النتائج")} · {results.length}</h3>{results.map((r,i)=><div key={i}><b>{text(r.title)}</b><small>{text(r.status)} · {text(r.message)} {JSON.stringify({patch:r.patch,country:r.country,rules:r.ruleSuggestions,reasons:r.reasons||record(r.assessment).reasons,issues:r.issues})}</small></div>)}</section>}
 </section>
}
