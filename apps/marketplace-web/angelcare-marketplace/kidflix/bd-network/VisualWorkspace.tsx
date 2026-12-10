"use client";
import {useEffect,useMemo,useState} from "react";
import {loadBDVisual,publishBDVisual} from "./actions";
import {BD_MOTIONS,BD_PRESETS,bdVisualActive,defaultBDVisual,normalizeBDVisual,type BDVisual,type BDMotion} from "@/angelcare-marketplace/bd-network/visual";
import {BDVisualMark} from "../../bd-network/VisualMark";
import badge from "../../bd-network/badge.module.css";
import css from "../../bd-network/workspace.module.css";
import {useUI} from "../../digital-customer-experience/components/ui";
import {BDLanguage,useBDLanguage,type BDLocale} from "../../bd-network/i18n";
const months=["Jan","Fév","Mar","Avr","Mai","Juin","Juil","Août","Sep","Oct","Nov","Déc"];
const groups=["Toutes",...new Set(BD_PRESETS.map(p=>p.group))];
const PAGE=42;
async function nativeImage(file:File):Promise<string>{
 // Decode in an image context, never inject uploaded SVG markup into the page.
 // Convert SVG/PNG/JPEG to a transparent 128px square; preserve aspect ratio.
 if(file.size>2*1024*1024)throw Error("Image trop volumineuse (2 MB).");
 if(!/\.(svg|png|jpe?g)$/i.test(file.name)&&!["image/svg+xml","image/png","image/jpeg"].includes(file.type))throw Error("Choisissez un SVG, PNG ou JPG.");
 const mime=/\.svg$/i.test(file.name)?"image/svg+xml":/\.png$/i.test(file.name)?"image/png":/\.jpe?g$/i.test(file.name)?"image/jpeg":file.type;
 const url=URL.createObjectURL(new Blob([file],{type:mime}));
 try{
  const img=new Image();await new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=()=>reject(Error("Image illisible."));img.src=url;});
  if(!img.naturalWidth||!img.naturalHeight)throw Error("Image vide.");
  const c=document.createElement("canvas");c.width=128;c.height=128;const ctx=c.getContext("2d");if(!ctx)throw Error("Image indisponible.");
  const scale=Math.min(128/img.naturalWidth,128/img.naturalHeight),w=img.naturalWidth*scale,h=img.naturalHeight*scale;
  ctx.drawImage(img,(128-w)/2,(128-h)/2,w,h);
  const png=c.toDataURL("image/png").split(",")[1];if(png.length>100000)throw Error("Image trop volumineuse après normalisation.");return png;
 }finally{URL.revokeObjectURL(url);}
}
export default function VisualWorkspace({onPublished}:{onPublished:(v:BDVisual|null)=>void}){
 const {t,locale}=useBDLanguage();
 const {boot}=useUI(),canWrite=boot.actor.rights.manage&&boot.actor.rights.publish;
 const [config,setConfig]=useState<BDVisual>(defaultBDVisual),[published,setPublished]=useState<BDVisual|null>(null),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[query,setQuery]=useState(""),[group,setGroup]=useState("Toutes"),[page,setPage]=useState(0);
 useEffect(()=>{let live=true;loadBDVisual().then(v=>{if(live){setConfig(v);setPublished(v);setReady(true);}}).catch(e=>{if(live)setError(e instanceof Error?e.message:"Configuration indisponible.");});return()=>{live=false;};},[]);
 useEffect(()=>{onPublished(published);},[published,onPublished]);
 const matches=useMemo(()=>BD_PRESETS.filter(p=>(group==="Toutes"||p.group===group)&&(!query||[p.label,p.group,p.id,p.emoji].join(" ").toLowerCase().includes(query.toLowerCase()))),[query,group]);
 const maxPage=Math.max(0,Math.ceil(matches.length/PAGE)-1),current=Math.min(page,maxPage);
 const patch=(v:Partial<BDVisual>)=>{setConfig(old=>({...old,...v}));setNotice("");};
 const preview={...config,enabled:true};
 async function upload(file:File){setBusy(true);setError("");setNotice("");try{const image_png=await nativeImage(file);setConfig(old=>({...old,source:"upload",image_png,enabled:true}));}catch(e){setError(e instanceof Error?e.message:"Image indisponible.");}finally{setBusy(false);}}
 async function publish(){if(busy||!ready)return;setBusy(true);setError("");setNotice("");try{let input:BDVisual;try{input=normalizeBDVisual(config);}catch(e){if(config.enabled)throw e;input={...(published||defaultBDVisual()),enabled:false};}const v=await publishBDVisual(input);setConfig(v);setPublished(v);setNotice(v.enabled?"Pictogramme publié pour tous les emplacements BD.":"Pictogramme retiré de tous les emplacements BD.");}catch(e){setError(e instanceof Error?e.message:"Publication non exécutée.");}finally{setBusy(false);}}
 return <section className={css.visualPanel} aria-label={t("Identité visuelle BD")}>
 <header className={css.visualHeading}><div><b>{t("IDENTITÉ VISUELLE BD · GLOBALE")}</b><p>Un pictogramme, tous les numéros BD. {BD_PRESETS.length} modèles · {BD_MOTIONS.length-1} mouvements.</p></div><span className={css.visualStatus}>{t(published?(bdVisualActive(published)?"En diffusion":published.enabled?"Programmée / hors période":"Désactivée"):"Chargement…")}</span></header>
 <fieldset disabled={!canWrite||!ready||busy} className={css.visualFields}>
 <div className={css.visualMain}>
 <label className={css.visualToggle}><input type="checkbox" checked={config.enabled} onChange={e=>patch({enabled:e.target.checked})}/>{t("Afficher le pictogramme")}</label>
 <div className={css.visualPreview}><small>{t("Aperçu · format réel")}</small><span className={badge.preview}><BDVisualMark visual={preview}/>000901</span></div>
 <label>{t("Mouvement")}<select value={config.motion} onChange={e=>patch({motion:e.target.value as BDMotion})}>{BD_MOTIONS.map(m=><option key={m.id} value={m.id}>{t(m.label)}</option>)}</select></label>
 <label>{t("Période")}<select value={config.schedule} onChange={e=>patch({schedule:e.target.value as BDVisual["schedule"]})}><option value="always">{t("Toute l’année")}</option><option value="range">{t("Dates précises")}</option><option value="months">{t("Mois récurrents / saison")}</option></select></label>
 {config.schedule==="range"?<><label>{t("Début (UTC)")}<input type="date" value={config.start_date||""} onChange={e=>patch({start_date:e.target.value||null})}/></label><label>{t("Fin incluse (UTC)")}<input type="date" value={config.end_date||""} onChange={e=>patch({end_date:e.target.value||null})}/></label></>:null}
 </div>
 {config.schedule==="months"?<div className={css.visualMonths}><small>{t("Mois de diffusion · chaque année (UTC)")}</small>{months.map((m,i)=><button key={m} type="button" aria-pressed={config.months.includes(i+1)} data-active={config.months.includes(i+1)} onClick={()=>patch({months:config.months.includes(i+1)?config.months.filter(n=>n!==i+1):[...config.months,i+1]})}>{new Intl.DateTimeFormat(locale,{month:"short",timeZone:"UTC"}).format(new Date(Date.UTC(2026,i,1)))}</button>)}<button type="button" onClick={()=>patch({months:[12,1,2]})}>{t("Hiver")}</button><button type="button" onClick={()=>patch({months:[3,4,5]})}>{t("Printemps")}</button><button type="button" onClick={()=>patch({months:[6,7,8]})}>{t("Été")}</button><button type="button" onClick={()=>patch({months:[9,10,11]})}>{t("Automne")}</button></div>:null}
 <div className={css.visualSource}><button type="button" data-active={config.source==="preset"} onClick={()=>patch({source:"preset",preset_id:config.preset_id||"v-arrow-left"})}>{t("Bibliothèque")} · {BD_PRESETS.length}</button><button type="button" data-active={config.source==="upload"} onClick={()=>patch({source:"upload"})}>{t("Importer SVG / PNG / JPG")}</button></div>
 {config.source==="preset"?<div className={css.visualLibrary}><div className={css.visualFilters}><select aria-label={t("Famille de pictogrammes")} value={group} onChange={e=>{setGroup(e.target.value);setPage(0)}}>{groups.map(g=><option key={g} value={g}>{t(g)}</option>)}</select><input aria-label={t("Rechercher un pictogramme")} value={query} placeholder={t("Rechercher voiture, flèche, Noël…")} onChange={e=>{setQuery(e.target.value);setPage(0)}}/><span>{matches.length} {t("résultats")}</span><button type="button" disabled={current===0} onClick={()=>setPage(current-1)}>‹</button><span>{current+1}/{maxPage+1}</span><button type="button" disabled={current>=maxPage} onClick={()=>setPage(current+1)}>›</button></div><div className={css.visualGrid}>{matches.slice(current*PAGE,(current+1)*PAGE).map(p=><button type="button" key={p.id} title={p.label} aria-label={p.label} aria-pressed={p.id===config.preset_id} data-selected={p.id===config.preset_id} onClick={()=>patch({source:"preset",preset_id:p.id,enabled:true})}>{p.path?<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={p.path}/></svg>:<span>{p.emoji}</span>}</button>)}</div></div>:<label className={css.visualUpload}>{t("Fichier local")}<input type="file" accept=".svg,.png,.jpg,.jpeg,image/svg+xml,image/png,image/jpeg" onChange={e=>{const f=e.target.files?.[0];if(f)void upload(f);e.currentTarget.value="";}}/><small>{t("Conversion automatique · aucune étape de validation commerciale.")}</small>{config.image_png?<img src={"data:image/png;base64,"+config.image_png} alt="Pictogramme importé"/>:null}</label>}
 </fieldset>
 <footer className={css.visualFooter}><small>{t("La référence numérique ne change pas. Diffusion native sur les cartes et fiches du catalogue.")}</small><button type="button" className={css.primary} disabled={!canWrite||!ready||busy} onClick={()=>void publish()}>{t(busy?"Traitement…":"Publier sur tout BD Network")}</button></footer>
 {error?<div className={css.error} role="alert">{error}</div>:null}{notice?<div className={css.notice} role="status">{notice}</div>:null}
 </section>;
}
