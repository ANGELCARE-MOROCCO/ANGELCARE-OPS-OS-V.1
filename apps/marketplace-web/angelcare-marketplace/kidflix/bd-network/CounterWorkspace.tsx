"use client";
import {useEffect,useState} from "react";
import {readBDCounter,publishBDCounter} from "./rule-actions";
import {BD_COUNTER_PRESETS,type BDCounterMode,type BDCounterScope} from "../../bd-network/counter";
import {CounterValue} from "../../bd-network/CounterValue";
import badge from "../../bd-network/badge.module.css";
import css from "../../bd-network/workspace.module.css";
import {useUI} from "../../digital-customer-experience/components/ui";
import {useBDLanguage} from "../../bd-network/i18n";
const modes=[...BD_COUNTER_PRESETS,{id:"none" as const,label:"Fixe",description:"Sans animation"}];
export default function CounterWorkspace({scope}:{scope:BDCounterScope}){
 const {t}=useBDLanguage();
 const {boot}=useUI(),canWrite=boot.actor.rights.manage&&boot.actor.rights.publish;
 const [mode,setMode]=useState<BDCounterMode>("none"),[saved,setSaved]=useState<BDCounterMode|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[preview,setPreview]=useState("490008677"),[version,setVersion]=useState(0),[loadAttempt,setLoadAttempt]=useState(0);
 useEffect(()=>{let live=true;readBDCounter(scope).then(v=>{if(live){setSaved(v);setMode(v);}}).catch(e=>{if(live)setError(e instanceof Error?e.message:"Configuration indisponible.");});return()=>{live=false;};},[scope,loadAttempt]);
 useEffect(()=>{if(!version)return;const timer=setTimeout(()=>setPreview("514509111"),60);return()=>clearTimeout(timer);},[version]);
 const replay=(m:BDCounterMode)=>{setMode(m);setPreview("490008677");setVersion(v=>v+1);setNotice("");};
 async function publish(){if(busy||saved===null)return;setBusy(true);setNotice("");setError("");try{const v=await publishBDCounter(scope,mode);setSaved(v);setNotice("Effet publié sur tout le périmètre.");}catch(e){setError(e instanceof Error?e.message:"Publication non exécutée.");}finally{setBusy(false);}}
 return <section className={css.counterPanel} aria-label={t("Animation des références BD")}>
  <header><div><b>{t("ANIMATION DU COMPTEUR")} · {t("CATALOGUE")}</b><small>{t("Un effet commun au périmètre. Déclenché uniquement par un changement réel de référence.")}</small></div><span className={css.ruleSignal} data-health={saved!==null}><i/>{saved===null?t("Non chargé"):t("Publié")+" : "+t(modes.find(m=>m.id===saved)?.label||saved)}</span></header>
  <div className={css.counterOptions}>{modes.map(m=><button key={m.id} type="button" aria-pressed={mode===m.id} data-active={mode===m.id} disabled={busy||saved===null} onClick={()=>replay(m.id)}><b>{t(m.label)}</b><small>{t(m.description)}</small><small>{m.id==="none"?t("Instantané"):({odometer:"0.95 s","count-up":"1.15 s","staggered-roll":"1.85 s","slot-machine":"1.95 s","ease-out":"1.65 s"} as const)[m.id]}</small></button>)}</div>
  <footer><div className={css.counterPreview}><span className={badge.preview}><span aria-hidden="true">⚡</span><CounterValue key={version} mode={mode} value={preview}/></span><button type="button" disabled={busy} onClick={()=>replay(mode)}>{t("Rejouer")}</button></div><button type="button" className={css.ruleGo} disabled={!canWrite||busy||saved===null} onClick={()=>void publish()}>{t(busy?"Publication…":"PUBLIER L’EFFET")}</button></footer>
  {error?<div className={css.error} role="alert">{t(error)} {saved===null&&<button type="button" onClick={()=>{setError("");setLoadAttempt(x=>x+1)}}>{t("Actualiser")}</button>}</div>:null}{notice?<div className={css.notice} role="status">{t(notice)}</div>:null}
 </section>;
}
