"use client";
import {useEffect,useRef,useState} from "react";
import {readBDRules,startBDRules,stopBDRules} from "@/angelcare-marketplace/bd-network/rule-actions";
import {defaultFilter,defaultFormula,validFormula,formulaLabel,durationLabel,isActiveRule,ruleProgress,type BDRuleFilter,type BDRuleFormula,type BDRuleGroup,type BDRulePage,type BDRuleScope,type BDRuleSelector,type BDRuleState,type BDRuleRow} from "@/angelcare-marketplace/bd-network/rules";
import type {BDKey,BDKind} from "@/angelcare-marketplace/bd-network/contract";
import css from "./workspace.module.css";
const labels:Record<BDKind,string>={product:"Produits",service:"Services",academy:"Academy",b2b:"Solutions B2B"};
const states:Record<BDRuleState,string>={unconfigured:"Sans règle",running:"Actif",waiting_reference:"En attente de référence",waiting_entity:"Hors catalogue",waiting_positive_base:"Base zéro",stopped:"Arrêté",expired:"Terminé",limit:"Limite numérique"};
const fmt=(n:number)=>n.toLocaleString("fr-FR");
const stamp=(v:string|null|undefined)=>v?new Intl.DateTimeFormat("fr-FR",{dateStyle:"short",timeStyle:"medium",timeZone:"UTC"}).format(new Date(v)):"—";
const k=(r:BDRuleRow)=>r.kind+":"+r.entity_id;
type DraftGroup={group:BDRuleGroup;count:number};
export default function RuleWorkspace({scope}:{scope:BDRuleScope}){
 const [filter,setFilter]=useState<BDRuleFilter>(defaultFilter),[page,setPage]=useState(0),[size,setSize]=useState(100),[data,setData]=useState<BDRulePage|null>(null),[refresh,setRefresh]=useState(0),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[loadError,setLoadError]=useState(""),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [keys,setKeys]=useState<Map<string,BDKey>>(new Map()),[all,setAll]=useState<{selector:BDRuleSelector;count:number}|null>(null),[formula,setFormula]=useState<BDRuleFormula>(defaultFormula),[drafts,setDrafts]=useState<DraftGroup[]>([]),[custom,setCustom]=useState("");
 const retry=useRef<{fingerprint:string;id:string}|null>(null);
 useEffect(()=>{
  let live=true;let timer:ReturnType<typeof setTimeout>;
  async function poll(){
   try{const v=await readBDRules(scope,filter,page,size);if(live){setData(v);setLoadError("");setLoading(false);if(page>0&&page*size>=v.total)setPage(Math.max(0,Math.ceil(v.total/size)-1));}}
   catch(e){if(live){setLoadError(e instanceof Error?e.message:"Moniteur indisponible.");setLoading(false);}}
   finally{if(live)timer=setTimeout(poll,5000);}
  }
  setLoading(true);void poll();return()=>{live=false;clearTimeout(timer);};
 },[scope,filter,page,size,refresh]);
 function changeFilter(v:Partial<BDRuleFilter>){setFilter(old=>({...old,...v}));setPage(0);setAll(null);setData(null);}
 const selection:BDRuleSelector|null=all?.selector||(keys.size?{type:"keys",keys:[...keys.values()]}:null);
 const count=all?(data?.total??all.count):keys.size;
 const clear=()=>{setAll(null);setKeys(new Map());};
 const pickPage=()=>{setAll(null);setKeys(old=>{const next=new Map(old);for(const r of data?.rows||[])next.set(k(r),{kind:r.kind,id:r.entity_id});return next;});};
 function toggle(r:BDRuleRow){setAll(null);setKeys(old=>{const next=new Map(old);if(next.has(k(r)))next.delete(k(r));else next.set(k(r),{kind:r.kind,id:r.entity_id});return next;});}
 const setF=(v:Partial<BDRuleFormula>)=>setFormula(old=>({...old,...v}));
 const currentFormula:BDRuleFormula={...formula,ends_at:formula.duration==="custom"&&custom&&Number.isFinite(Date.parse(custom))?new Date(custom).toISOString():null};
 function group():DraftGroup{if(!selection||!validFormula(currentFormula))throw Error("Sélection et formule positive valides requises.");return {group:{...currentFormula,selector:selection},count};}
 function stage(){try{const entry=group();setDrafts(old=>[...old,entry]);clear();setError("");}catch(e){setError(e instanceof Error?e.message:"Règle invalide.");}}
 async function run(operation:"start"|"stop"){
  if(busy)return;setBusy(true);setError("");setNotice("");
  try{
   const groups=operation==="start"?[...drafts.map(x=>x.group),...(selection?[group().group]:[])]:[];
   if(operation==="start"&&!groups.length)throw Error("Sélectionnez au moins une règle.");
   if(operation==="stop"&&!selection)throw Error("Sélectionnez les références à arrêter.");
   const payload=operation==="start"?groups:selection!;
   const fingerprint=JSON.stringify([scope,operation,payload]);
   const id=retry.current?.fingerprint===fingerprint?retry.current.id:crypto.randomUUID();retry.current={fingerprint,id};
   const result=operation==="start"?await startBDRules(scope,id,groups):await stopBDRules(scope,id,selection!);
   retry.current=null;
   if(operation==="start"){setDrafts([]);setNotice(fmt(result.started||0)+" règles démarrées · "+fmt(result.changed||0)+" références mises à jour immédiatement · "+fmt(result.waiting||0)+" non exécutées.");}
   else setNotice(fmt(result.stopped||0)+" règles arrêtées.");
   clear();setRefresh(v=>v+1);
  }catch(e){setError(e instanceof Error?e.message:"Commande non exécutée.");}
  finally{setBusy(false);}
 }
 const rows=data?.rows||[],pages=Math.max(1,Math.ceil((data?.total||0)/size)),h=data?.health,kpis=data?.kpis;
 const stale=!!loadError||!h?.healthy;
 return <section className={css.ruleRoot} aria-label={"Règles catalogue"}>
 <header className={css.ruleHead}><div><h2>{"Synchronisation · catalogue"}</h2><p>Références BD uniquement · aucune modification des ventes, vues, avis, prix ou stocks.</p></div><span className={css.ruleSignal} data-health={!stale}><i/>{!data?"Connexion…":stale?"Ordonnanceur à vérifier":"Ordonnanceur actif"}</span><small>Dernier cycle UTC : {stamp(h?.last_tick)} · {fmt(h?.last_changed||0)} actualisées</small><button type="button" disabled={busy} onClick={()=>setRefresh(v=>v+1)}>Actualiser</button></header>
 <div className={css.ruleKpis}>{[["Périmètre",kpis?.total],["Actives",kpis?.running],["En attente",kpis?.waiting],["Arrêtées / terminées",kpis?.stopped],["Synchronisations",kpis?.applied],["Créneaux manqués",kpis?.missed]].map(([label,n])=><div key={String(label)}><small>{label}</small><b>{typeof n==="number"?fmt(n):"—"}</b></div>)}</div>
 <div className={css.ruleBar}>{scope==="catalogue"?<div className={css.ruleTabs}>{(["all","product","service","academy","b2b"] as const).map(v=><button key={v} type="button" data-active={filter.kind===v} disabled={busy} onClick={()=>changeFilter({kind:v,category:"all"})}>{v==="all"?"Tout":labels[v]}</button>)}</div>:null}
 <input aria-label="Recherche" placeholder="Titre, famille, référence…" value={filter.q} disabled={busy} onChange={e=>changeFilter({q:e.target.value})}/>
 <select aria-label="Catégorie" value={filter.category} disabled={busy} onChange={e=>changeFilter({category:e.target.value})}><option value="all">Toutes familles</option>{data?.categories.map(c=><option key={c}>{c}</option>)}</select>
 <select aria-label="État" value={filter.state} disabled={busy} onChange={e=>changeFilter({state:e.target.value as BDRuleFilter["state"]})}><option value="all">Tous états</option>{Object.entries(states).map(([s,l])=><option key={s} value={s}>{l}</option>)}</select>
 </div>
 <div className={css.ruleBar}><button type="button" disabled={busy||loading||!rows.length} onClick={pickPage}>Sélectionner la page</button><button type="button" disabled={busy||loading||!data?.total} onClick={()=>{setKeys(new Map());setAll({selector:{type:"filter",...filter},count:data?.total||0});}}>Tous les résultats ({fmt(data?.total||0)})</button><button type="button" disabled={busy||!count} onClick={clear}>Vider</button><b>{fmt(count)} sélectionnées{all?" · filtre global":""}</b><small>La sélection explicite est conservée entre les pages. Un filtre global est résolu au démarrage.</small></div>
 <div className={css.ruleForm}>
 <label>Formule<select aria-label="Type de formule" value={formula.mode} disabled={busy} onChange={e=>setF({mode:e.target.value as BDRuleFormula["mode"]})}><option value="percent">Valeur existante + %</option><option value="fixed">Valeur existante + nombre</option></select></label>
 <label>{formula.mode==="percent"?"Pourcentage":"Incrément"}<input aria-label="Valeur ajoutée" inputMode="decimal" value={formula.amount} disabled={busy} onChange={e=>setF({amount:e.target.value.replace(",",".")})}/></label>
 <label>Événements / 24 h<input aria-label="Fréquence par 24 heures" type="number" min={1} max={1440} step={1} value={formula.frequency||""} disabled={busy} onChange={e=>setF({frequency:Number(e.target.value)})}/></label>
 <label>Fin automatique<select aria-label="Durée" value={formula.duration} disabled={busy} onChange={e=>setF({duration:e.target.value as BDRuleFormula["duration"]})}>{(["7d","1m","1y","custom","manual"] as const).map(d=><option key={d} value={d}>{durationLabel(d)}</option>)}</select></label>
 {formula.duration==="custom"?<label>Date & heure locale<input aria-label="Date et heure de fin" type="datetime-local" value={custom} disabled={busy} onChange={e=>setCustom(e.target.value)}/></label>:null}
 <button type="button" disabled={busy||!count||!validFormula(currentFormula)} onClick={stage}>Ajouter une formule au lot</button>
 <button type="button" className={css.ruleGo} disabled={busy||(!drafts.length&&!count)||(!!count&&!validFormula(currentFormula))} onClick={()=>void run("start")}>{busy?"Exécution…":"DÉMARRER & SYNCHRONISER"}</button>
 <button type="button" className={css.ruleStop} disabled={busy||!count} onClick={()=>void run("stop")}>ARRÊTER LA SÉLECTION</button>
 </div>
 <div className={css.ruleHint}>Premier événement immédiat, puis intervalle de {formula.frequency>0?(1440/formula.frequency).toLocaleString("fr-FR",{maximumFractionDigits:2}):"—"} min. Pourcentages arrondis à l’entier supérieur. La référence existante doit permettre un incrément immédiat. Une nouvelle règle remplace l’ancienne; dans un lot, la dernière formule sélectionnée prévaut.</div>
 {drafts.length?<div className={css.ruleDrafts}>{drafts.map((d,i)=><div key={i}><b>{i+1}. {formulaLabel(d.group)}</b><span>{fmt(d.count)} cibles · {durationLabel(d.group.duration)}</span><button type="button" disabled={busy} onClick={()=>setDrafts(old=>old.filter((_,j)=>j!==i))}>Retirer</button></div>)}</div>:null}
 {loadError?<div role="alert" className={css.error}>Moniteur : {loadError}</div>:null}{error?<div className={css.error} role="alert">{error}</div>:null}{notice?<div className={css.notice} role="status">{notice}</div>:null}
 <div className={css.ruleTable}><table><thead><tr><th>✓</th><th>Type</th><th>Titre / famille</th><th>Réf. initiale</th><th>Réf. BD actuelle</th><th>Dernière variation</th><th>Formule</th><th>État</th><th>Exécutions / manqués</th><th>Dernière / prochaine (UTC)</th><th>Fin / progression (UTC)</th><th>Action</th></tr></thead><tbody>
 {rows.map(r=>{const progress=ruleProgress(r,data?.server_now||"");const active=isActiveRule(r.state);return <tr key={k(r)}><td><input type="checkbox" aria-label={"Sélectionner "+r.title} checked={!!all||keys.has(k(r))} disabled={busy||!!all} onChange={()=>toggle(r)}/></td><td>{labels[r.kind]}</td><td className={css.ruleTitle}><b title={r.title}>{r.title}</b><small>{r.category}</small></td><td className={css.ruleNumber}>{r.initial_reference||"—"}</td><td className={css.ruleNumber}><b data-live={r.state==="running"}>{r.reference||"—"}</b></td><td className={css.ruleNumber}>{r.last_before!==null&&r.last_after!==null?("+"+(BigInt(r.last_after)-BigInt(r.last_before)).toString()):"—"}</td><td>{r.mode&&r.amount&&r.daily_frequency?formulaLabel({mode:r.mode,amount:r.amount,frequency:r.daily_frequency}):"—"}</td><td><span className={css.ruleState} data-state={r.state}><i/>{states[r.state]}</span></td><td>{fmt(r.applied)} / {fmt(r.missed)}</td><td><small>{stamp(r.last_at)}</small><small>{active?stamp(r.next_due):"—"}</small></td><td><small>{r.ends_at?stamp(r.ends_at):r.started_at?"Manuel":"—"}</small>{r.finished_at?<small>Arrêt : {stamp(r.finished_at)}</small>:null}{progress!==null?<div className={css.ruleProgress}><progress max={100} value={progress}/><small>{progress}%</small></div>:null}</td><td><button type="button" disabled={busy||!active} onClick={async()=>{if(busy)return;setBusy(true);setError("");try{const selector:BDRuleSelector={type:"keys",keys:[{kind:r.kind,id:r.entity_id}]};const result=await stopBDRules(scope,crypto.randomUUID(),selector);setNotice((result.stopped||0)+" règle arrêtée.");setRefresh(v=>v+1);}catch(e){setError(e instanceof Error?e.message:"Arrêt non exécuté.");}finally{setBusy(false);}}}>Stop</button></td></tr>;})}
 {!rows.length?<tr><td colSpan={12}>{loading?"Chargement…":"Aucun résultat."}</td></tr>:null}
 </tbody></table></div>
 <footer className={css.pager}><span>{fmt(data?.total||0)} résultats · {page+1}/{pages} · relevé UTC {stamp(data?.server_now)}</span><select aria-label="Lignes par page" value={size} disabled={busy} onChange={e=>{setSize(Number(e.target.value));setPage(0);}}>{[20,100,1000].map(n=><option key={n}>{n}</option>)}</select><button type="button" disabled={page===0||busy} onClick={()=>setPage(p=>p-1)}>Précédent</button><button type="button" disabled={page+1>=pages||busy} onClick={()=>setPage(p=>p+1)}>Suivant</button></footer>
 </section>;
}
