"use client";
import {useState,useMemo} from "react";
import {Play,Search,Globe2,Plus} from "lucide-react";
import {LIBRARY_R29} from "../../supply/robot/library-r29";
import type {Data} from "../../supply/robot/contracts";
import {copy,command,text,entries} from "./api";
import {Modal,Notice,Status,Field,css} from "./shared";
export function IntelligentLauncherR29({locale,sources,recipes,onClose,onChanged,onMission,onAdvanced}:{locale:string;sources:Data[];recipes:Data[];onClose:()=>void;onChanged:()=>void;onMission:(id:string)=>void;onAdvanced:()=>void}){
 const t=(en:string,fr:string,ar:string)=>copy(locale,en,fr,ar);
 const [choice,setChoice]=useState("auto"),[mode,setMode]=useState("existing"),[url,setUrl]=useState(""),[query,setQuery]=useState(""),[ids,setIds]=useState<string[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState<unknown>(),[results,setResults]=useState<Data[]>([]);
 const available=useMemo(()=>sources.filter(s=>s.kind==="browser"&&!s.archived_at&&s.approved===true&&s.enabled===true),[sources]);
 const filtered=available.filter(s=>[s.name,s.endpoint,s.country].some(v=>text(v).toLowerCase().includes(query.toLowerCase())));
 const strategy=LIBRARY_R29.find(x=>x.id===choice);
 const selected=mode==="existing"?ids:[]; const newUrl=mode==="new"?url.trim():"";
 const valid=mode==="existing"?ids.length>0:!!newUrl&&strategy?.mode==="discovery";
 async function run(){
  if(busy||!valid)return;
  setBusy(true);setError(undefined);setResults([]);
  try{
   const out:Data[]=[];
   const chunks=mode==="new"?[[]]:Array.from({length:Math.ceil(selected.length/4)},(_,i)=>selected.slice(i*4,i*4+4));
   for(const chunk of chunks){
    try{const r=await command({action:"library.launch.r29",strategy:choice,sourceIds:chunk,urls:newUrl?[newUrl]:[],publicCollection:mode==="new"});out.push(...entries(r.outcomes))}
    catch(e){out.push(...(chunk.length?chunk:[newUrl]).map(id=>({id,name:sources.find(s=>s.id===id)?.name||id,status:"blocked",code:e instanceof Error?e.message:"LAUNCH_FAILED"})))}
    setResults([...out]);
   }
   onChanged();
  }catch(e){setError(e)}finally{setBusy(false)}
 }
 return <Modal wide title={t("Intelligent mission launcher","Lanceur de missions intelligent","مشغل المهام الذكي")} subtitle={t("Choose a strategy and connect sources. Native workers handle the rest.","Choisissez une stratégie et connectez les sources. Les workers gèrent la suite.","اختر استراتيجية واربط المصادر. يتولى العامل بقية التنفيذ.")} onClose={()=>{if(!busy)onClose()}} footer={<><button className={css.secondary} disabled={busy} onClick={onAdvanced}>{t("Advanced settings","Réglages avancés","إعدادات متقدمة")}</button><span style={{marginInlineEnd:"auto"}}>{mode==="existing"?ids.length:t("1 website","1 site","موقع واحد")}</span><button className={css.primary} disabled={busy||!valid} onClick={()=>void run()}><Play size={14}/>{busy?t("Queuing…","Mise en file…","جارٍ الإدراج…"):t("Launch mission","Lancer la mission","بدء المهمة")}</button></>}>
 <Notice error={error}/>
 <div className={css.form}>
 <Field label={t("Preinstalled intelligence · 36 strategies","Intelligence préinstallée · 36 stratégies","ذكاء مثبت مسبقاً · 36 استراتيجية")} span>
 <select disabled={busy} value={choice} onChange={e=>setChoice(e.target.value)}>
 {(["universal","technology","commercial"] as const).map(f=><optgroup key={f} label={f==="universal"?t("Universal","Universel","شامل"):f==="technology"?t("Recruitment technology","Technologies de recrutement","تقنيات التوظيف"):t("Commercial profiles","Profils commerciaux","ملفات تجارية")}>{LIBRARY_R29.filter(x=>x.family===f).map(x=><option value={x.id} key={x.id}>{t(x.en,x.fr,x.ar)}{x.mode==="saved"?" · "+t("saved recipe","recette existante","وصفة محفوظة"):""}</option>)}</optgroup>)}
 <optgroup label={t("Existing saved recipes","Recettes existantes","الوصفات المحفوظة")}>{recipes.filter(r=>!r.archived).map(r=><option key={text(r.id)} value={"recipe:"+text(r.id)}>{text(r.name)}</option>)}</optgroup></select></Field>
 <div className={css.tabs}><button disabled={busy} aria-selected={mode==="existing"} onClick={()=>setMode("existing")}><Globe2 size={13}/>{t("Existing sources","Sources existantes","مصادر موجودة")}</button><button disabled={busy} aria-selected={mode==="new"} onClick={()=>setMode("new")}><Plus size={13}/>{t("New website","Nouveau site","موقع جديد")}</button></div>
 {mode==="new"?<><Field label={t("Website URL","URL du site","رابط الموقع")} span><input type="url" disabled={busy} placeholder="https://example.com/careers" value={url} onChange={e=>setUrl(e.target.value)}/></Field><p className={css.muted}>{t("Launch authorizes permitted public collection only. New sources do not acquire republication rights. Known source restrictions remain unchanged.","Le lancement autorise uniquement la collecte publique permise. Aucun droit de republication n’est accordé. Les restrictions existantes sont conservées.","يصرّح التشغيل بالجمع العام المسموح فقط، ولا يمنح حقوق إعادة النشر. تبقى القيود السابقة.")}</p></>:<>
 <Field label={t("Find sources","Rechercher des sources","البحث عن المصادر")} span><input disabled={busy} value={query} onChange={e=>setQuery(e.target.value)} placeholder={t("Name, country, domain","Nom, pays, domaine","الاسم أو البلد أو النطاق")}/></Field>
 <div className={css.row}><Search size={13}/><button className={css.mini} disabled={busy} onClick={()=>setIds([...new Set([...ids,...filtered.map(s=>text(s.id))])])}>{t("Select matching","Sélectionner les résultats","تحديد النتائج")} · {filtered.length}</button><button className={css.mini} disabled={busy} onClick={()=>setIds([])}>{t("Clear","Effacer","مسح")}</button></div>
 <div className={css.preview} style={{maxHeight:260,overflow:"auto"}}>{filtered.map(s=><label key={text(s.id)} className={css.row}><input type="checkbox" checked={ids.includes(text(s.id))} disabled={busy} onChange={e=>setIds(old=>e.target.checked?[...old,text(s.id)]:old.filter(x=>x!==s.id))}/><strong>{text(s.name)}</strong><span className={css.muted}>{text(s.country)} · {text(s.endpoint)}</span></label>)}</div></>}
 <p className={css.muted}>{t("Uses saved global execution limits, real observations and native checkpoints. Technology and commercial profiles use native discovery until site-specific evidence is available. Interactive strategies reuse compatible saved recipes.","Utilise les limites globales, observations réelles et points de reprise natifs. Les profils utilisent la découverte native jusqu’à preuve spécifique au site. Les stratégies interactives réutilisent les recettes compatibles.","يستخدم الحدود العامة والملاحظات الحقيقية ونقاط الاستئناف. تستخدم الملفات الاكتشاف الأصلي حتى توفر أدلة خاصة بالموقع. تعيد الاستراتيجيات التفاعلية استخدام الوصفات المتوافقة.")}</p>
 </div>
 {results.length>0&&<div className={css.preview}><strong>{t("Launch receipts","Résultats du lancement","إيصالات التشغيل")} · {results.length}</strong>{results.map((r,i)=><div key={i} className={css.row}><Status value={r.status}/><span>{text(r.name||r.id)} · {text(r.code)}</span>{!!r.missionId&&<button className={css.mini} onClick={()=>onMission(text(r.missionId))}>{t("Monitor","Suivre","متابعة")}</button>}{entries(r.missionIds).map(m=><button key={text(m.id)} className={css.mini} onClick={()=>onMission(text(m.id))}>{t("Recovery","Reprise","استعادة")} · {text(m.count)}</button>)}</div>)}</div>}
 </Modal>
}
