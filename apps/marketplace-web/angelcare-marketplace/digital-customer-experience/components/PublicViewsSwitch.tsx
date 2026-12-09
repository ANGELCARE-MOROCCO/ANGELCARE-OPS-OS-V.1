"use client";
import {useEffect,useRef,useState} from "react";
import {Eye,EyeOff} from "lucide-react";
import {notifyPublicViewsChanged} from "../../kidflix/public-views-visibility";
import s from "./impact.module.css";
const endpoint="/api/angelcare-marketplace/admin/digital-customer-experience/customer-impact";
type Locale="en"|"fr"|"ar";
export function PublicViewsSwitch({canManage,locale}:{canManage:boolean;locale:Locale}){
 const [visible,setVisible]=useState<boolean|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const inFlight=useRef(false);
 const tr=(en:string,fr:string,ar:string)=>locale==="ar"?ar:locale==="en"?en:fr;
 async function read(signal?:AbortSignal){
  const r=await fetch(endpoint+"?action=public_views_visibility",{cache:"no-store",credentials:"same-origin",signal});
  const v=await r.json();if(!r.ok||typeof v.data?.visible!=="boolean")throw Error("VISIBILITY_UNAVAILABLE");
  return v.data.visible as boolean;
 }
 useEffect(()=>{
  const c=new AbortController();
  void read(c.signal).then(v=>{if(!c.signal.aborted){setVisible(v);setError(false);}}).catch(()=>{if(!c.signal.aborted)setError(true);});
  return()=>c.abort();
 },[]);
 async function change(){
  if(!canManage||inFlight.current)return;
  inFlight.current=true;setBusy(true);setError(false);
  try{
   const current=visible===null?await read():visible;
   const r=await fetch(endpoint,{method:"POST",cache:"no-store",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"set_public_views_visibility",visible:!current})});
   const v=await r.json();if(!r.ok||typeof v.data?.visible!=="boolean"||v.data.visible===current)throw Error("VISIBILITY_WRITE_FAILED");
   setVisible(v.data.visible);notifyPublicViewsChanged();
  }catch{setError(true);setVisible(null);}
  finally{inFlight.current=false;setBusy(false);}
 }
 return <div className={s.visibilityCommand} data-kidflix-public-views-switch>
  <span><strong>{tr("Public view counters","Compteurs de vues publics","عدادات المشاهدات العامة")}</strong><small>{tr("All experience cards and pages · Counting stays active","Toutes les cartes et expériences · Collecte toujours active","كل البطاقات وصفحات التجارب · يستمر العد")}</small></span>
  <button type="button" role="switch" aria-label={tr("Public view visibility","Visibilité publique des vues","إظهار المشاهدات العامة")} aria-checked={visible===true} disabled={!canManage||busy} data-visible={visible===true} onClick={()=>void change()}>
   {visible===true?<Eye size={15}/>:<EyeOff size={15}/>}
   {busy?"…":visible===null?tr("UNAVAILABLE","INDISPONIBLE","غير متاح"):visible?tr("VISIBLE","VISIBLE","ظاهر"):tr("HIDDEN","MASQUÉ","مخفي")}
  </button>
  {error?<small role="alert">{tr("Setting unavailable. Try the switch again.","État indisponible. Réessayez le bouton.","تعذر الوصول إلى الإعداد. أعد المحاولة.")}</small>:null}
 </div>;
}
