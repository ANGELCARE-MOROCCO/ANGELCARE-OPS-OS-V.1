"use client";
import {useEffect,useState} from "react";
import {ArrowUpRight,Check,RotateCcw,ShieldCheck} from "lucide-react";
import {STOREFRONTS,ESTABLISHMENT_VIEWS,type ExposureReport,type PlacementSnapshot} from "./model";
import s from "./placement.module.css";
export function ExposurePanel({snapshot,endpoint,dirty}:{snapshot:PlacementSnapshot;endpoint:string;dirty:boolean}){
 const [locale,setLocale]=useState<"fr"|"en"|"ar">("fr"),[report,setReport]=useState<ExposureReport|null>(null),[loading,setLoading]=useState(false),[error,setError]=useState(""),[revision,setRevision]=useState(0);
 useEffect(()=>{
  const ctrl=new AbortController();
  setLoading(true);setError("");setReport(null);
  fetch(endpoint+"?exposure="+locale,{cache:"no-store",signal:ctrl.signal})
   .then(async response=>{const payload=await response.json();if(!response.ok||!payload?.data?.checks)throw Error("Lecture du catalogue impossible.");return payload.data as ExposureReport})
   .then(data=>{if(ctrl.signal.aborted)return;if(data.updatedAt!==snapshot.updatedAt){setError("L’offre a changé. Relisez la configuration.");return}setReport(data)})
   .catch(()=>{if(!ctrl.signal.aborted)setError("Vérification indisponible. La sélection enregistrée est conservée.")})
   .finally(()=>{if(!ctrl.signal.aborted)setLoading(false)});
  return()=>ctrl.abort();
 },[endpoint,locale,snapshot.updatedAt,revision]);
 const rows=report?.checks||[],included=rows.filter(x=>x.included),native=included.filter(x=>x.native).length,additional=included.filter(x=>x.additional).length;
 return <section className={s.visibility} data-ac-placement-exposure={locale}>
 <header><ShieldCheck size={18}/><h3>Diffusion effective · catalogue public</h3></header>
 <div className={s.exposureTools}><div>{(["fr","en","ar"] as const).map(lang=><button type="button" key={lang} aria-pressed={locale===lang} onClick={()=>setLocale(lang)}>{lang.toUpperCase()}</button>)}</div><button type="button" disabled={loading} onClick={()=>setRevision(n=>n+1)}><RotateCcw size={13}/> Vérifier</button></div>
 <p>Lecture de l’autorité publique pour {snapshot.territoryCode||"les territoires par défaut de chaque vitrine"}. Un résultat résolu confirme l’accès au catalogue, pas une mesure de trafic ni un contrôle HTTP de production.</p>
 {dirty&&<p className={s.localeNote}>Les résultats concernent la configuration enregistrée, pas votre brouillon.</p>}
 {loading?<p role="status">Lecture des 12 vitrines…</p>:error?<p role="alert" className={s.error}>{error}</p>:report&&<>
 <div className={s.exposureMetrics}><span><b>{native}</b> Natives</span><span><b>{additional}</b> Additionnelles résolues</span><span><b>{included.length}/12</b> Catalogues accessibles</span></div>
 <div className={s.exposureRows}>{rows.map(row=><div key={row.key} data-included={row.included}>
 <strong>{STOREFRONTS.find(x=>x.key===row.key)?.label}</strong><small>{row.native?"Native":""}{row.native&&row.additional?" + ":""}{row.additional?"Ajout enregistré":!row.native?"Automatique":""}</small>
 <span className={row.included?s.good:undefined}>{row.included?<><Check size={13}/> Catalogue résolu</>:row.state==="read_error"?"Lecture indisponible":row.additional?"Non exposée":"Non présente"}</span>
 {row.included?<a href={row.catalogueHref} target="_blank" rel="noreferrer">Voir l’offre <ArrowUpRight size={12}/></a>:<span>—</span>}
 {row.key==="establishments"&&row.included&&<div className={s.exposureViews}>{row.views.map(view=><a key={view} href={row.href+"#"+view} target="_blank" rel="noreferrer">{ESTABLISHMENT_VIEWS.find(v=>v.key===view)?.label} <ArrowUpRight size={11}/></a>)}</div>}
 </div>)}</div>
 <p className={s.localeNote}>Vérification : {new Date(report.checkedAt).toLocaleTimeString("fr-FR")} · Native et additionnelle peuvent se recouper.</p>
 </>}
 </section>
}
