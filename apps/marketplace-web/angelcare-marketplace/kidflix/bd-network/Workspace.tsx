"use client";
import {useEffect,useRef,useState} from "react";
import {useUI} from "../../digital-customer-experience/components/ui";
import {WORLDS,tr} from "../catalogue";
import {BD_PRESETS,BD_MOTIONS,defaultBDVisual,normalizeBDVisual} from "../../bd-network/visual";
import {BD_COUNTER_PRESETS} from "../../bd-network/counter";
import {BDVisualMark} from "../../bd-network/VisualMark";
import {CounterValue} from "../../bd-network/CounterValue";
import {defaultKFBD,normalizeKFBD,validateKFBDChanges,sequentialKFBD,csvKFBD,parseKFBD,type KFBDRow,type KFBDConfig,type KFBDChange} from "./contract";
import s from "./kidflix-bd.module.css";
type Inventory={rows:KFBDRow[];total:number;inventory:number;assigned:number;revision:string;config:KFBDConfig};
const endpoint="/api/angelcare-marketplace/admin/digital-customer-experience/bd-network-kidflix";
async function call<T>(query:Record<string,string>,body?:unknown):Promise<T>{
 const r=await fetch(endpoint+"?"+new URLSearchParams(query),{cache:"no-store",credentials:"same-origin",...(body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{})});
 const d=await r.json();if(!r.ok||d.error)throw Error(d.error?.message||"BD Network unavailable");return d.data;
}
function download(name:string,text:string){const url=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export function KidFlixBDWorkspace(){
 const {boot,locale}=useUI(),canWrite=boot.actor.rights.manage&&boot.actor.rights.publish;
 const t=(a:string,b:string,c:string)=>tr([a,b,c],locale);
 const [tab,setTab]=useState("registry"),[inventory,setInventory]=useState<Inventory|null>(null),[config,setConfig]=useState<KFBDConfig>(defaultKFBD);
 const [q,setQ]=useState(""),[family,setFamily]=useState(""),[state,setState]=useState(""),[page,setPage]=useState(1),[size,setSize]=useState(100);
 const [selection,setSelection]=useState<string[]>([]),[edits,setEdits]=useState<Record<string,string>>({}),[bulk,setBulk]=useState(""),[step,setStep]=useState("1");
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[imported,setImported]=useState<KFBDChange[]>([]);
 const [presetSearch,setPresetSearch]=useState(""),[preview,setPreview]=useState("12345"),[audit,setAudit]=useState<{revision:string;processed:number}[]>([]);
 const revision=useRef("0"),generation=useRef(0),configDirty=useRef(false);
 async function load(reset=false){
  const token=++generation.current;setBusy(true);setError("");
  try{const data=await call<Inventory>({q,family,state,page:String(page),size:String(size)});
   if(token!==generation.current)return;
   if(reset||revision.current!==data.revision){setSelection([]);setEdits({});setImported([]);}
   revision.current=data.revision;setInventory(data);
   if(reset||!configDirty.current){setConfig(data.config);configDirty.current=false;}
  }catch(e){if(token===generation.current)setError((e as Error).message);}
  finally{if(token===generation.current)setBusy(false);}
 }
 useEffect(()=>{void load(true);return()=>{generation.current++;};},[q,family,state,page,size,boot.health.scopeKey]);
 function patch(v:Partial<KFBDConfig>){configDirty.current=true;setConfig(c=>({...c,...v}));}
 function visual(v:Partial<KFBDConfig["visual"]>){configDirty.current=true;setConfig(c=>({...c,visual:{...c.visual,...v}}));}
 async function run(action:"references"|"visual",rows?:KFBDChange[]){
  if(!canWrite||busy||!inventory)return;setBusy(true);setError("");setNotice("");
  try{
   const payload=action==="references"?{action,revision:revision.current,rows:validateKFBDChanges(rows)}:{action,revision:revision.current,config:normalizeKFBD(config)};
   const result=await call<{published:boolean;revision:string;processed:number}>({},payload);
   if(!result.published)throw Error("Publication not confirmed");
   setAudit(a=>[{revision:result.revision,processed:result.processed},...a]);setNotice(t("Published directly","Publication directe confirmée","تم النشر مباشرة")+" · "+result.processed);
   try{localStorage.setItem("kidflix.bd.revision",result.revision+":"+Date.now());}catch{}window.dispatchEvent(new Event("kidflix:bd-changed"));configDirty.current=false;await load(true);
  }catch(e){setError((e as Error).message);setBusy(false);}
 }
 async function upload(file:File){
  try{if(!["image/png","image/jpeg","image/svg+xml"].includes(file.type)||file.size>2*1024*1024)throw Error("PNG / JPG / SVG ≤ 2 MB");
   const url=URL.createObjectURL(file);
   try{const im=new Image();im.src=url;await im.decode();const canvas=document.createElement("canvas");canvas.width=canvas.height=128;const ctx=canvas.getContext("2d");if(!ctx||!im.naturalWidth||!im.naturalHeight)throw Error("Invalid image");const scale=Math.min(128/im.naturalWidth,128/im.naturalHeight),w=im.naturalWidth*scale,h=im.naturalHeight*scale;ctx.drawImage(im,(128-w)/2,(128-h)/2,w,h);const png=canvas.toDataURL("image/png").split(",")[1];if(png.length>100000)throw Error("Image too large after conversion");visual({source:"upload",image_png:png,preset_id:null});}
   finally{URL.revokeObjectURL(url);}
  }catch(e){setError((e as Error).message);}
 }
 function guarded(fn:()=>void){try{fn();}catch(e){setError((e as Error).message);}}
 const rows=inventory?.rows||[],selected=rows.filter(r=>selection.includes(r.id)),v=config.visual,presets=BD_PRESETS.filter(p=>(p.label+" "+p.group+" "+p.id).toLowerCase().includes(presetSearch.toLowerCase()));
 return <div className={s.admin} data-kidflix-bd-workspace="r1">
  <header className={s.hero}><div><small>KIDFLIX · DIGITAL CUSTOMER EXPERIENCE</small><h2>BD NETWORK KIDFLIX</h2><p>{t("Independent numeric identities, not engagement metrics.","Références numériques indépendantes, distinctes des statistiques d’audience.","معرّفات رقمية مستقلة وليست مقاييس تفاعل.")}</p></div><button disabled={busy} onClick={()=>void load(true)}>{t("Refresh","Actualiser","تحديث")}</button></header>
  <div className={s.stats}><div><small>{t("Published inventory","Inventaire publié","المخزون المنشور")}</small><strong>{inventory?.inventory??"—"}</strong></div><div><small>{t("Assigned","Attribuées","المعيّنة")}</small><strong>{inventory?.assigned??"—"}</strong></div><div><small>{t("Unassigned","Non attribuées","غير معيّنة")}</small><strong>{inventory?inventory.inventory-inventory.assigned:"—"}</strong></div></div>
  <nav className={s.tabs}>{[["registry",t("Registry","Registre","السجل")],["visual",t("Visual identity","Identité visuelle","الهوية البصرية")],["audit",t("Receipts","Reçus","الإيصالات")]].map(([id,label])=><button key={id} data-active={tab===id} onClick={()=>setTab(id)}>{label}</button>)}</nav>
  {error?<p role="alert" className={s.error}>{error}</p>:null}{notice?<p role="status" className={s.notice}>{notice}</p>:null}
  {tab==="registry"?<section className={s.panel}>
   <h3>{t("All native published experiences","Toutes les expériences natives publiées","جميع التجارب الأصلية المنشورة")}</h3>
   <div className={s.filters}><input aria-label={t("Search","Rechercher","بحث")} value={q} onChange={e=>{setQ(e.target.value);setPage(1);}} placeholder="Titre / référence / key"/><select aria-label="Category" value={family} onChange={e=>{setFamily(e.target.value);setPage(1);}}><option value="">{t("All categories","Toutes catégories","جميع الفئات")}</option>{WORLDS.map(w=><option key={w.key} value={w.key}>{tr(w.title,locale)}</option>)}</select><select aria-label="Reference status" value={state} onChange={e=>{setState(e.target.value);setPage(1);}}><option value="">{t("All statuses","Tous les statuts","جميع الحالات")}</option><option value="assigned">{t("Assigned","Attribuées","معيّنة")}</option><option value="missing">{t("Missing","Manquantes","ناقصة")}</option></select><select aria-label="Page size" value={size} onChange={e=>{setSize(Number(e.target.value));setPage(1);}}>{[20,100,1000].map(n=><option key={n}>{n}</option>)}</select></div>
   <div className={s.actions}><button disabled={busy||!rows.length} onClick={()=>setSelection(rows.map(r=>r.id))}>{t("Select page","Sélectionner la page","تحديد الصفحة")}</button><button onClick={()=>setSelection([])}>{t("Clear selection","Effacer sélection","إلغاء التحديد")}</button><strong>{selected.length} / {inventory?.total??0}</strong><button disabled={!rows.length||busy} onClick={()=>download("KidFlix-BD-Network.csv",csvKFBD(selected.length?selected:rows))}>Export CSV</button><label>Import CSV <input type="file" accept=".csv,text/csv" disabled={!canWrite||busy} onChange={e=>{const file=e.target.files?.[0];if(!file)return;void file.text().then(raw=>{if(file.size>300000)throw Error("CSV too large");setImported(parseKFBD(raw));}).catch(err=>setError(String(err.message)));}}/></label>{imported.length?<button data-primary="true" disabled={!canWrite||busy} onClick={()=>void run("references",imported)}>Publier CSV · {imported.length}</button>:null}</div>
   <div className={s.actions}><input aria-label="Reference" value={bulk} onChange={e=>setBulk(e.target.value)} placeholder="Référence / début" inputMode="numeric"/><input aria-label="Sequence step" value={step} onChange={e=>setStep(e.target.value)} placeholder="Pas" inputMode="numeric"/><button disabled={!canWrite||busy||!selected.length} onClick={()=>guarded(()=>void run("references",selected.map(r=>({id:r.id,reference:bulk})) ))}>{t("Apply same","Appliquer en masse","تطبيق جماعي")}</button><button disabled={!canWrite||busy||!selected.length} onClick={()=>guarded(()=>void run("references",sequentialKFBD(selected.map(r=>r.id),bulk,step)))}>{t("Generate sequence","Générer série","إنشاء تسلسل")}</button><button disabled={!canWrite||busy||!Object.keys(edits).length} data-primary="true" onClick={()=>void run("references",Object.entries(edits).map(([id,reference])=>({id,reference})))}>{t("Publish edits","Publier modifications","نشر التعديلات")}</button></div>
   <div className={s.table}><table><thead><tr><th></th><th>Key / titre</th><th>Catégorie</th><th>Langues</th><th>BD</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td><input type="checkbox" aria-label={r.title} checked={selection.includes(r.id)} onChange={e=>setSelection(old=>e.target.checked?[...old,r.id]:old.filter(id=>id!==r.id))}/></td><td><strong>{r.title}</strong><br/><small>{r.key}</small></td><td>{tr(WORLDS.find(w=>w.key===r.family)?.title||[r.family,r.family,r.family],locale)}</td><td>{r.locales.join(" / ")}</td><td><input aria-label={"BD "+r.key} inputMode="numeric" maxLength={64} value={edits[r.id]??r.reference} disabled={!canWrite||busy} onChange={e=>setEdits(old=>({...old,[r.id]:e.target.value}))}/></td></tr>)}</tbody></table></div>
   <div className={s.actions}><button disabled={busy||page<=1} onClick={()=>setPage(p=>p-1)}>←</button><span>{page} / {Math.max(1,Math.ceil((inventory?.total||0)/size))}</span><button disabled={busy||page*size>=(inventory?.total||0)} onClick={()=>setPage(p=>p+1)}>→</button></div>
  </section>:tab==="visual"?<section className={s.panel}><h3>{t("Public badge studio","Studio du badge public","استوديو الشارة العامة")}</h3>
   <div className={s.form}><label>{t("Show BD badges","Afficher les badges BD","إظهار شارات BD")}<input type="checkbox" checked={config.visible} disabled={!canWrite} onChange={e=>patch({visible:e.target.checked})}/></label><label>{t("Enable icon","Activer le pictogramme","تفعيل الأيقونة")}<input type="checkbox" checked={v.enabled} disabled={!canWrite} onChange={e=>visual({enabled:e.target.checked})}/></label><label>{t("Icon source","Source pictogramme","مصدر الأيقونة")}<select value={v.source} onChange={e=>visual(e.target.value==="preset"?{source:"preset",preset_id:"v-network",image_png:null}:{source:"upload"})}><option value="preset">Presets</option><option value="upload">Upload</option></select></label>
   {v.source==="preset"?<label>{BD_PRESETS.length} presets<input placeholder="Search icons" value={presetSearch} onChange={e=>setPresetSearch(e.target.value)}/><select value={v.preset_id||""} onChange={e=>visual({preset_id:e.target.value})}>{presets.map(p=><option key={p.id} value={p.id}>{p.emoji||"◇"} {p.group} · {p.label}</option>)}</select></label>:<label>PNG / JPG / SVG<input type="file" accept="image/png,image/jpeg,image/svg+xml" onChange={e=>{const f=e.target.files?.[0];if(f)void upload(f);}}/></label>}
   <label>{t("Icon motion","Animation pictogramme","حركة الأيقونة")}<select value={v.motion} onChange={e=>visual({motion:e.target.value as typeof v.motion})}>{BD_MOTIONS.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}</select></label><label>{t("Number animation","Animation du numéro","حركة الرقم")}<select value={config.mode} onChange={e=>patch({mode:e.target.value as KFBDConfig["mode"]})}><option value="none">None</option>{BD_COUNTER_PRESETS.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
   <label>{t("Schedule","Calendrier","الجدول")}<select value={v.schedule} onChange={e=>visual({schedule:e.target.value as typeof v.schedule})}><option value="always">Always</option><option value="range">Date range</option><option value="months">Months</option></select></label>
   {v.schedule==="range"?<><label>Start<input type="date" value={v.start_date||""} onChange={e=>visual({start_date:e.target.value})}/></label><label>End<input type="date" value={v.end_date||""} onChange={e=>visual({end_date:e.target.value})}/></label></>:null}
   {v.schedule==="months"?<div>{Array.from({length:12},(_,i)=>i+1).map(n=><label key={n}><input type="checkbox" checked={v.months.includes(n)} onChange={e=>visual({months:e.target.checked?[...v.months,n]:v.months.filter(x=>x!==n)})}/>{new Intl.DateTimeFormat(locale,{month:"long",timeZone:"UTC"}).format(new Date(Date.UTC(2026,n-1,1)))}</label>)}</div>:null}
   <label>Preview<input value={preview} onChange={e=>setPreview(e.target.value.replace(/[^0-9]/g,"").slice(0,64))}/><span className={s.preview}><BDVisualMark visual={v}/><CounterValue value={preview||"0"} mode={config.mode}/></span></label></div>
   <button data-primary="true" disabled={!canWrite||busy||!inventory} onClick={()=>void run("visual")}>{t("Publish visual configuration","Publier l’identité visuelle","نشر الهوية البصرية")}</button>
  </section>:<section className={s.panel}><h3>{t("Current session receipts","Reçus de cette session","إيصالات الجلسة")}</h3><p>Revision · {inventory?.revision??"—"}</p>{audit.map(a=><p key={a.revision}>{a.revision} · {a.processed}</p>)}</section>}
 </div>;
}
