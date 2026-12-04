"use client";
import {useEffect,useState,useRef} from "react";
import {Activity,Archive,ArrowRight,Check,CheckSquare,Download,Eye,Filter,Globe2,RefreshCw,Search,Send,ShieldCheck,X} from "lucide-react";
import {record,type Data} from "../../supply/robot/contracts";
import {read,command,text,number,copy,entries} from "./api";
import {Notice,Modal,Status,Busy} from "./shared";
import css from "./operations-r3.module.css";

const states=["verification","new","ready","needs_review","approved","published","rejected","withdrawn","archived"];
const labels:Record<string,string>={verification:"Vérification",new:"Nouveau",ready:"Prêt",needs_review:"À réviser",approved:"Approuvé",published:"Publié",rejected:"Refusé",withdrawn:"Retiré",archived:"Archivé"};
const english:Record<string,string>={verification:"Verification",new:"New",ready:"Ready",needs_review:"In review",approved:"Approved",published:"Published",rejected:"Rejected",withdrawn:"Withdrawn",archived:"Archived"};
type Operation="dispatch"|"approve"|"reject"|"review"|"withdraw"|"archive"|"restore"|"promote"|"assess"|"prepare";
export function RobotResultsR3({locale,canEdit,missionId,onClearMission,initialState,onOpen,refresh}:{locale:string;canEdit:boolean;missionId?:string;onClearMission:()=>void;initialState:string;onOpen:(id:string)=>void;refresh:number}){
 const t=(en:string,fr:string,ar:string)=>copy(locale,en,fr,ar);
 const label=(key:string)=>locale==="fr"?labels[key]||key:english[key]||key;
 const [state,setState]=useState(initialState),[q,setQ]=useState(""),[country,setCountry]=useState(""),[occupation,setOccupation]=useState(""),[since,setSince]=useState(""),[source,setSource]=useState("");
 const [size,setSize]=useState(50),[page,setPage]=useState(1),[data,setData]=useState<Data>({}),[counts,setCounts]=useState<Data>({}),[sources,setSources]=useState<Data[]>([]),[countries,setCountries]=useState<Data[]>([]),[occupations,setOccupations]=useState<Data[]>([]);
 const [selected,setSelected]=useState<Data[]>([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState<unknown>(),[outcomes,setOutcomes]=useState<Data[]>([]),[inspection,setInspection]=useState<Data|null>(null),[confirm,setConfirm]=useState<Operation|null>(null),[revision,setRevision]=useState(0);
 const [compact,setCompact]=useState(true),[showFields,setShowFields]=useState(true);
 const [bulkEdit,setBulkEdit]=useState(false),[editField,setEditField]=useState("workSchedule"),[editValue,setEditValue]=useState(""),[fillMissing,setFillMissing]=useState(true),[editConfirmed,setEditConfirmed]=useState(false);
 const generation=useRef(0);
 const filter={missionId,sourceId:source,country,occupation,since:since?since+"T00:00:00Z":"",state,q,size};
 const rows=entries(data.rows),total=Number(data.count||0),pages=Math.max(1,Math.ceil(total/size));
 useEffect(()=>{setState(initialState);setPage(1);setSelected([])},[initialState,missionId]);
 useEffect(()=>{setPage(1);setSelected([])},[q,country,occupation,since,source,state,size]);
 useEffect(()=>{const c=new AbortController();void read("result_facets_r3",{},c.signal).then(r=>{setSources(entries(r.sources));setCountries(entries(r.countries));setOccupations(entries(r.occupations))}).catch(e=>{if(!c.signal.aborted)setError(e)});return()=>c.abort()},[]);
 useEffect(()=>{
 const gen=++generation.current,c=new AbortController();setLoading(true);
 const timer=setTimeout(()=>{void Promise.all([read("results_r3",{...filter,page},c.signal),read("result_summary_r3",{...filter,state:""},c.signal)]).then(([r,s])=>{if(gen!==generation.current)return;setData(r);setCounts(record(s.counts));setError(undefined)}).catch(e=>{if(!c.signal.aborted&&gen===generation.current)setError(e)}).finally(()=>{if(gen===generation.current)setLoading(false)})},180);
 return()=>{clearTimeout(timer);c.abort()};
 },[missionId,source,country,occupation,since,state,q,size,page,refresh,revision]);
 function toggle(r:Data){setSelected(old=>old.some(x=>x.id===r.id)?old.filter(x=>x.id!==r.id):[...old,r])}
 function selectPage(){setSelected(old=>rows.every(r=>old.some(x=>x.id===r.id))?old.filter(x=>!rows.some(r=>r.id===x.id)):[...old,...rows.filter(r=>!old.some(x=>x.id===r.id))])}
 async function selectMatching(){
 if(total>1000){setError(new Error(t("Narrow the filter to 1,000 results per operation.","Affinez les filtres à 1 000 résultats par opération.","قلل النتائج إلى 1000 لكل عملية.")));return}
 setBusy(true);setError(undefined);
 try{const all=await read("results_r3",{...filter,page:1,size:1000});setSelected(entries(all.rows))}catch(e){setError(e)}finally{setBusy(false)}
 }
 function exportRows(){
 const target=selected.length?selected:rows,keys=["id","mission_id","source_name","title","company","country","city","state","quality_score","canonical_url","observed_at"];
 const cell=(v:unknown)=>{let s=text(v);if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 const csv=[keys.join(","),...target.map(r=>keys.map(k=>cell(r[k])).join(","))].join("\r\n");
 const u=URL.createObjectURL(new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=u;a.download="jobkix-robot-results.csv";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
 }
 async function run(op:Operation,targets:Data[]){
 setConfirm(null);setBusy(true);setError(undefined);setOutcomes([]);
 const done:Data[]=[],seen=new Set<string>(),unique:Data[]=[];
 for(const r of targets){
  const id=text(r.vacancy_id||r.id);
  if(seen.has(id)&&!["archive","restore"].includes(op)){done.push({id:r.id,title:r.title,status:"duplicate",message:"Canonical vacancy already selected"});continue}
  seen.add(id);unique.push(r);
 }
 for(let offset=0;offset<unique.length;offset+=20){
  const chunk=unique.slice(offset,offset+20);
  try{
   const batch=await command({action:"result.batch",operation:op,items:chunk.map(r=>({id:r.id,resultVersion:r.result_version,vacancyId:r.vacancy_id,vacancyVersion:r.vacancy_version}))});
   for(const row of entries(batch.outcomes))done.push({...row,title:chunk.find(r=>r.id===row.id)?.title||row.id});
  }catch(e){for(const r of chunk)done.push({id:r.id,title:r.title,status:"blocked",message:e instanceof Error?e.message:text(e)})}
  setOutcomes([...done]);
 }
 setBusy(false);setSelected([]);setRevision(v=>v+1);
 }
 async function open(r:Data){
 if(r.vacancy_id){onOpen(text(r.vacancy_id));return}
 try{const result=await read("result_r3",{id:r.id});setInspection(record(result.record))}catch(e){setError(e)}
 }
 async function promoteInspection(){
  const target=inspection;
  if(!target||!canEdit||busy)return;
  setBusy(true);
  setError(undefined);
  try {
   const result=await command({action:"result.promote",id:target.id,version:target.result_version});
   setInspection(null);
   setRevision(v=>v+1);
   onOpen(text(result.id));
  } catch(error) {
   setError(error);
  } finally {
   setBusy(false);
  }
 }
 async function applyBulkEdit(){
  setBulkEdit(false);setBusy(true);setOutcomes([]);setError(undefined);
  const targets=selected,done:Data[]=[],seen=new Set<string>();
  for(const r of targets){
   try{
    let id=text(r.vacancy_id),version=Number(r.vacancy_version);
    if(!id){const promoted=await command({action:"result.promote",id:r.id,version:r.result_version});id=text(promoted.id)}
    if(seen.has(id)){done.push({id:r.id,title:r.title,status:"duplicate"});continue}
    seen.add(id);
    const current=record((await read("offer",{id})).record),normalized=record(current.normalized);
    if(r.vacancy_id&&version!==Number(current.version))throw new Error("VERSION_CONFLICT");
    version=Number(current.version);
    const value=current[editField]??normalized[editField];
    if(fillMissing&&value!==undefined&&value!==null&&value!==""&&value!=="unknown"){done.push({id:r.id,title:r.title,status:"skipped",message:"Field already set"});continue}
    await command({action:"offer.prepare",id,version,fields:{[editField]:editValue},confirmed:true,evidenceUrl:current.canonical_url});
    done.push({id:r.id,title:r.title,status:"ok"});
   }catch(e){done.push({id:r.id,title:r.title,status:"blocked",message:e instanceof Error?e.message:text(e)})}
   finally{setOutcomes([...done])}
  }
  setBusy(false);setSelected([]);setRevision(v=>v+1);
 }
 const all=Object.values(counts).reduce<number>((sum,v)=>sum+Number(v||0),0);
 const kpis: [string,string,unknown][]=[["",t("All results","Tous les résultats","كل النتائج"),all-Number(counts.archived||0)],["verification",t("Verification","Vérification","التحقق"),counts.verification],["needs_review",t("Review","À réviser","للمراجعة"),counts.needs_review],["approved",t("Approved","Approuvées","معتمدة"),counts.approved],["published",t("Published","Publiées","منشورة"),counts.published],["rejected",t("Rejected","Refusées","مرفوضة"),counts.rejected],["archived",t("Archived","Archivées","مؤرشفة"),counts.archived]];
 const actionNames:Record<Operation,string>={dispatch:t("Send to storefront","Envoyer vers les vitrines","إرسال إلى الواجهات"),approve:t("Approve","Approuver","اعتماد"),reject:t("Reject","Refuser","رفض"),review:t("Return to review","Retour en révision","إعادة للمراجعة"),withdraw:t("Withdraw","Retirer","سحب"),archive:t("Archive","Archiver","أرشفة"),restore:t("Restore","Restaurer","استعادة"),promote:t("Retain for review","Vers la révision","نقل للمراجعة"),assess:t("Assess readiness","Évaluer","تقييم"),prepare:t("Auto prepare","Préparer automatiquement","إعداد تلقائي")};
 return <section className={css.root} aria-busy={loading||busy}>
 <header className={css.heading}><div><small>JOBKIX / ROBOT ONLY / R3</small><h2>{t("Robot operations & approval","Opérations et validation robot","عمليات واعتماد الروبوت")}</h2><p>{t("One inventory · native storefront dispatch · optional individual editing","Inventaire unique · diffusion native · édition individuelle facultative","مخزون موحد · نشر أصلي · تحرير اختياري")}</p></div><button onClick={()=>setRevision(v=>v+1)} disabled={busy}><RefreshCw size={14}/>{t("Refresh","Actualiser","تحديث")}</button></header>
 {missionId&&<div className={css.context}><Activity size={15}/><b>{t("Mission results","Résultats de mission","نتائج المهمة")}</b><bdi>{missionId}</bdi><button onClick={onClearMission}><X size={12}/>{t("All missions","Toutes les missions","كل المهام")}</button></div>}
 <div className={css.kpis}>{kpis.map(([key,title,count])=><button key={String(key)} aria-pressed={state===key} onClick={()=>setState(String(key))} disabled={busy}><span>{title}</span><strong>{number(count)}</strong><ArrowRight size={12}/></button>)}</div>
 <div className={css.tools}><label className={css.search}><Search size={14}/><input placeholder={t("Search title","Rechercher un titre","بحث عن عنوان")} value={q} onChange={e=>setQ(e.target.value)} disabled={busy}/></label>
 <select aria-label="Source" value={source} onChange={e=>setSource(e.target.value)} disabled={busy}><option value="">{t("All sources","Toutes les sources","كل المصادر")}</option>{sources.map(r=><option key={text(r.source_id)} value={text(r.source_id)}>{text(r.source_name)}</option>)}</select>
 <select aria-label="Status" value={state} onChange={e=>setState(e.target.value)} disabled={busy}><option value="">{t("All statuses","Tous les états","كل الحالات")}</option><option value="review">{t("Review queue","File de révision","قائمة المراجعة")}</option>{states.map(x=><option key={x} value={x}>{label(x)}</option>)}</select>
 <select aria-label="Country" value={country} onChange={e=>setCountry(e.target.value)} disabled={busy}><option value="">{t("All countries","Tous pays","كل البلدان")}</option>{countries.map(r=><option key={text(r.country)}>{text(r.country)}</option>)}</select>
 <select aria-label="Occupation" value={occupation} onChange={e=>setOccupation(e.target.value)} disabled={busy}><option value="">{t("All occupations","Tous métiers","كل المهن")}</option>{occupations.map(r=><option key={text(r.key)} value={text(r.key)}>{text(record(r.localized_names)[locale]||r.source_name_en||r.key)}</option>)}</select>
 <input type="date" aria-label="Observed since" value={since} onChange={e=>setSince(e.target.value)} disabled={busy}/>
 <button onClick={()=>{setQ("");setSource("");setCountry("");setOccupation("");setSince("");setState("")}} disabled={busy}><Filter size={13}/>{t("Reset","Réinitialiser","إعادة ضبط")}</button></div>
 <div className={css.bar}><button onClick={selectPage} disabled={busy||loading||!rows.length}><CheckSquare size={13}/>{t("Page","Page","صفحة")}</button><button onClick={()=>void selectMatching()} disabled={busy||loading||!total}>{t("All matching","Tous les résultats","كل النتائج")}</button><strong>{number(selected.length)} / {number(total)}</strong><button onClick={()=>setSelected([])} disabled={busy||loading||!selected.length}><X size={12}/></button><span className={css.spacer}/>
 <button onClick={exportRows} disabled={!rows.length||busy}><Download size={13}/> CSV</button><button onClick={()=>setCompact(v=>!v)}>{compact?t("Comfort","Confort","مريح"):t("Compact","Compact","مضغوط")}</button><button onClick={()=>setShowFields(v=>!v)}><Eye size={13}/>{t("Columns","Colonnes","أعمدة")}</button></div>
 {canEdit&&<div className={css.actions}><button className={css.primary} disabled={busy||loading||!selected.length} onClick={()=>setConfirm("dispatch")}><Send size={14}/>{actionNames.dispatch}</button>{(["prepare","promote","assess","approve","reject","review","withdraw","archive","restore"] as Operation[]).map(op=><button key={op} disabled={busy||loading||!selected.length} onClick={()=>op==="assess"?void run(op,selected):setConfirm(op)}>{actionNames[op]}</button>)}<button disabled={busy||loading||!selected.length} onClick={()=>{setBulkEdit(true);setEditValue("");setEditConfirmed(false)}}>{t("Bulk edit","Édition groupée","تحرير جماعي")}</button></div>}
 <Notice error={error}/>
 {loading&&<Busy/>}
 <div className={css.table} data-compact={compact}><table><thead><tr><th><input type="checkbox" aria-label="Select page" checked={!!rows.length&&rows.every(r=>selected.some(x=>x.id===r.id))} onChange={selectPage} disabled={busy||loading}/></th><th>{t("Opportunity / source","Offre / source","الفرصة / المصدر")}</th><th>{t("Market","Marché","السوق")}</th><th>{t("Status","État","الحالة")}</th>{showFields&&<><th>{t("Quality","Qualité","الجودة")}</th><th>{t("Observation","Observation","الملاحظة")}</th><th>{t("Rights","Droits","الحقوق")}</th></>}<th>Studio</th></tr></thead><tbody>{rows.map(r=><tr key={text(r.id)}><td><input type="checkbox" aria-label={text(r.title)} checked={selected.some(x=>x.id===r.id)} onChange={()=>toggle(r)} disabled={busy||loading}/></td><td><button className={css.titleLink} onClick={()=>void open(r)}>{text(r.title)}</button><small>{text(r.company)} · {text(r.source_name)} · {r.verification===true?t("Verification","Vérification","تحقق"):t("Production","Production","إنتاج")}</small></td><td><bdi>{text(r.country)||"—"}</bdi><small>{text(r.city)}</small></td><td><Status value={r.state}/></td>{showFields&&<><td><bdi>{number(r.quality_score)}/100</bdi></td><td><bdi>{text(r.observed_at).slice(0,16).replace("T"," ")}</bdi></td><td>{text(r.publication_mode)}</td></>}<td><button onClick={()=>void open(r)}><ArrowRight size={12}/>360</button></td></tr>)}</tbody></table>{!loading&&!rows.length&&<p className={css.empty}>{t("No retained robot results for these filters.","Aucun résultat robot conservé pour ces filtres.","لا نتائج محفوظة لهذه المرشحات.")}</p>}</div>
 <footer className={css.bar}><span>{number(total)} · {page}/{pages}</span><span className={css.spacer}/><select value={size} onChange={e=>setSize(Number(e.target.value))} disabled={busy}>{[25,50,100,250,500,1000].map(n=><option key={n}>{n}</option>)}</select><button disabled={page<=1||busy||loading} onClick={()=>setPage(v=>v-1)}>‹</button><button disabled={page>=pages||busy||loading} onClick={()=>setPage(v=>v+1)}>›</button></footer>
 {!!outcomes.length&&<section className={css.receipts}><h3>{t("Operation results","Résultats de l’opération","نتائج العملية")} · {outcomes.length} · {outcomes.filter(x=>x.status==="ok"||x.status==="ready").length} OK</h3>{outcomes.map((r,i)=><div key={i}><Status value={r.status}/><b>{text(r.title)}</b><small>{text(r.message)}</small></div>)}</section>}
 {bulkEdit&&<Modal title={t("Bulk editorial fields","Champs éditoriaux groupés","حقول تحرير جماعية")} subtitle={number(selected.length)+" "+t("selected","sélectionnés","محددة")} onClose={()=>setBulkEdit(false)} footer={<><button onClick={()=>setBulkEdit(false)}>{t("Cancel","Annuler","إلغاء")}</button><button className={css.primary} disabled={!editConfirmed||!editValue.trim()} onClick={()=>void applyBulkEdit()}>{t("Apply to selection","Appliquer à la sélection","تطبيق على المحدد")}</button></>}><div className={css.tools}><label>{t("Field","Champ","الحقل")} <select value={editField} onChange={e=>{setEditField(e.target.value);setEditValue("");setEditConfirmed(false)}}>{["country","city","region","settingId","occupationId","workSchedule","contractType","sponsorship","relocation","workLocation","originalLocale"].map(k=><option key={k}>{k}</option>)}</select></label><label>{t("Value","Valeur","القيمة")} <input value={editValue} onChange={e=>{setEditValue(e.target.value);setEditConfirmed(false)}}/></label><label><input type="checkbox" checked={fillMissing} onChange={e=>setFillMissing(e.target.checked)}/> {t("Fill missing only","Compléter les champs vides","ملء الحقول الناقصة فقط")}</label><label><input type="checkbox" checked={editConfirmed} onChange={e=>setEditConfirmed(e.target.checked)}/> {t("I checked the information against each original source.","J’ai vérifié ces informations sur chaque source originale.","تحققت من المعلومات في كل مصدر أصلي.")}</label></div></Modal>}
 {confirm&&<Modal title={actionNames[confirm]} subtitle={number(selected.length)+" "+t("selected records","enregistrements sélectionnés","سجلات محددة")} onClose={()=>setConfirm(null)} footer={<><button onClick={()=>setConfirm(null)}>{t("Cancel","Annuler","إلغاء")}</button><button className={css.primary} onClick={()=>void run(confirm,selected)}><Check size={14}/>{t("Confirm operation","Confirmer l’opération","تأكيد العملية")}</button></>}><p>{confirm==="dispatch"?t("Eligible revisions will be approved and published. Exceptions remain private, with individual receipts.","Les versions éligibles seront approuvées et publiées. Les exceptions restent privées avec un résultat individuel.","تنشر النسخ المؤهلة وتبقى الاستثناءات خاصة."):t("Apply this operation to the exact selected revisions.","Appliquer cette opération aux versions sélectionnées.","تطبيق العملية على النسخ المحددة.")}</p></Modal>}
 {inspection&&<Modal wide title={text(inspection.title)} subtitle={text(inspection.source_name)+" · "+text(inspection.mission_id)} onClose={()=>setInspection(null)} footer={canEdit?<button className={css.primary} disabled={busy} onClick={()=>void promoteInspection()}>{t("Open editorial studio","Ouvrir le studio éditorial","فتح استوديو التحرير")}</button>:undefined}><Notice error={error}/><div className={css.raw}><p>{text(record(inspection.payload).description)}</p><a href={text(inspection.canonical_url)} target="_blank" rel="noopener noreferrer nofollow">{t("Original offer","Offre originale","الوظيفة الأصلية")}</a><details><summary>{t("Captured source payload","Données source collectées","البيانات الملتقطة")}</summary><pre>{JSON.stringify(inspection.payload,null,2)}</pre></details></div></Modal>}
 </section>
}
