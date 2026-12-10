"use client";
import {useEffect,useState} from "react";
import {loadBDNetwork} from "./actions";
import {readBDRules} from "./rule-actions";
import {defaultFilter,type BDRulePage} from "./rules";
import type {RegistryPage} from "./registry-contract";
import {useBDLanguage} from "../../bd-network/i18n";
import css from "../../bd-network/workspace.module.css";
type Section="registry"|"visual"|"catalogue"|"counter"|"history"|"fot";
export default function DashboardWorkspace({open}:{open:(s:Section)=>void}){
 const {locale}=useBDLanguage(),t=(fr:string,en:string,ar:string)=>locale==="fr"?fr:locale==="ar"?ar:en;
 const [data,setData]=useState<{registry:RegistryPage;rules:BDRulePage}|null>(null),[error,setError]=useState(""),[refresh,setRefresh]=useState(0);
 useEffect(()=>{let live=true;let timer:ReturnType<typeof setTimeout>;async function poll(){try{const [registry,rules]=await Promise.all([loadBDNetwork({kind:"catalogue",categories:[],state:"all",q:""},0,20),readBDRules("catalogue",defaultFilter(),0,20)]);if(live){setData({registry,rules});setError("")}}catch(e){if(live)setError((e as Error).message)}finally{if(live)timer=setTimeout(poll,5000)}}void poll();return()=>{live=false;clearTimeout(timer)}},[refresh]);
 const r=data?.registry,k=data?.rules.kpis,h=data?.rules.health;
 const stats=[[t("Inventaire publié","Published inventory","المخزون المنشور"),r?.inventory],[t("Références attribuées","Assigned references","المراجع المعينة"),r?.assigned],[t("Références vacantes","Unassigned references","المراجع الشاغرة"),r?r.inventory-r.assigned:undefined],[t("Règles actives","Active rules","القواعد النشطة"),k?.running],[t("Règles en attente","Waiting rules","قواعد الانتظار"),k?.waiting],[t("Règles arrêtées","Stopped rules","القواعد المتوقفة"),k?.stopped],[t("Synchronisations","Applied increments","التحديثات"),k?.applied],[t("Créneaux manqués","Missed slots","الفترات الفائتة"),k?.missed]];
 const sections:[Section,string,string,string][]=[["registry","Registre & opérations de masse","Registry & bulk operations","السجل والعمليات الجماعية"],["visual","Studio visuel","Visual studio","الاستوديو المرئي"],["catalogue","Règles & supervision","Rules & supervision","القواعد والمراقبة"],["counter","Animation du compteur","Counter animation","حركة العداد"],["history","Historique","History","السجل"],["fot","Documentation FOT","FOT documentation","وثائق FOT"]];
 return <section className={css.ruleRoot}><header className={css.ruleHead}><div><small>KIDFLIX / ADMINISTRATION</small><h2>BD NETWORK · {t("Tableau de bord","Dashboard","لوحة القيادة")}</h2><p>{t("Références indépendantes, jamais des statistiques d’audience.","Independent references, never audience statistics.","مراجع مستقلة وليست إحصاءات جمهور.")}</p></div><span className={css.ruleSignal} data-health={!error&&!!h?.healthy}><i/>{!data?t("Connexion…","Connecting…","جار الاتصال"):!error&&h?.healthy?t("Ordonnanceur actif","Scheduler healthy","المجدول نشط"):t("Ordonnanceur à vérifier","Scheduler requires inspection","المجدول يحتاج للفحص")}</span><small>{h?.last_tick||"—"} UTC</small><button onClick={()=>setRefresh(n=>n+1)}>{t("Actualiser","Refresh","تحديث")}</button></header>
 {error?<p role="alert">{error}</p>:null}{h?.last_error?<p role="alert">{h.last_error}</p>:null}
 <div className={css.ruleKpis}>{stats.map(([label,n])=><div key={String(label)}><small>{label}</small><b>{typeof n==="number"?n.toLocaleString(locale):"—"}</b></div>)}</div>
 <div className={css.ruleBar}>{sections.map(([s,fr,en,ar])=><button key={s} type="button" onClick={()=>open(s)}>{t(fr,en,ar)}</button>)}</div></section>
}
