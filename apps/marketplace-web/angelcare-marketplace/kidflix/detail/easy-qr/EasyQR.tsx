"use client";
import { useEffect,useId,useRef,useState } from "react";
import { createPortal } from "react-dom";
import { QrCode,ScanLine,Share2,Printer,ChevronDown,Download,Copy,CheckCircle2,LoaderCircle } from "lucide-react";
import type { Locale } from "../../catalogue";
import { Modal } from "../shared";
import { classroomGrid,experienceUrl,languageName,remainingSeconds,QR_SECONDS,safeFilename,type CardCount } from "./contract";
import { qrText } from "./copy";
import type { PreparedQR } from "./render";
import s from "./easy-qr.module.css";

type Dialog = "scan"|"share"|"pdf"|null;
type Engine = typeof import("./render");
export function EasyQR({resourceKey,title,locale}:{resourceKey:string;title:string;locale:Locale}){
  // Keyed by published resource and locale at the mount site. Never uses
  // current query strings, assessment answers, private state or tracking IDs.
  const root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),engine=useRef<Engine|null>(null);
  const mounted=useRef(false),flight=useRef(false),shareFlight=useRef(false),request=useRef(0),job=useRef<AbortController|null>(null);
  const menuId=useId();
  const [menu,setMenu]=useState(false),[dialog,setDialog]=useState<Dialog>(null),[prepared,setPrepared]=useState<PreparedQR|null>(null);
  const [loading,setLoading]=useState(false),[error,setError]=useState(false),[status,setStatus]=useState("");
  const [seconds,setSeconds]=useState(QR_SECONDS),[scanLoaded,setScanLoaded]=useState(false);
  const [count,setCount]=useState<CardCount>(4),[percent,setPercent]=useState(0),[pdf,setPdf]=useState<Blob|null>(null),[pdfError,setPdfError]=useState(false),[retry,setRetry]=useState(0);
  const t=(key:Parameters<typeof qrText>[0])=>qrText(key,locale);
  const fmt=new Intl.NumberFormat(locale);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;request.current++;flight.current=false;job.current?.abort()}},[]);
  async function prepare(){
    if(prepared||flight.current)return;
    flight.current=true;const token=++request.current;setLoading(true);setError(false);
    try{
      const lib=await import("./render");
      const result=await lib.prepareQR(experienceUrl(window.location.origin,resourceKey,locale));
      if(mounted.current&&request.current===token){engine.current=lib;setPrepared(result)}
    }catch{if(mounted.current&&request.current===token)setError(true)}
    finally{if(mounted.current&&request.current===token){flight.current=false;setLoading(false)}}
  }
  function close(){
    job.current?.abort();setDialog(null);setScanLoaded(false);setSeconds(QR_SECONDS);
    requestAnimationFrame(()=>trigger.current?.focus());
  }
  function toggle(){
    setMenu(!menu);setStatus("");
    if(!menu)void prepare();
  }
  useEffect(()=>{
    if(!menu)return;
    const outside=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))setMenu(false)};
    const key=(e:KeyboardEvent)=>{if(e.key==="Escape"){setMenu(false);trigger.current?.focus()}};
    document.addEventListener("pointerdown",outside);document.addEventListener("keydown",key);
    return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",key)};
  },[menu]);
  function open(kind:Dialog){
    setMenu(false);setStatus("");setDialog(kind);setScanLoaded(false);setSeconds(QR_SECONDS);
    if(!prepared)void prepare();
  }
  function openPDF(n:CardCount){
    setCount(n);setPercent(0);setPdf(null);setPdfError(false);open("pdf");
  }
  useEffect(()=>{
    if(dialog!=="scan"||!prepared||!scanLoaded)return;
    const deadline=performance.now()+QR_SECONDS*1000;
    const tick=()=>{const left=remainingSeconds(deadline,performance.now());setSeconds(left);if(left===0)close()};
    const interval=setInterval(tick,100);
    document.addEventListener("visibilitychange",tick);
    return()=>{clearInterval(interval);document.removeEventListener("visibilitychange",tick)};
  },[dialog,prepared,scanLoaded]);
  useEffect(()=>{
    if(dialog!=="pdf"||!prepared||!engine.current)return;
    const controller=new AbortController();job.current=controller;const lib=engine.current;
    setPdf(null);setPdfError(false);setPercent(0);
    void lib.classroomPDF(prepared,title,locale,count,n=>{if(!controller.signal.aborted)setPercent(n)},controller.signal).then(blob=>{
      if(controller.signal.aborted||!mounted.current)return;
      setPdf(blob);lib.downloadBlob(blob,safeFilename(resourceKey,locale,count));
    }).catch(()=>{if(!controller.signal.aborted&&mounted.current)setPdfError(true)});
    return()=>controller.abort();
  },[dialog,prepared,count,retry,title,locale,resourceKey]);
  function shareQR(){
    if(!prepared||shareFlight.current)return;
    setMenu(false);setStatus("");
    const file=new File([prepared.png],safeFilename(resourceKey,locale),{type:"image/png"});
    const data:ShareData={title,text:title+" · "+languageName(locale)+"\n"+prepared.url,files:[file]};
    // The native call must happen synchronously in the original click gesture.
    // No await, fetch or QR generation before invoking the OS share sheet.
    try{
      if(typeof navigator.share==="function"&&typeof navigator.canShare==="function"&&navigator.canShare(data)){
        shareFlight.current=true;
        void navigator.share(data).then(()=>{if(mounted.current){setStatus(t("shared"));trigger.current?.focus()}}).catch(e=>{
          if(mounted.current){if(e?.name!=="AbortError")setDialog("share");else trigger.current?.focus()}
        }).finally(()=>{shareFlight.current=false});
        return;
      }
    }catch{shareFlight.current=false}
    setDialog("share");
  }
  function shareLink(){
    if(!prepared||typeof navigator.share!=="function"||shareFlight.current)return;
    try{
      shareFlight.current=true;
      void navigator.share({title,text:title+" · "+languageName(locale),url:prepared.url}).then(()=>{if(mounted.current)setStatus(t("linkShared"))}).catch(e=>{if(mounted.current&&e?.name!=="AbortError")setStatus(t("fallback"))}).finally(()=>{shareFlight.current=false});
    }catch{shareFlight.current=false;setStatus(t("fallback"))}
  }
  async function copy(){
    if(!prepared)return;
    try{await navigator.clipboard.writeText(prepared.url);if(mounted.current)setStatus(t("copied"))}
    catch{const input=document.getElementById(menuId+"-link") as HTMLInputElement|null;input?.focus();input?.select()}
  }
  const busy=loading&&!prepared;
  return <div className={s.root} ref={root} dir={locale==="ar"?"rtl":"ltr"} data-kidflix-easy-qr="r10">
    <div className={s.bar}>
    <button ref={trigger} type="button" className={s.trigger} aria-expanded={menu} aria-controls={menuId} onClick={toggle}>
      <span className={s.triggerIcon}><QrCode size={24}/></span>
      <span className={s.triggerText}><strong>{t("easy")} <span className={s.badge}>{t("badge")}</span></strong><small>{t("hint")}</small></span>
      <ChevronDown className={menu?s.expanded:undefined} size={17}/>
    </button>
    <div className={s.shortcuts}>
      <button type="button" title={t("scan")} onClick={()=>open("scan")}><ScanLine size={16}/><span>{locale==="fr"?"Scanner":locale==="ar"?"مسح":"Scan"}</span></button>
      <button type="button" title={t("share")} onClick={()=>{if(prepared)shareQR();else{setMenu(true);setStatus("");void prepare()}}}><Share2 size={16}/><span>{locale==="fr"?"Partager":locale==="ar"?"مشاركة":"Share"}</span></button>
      <button type="button" title={t("cards")} aria-expanded={menu} aria-controls={menuId} onClick={()=>{setMenu(true);setStatus("");void prepare();requestAnimationFrame(()=>root.current?.querySelector<HTMLButtonElement>("[data-qr-count]")?.focus())}}><Printer size={16}/><span>{locale==="fr"?"Imprimer":locale==="ar"?"طباعة":"Print"}</span></button>
    </div>
    <button type="button" className={s.moreToggle} aria-label={t("easy")+" · "+t("hint")} aria-expanded={menu} aria-controls={menuId} onClick={toggle}><ChevronDown className={menu?s.expanded:undefined} size={17}/></button>
    </div>
    {menu?<div id={menuId} className={s.menu}>
      <button type="button" data-qr-action="scan" onClick={()=>open("scan")}><ScanLine size={19}/><span><strong>{t("scan")}</strong><small>{t("scanHint")}</small></span><span className={s.micro}>{fmt.format(QR_SECONDS)} {t("seconds")}</span></button>
      <button type="button" data-qr-action="share" disabled={!prepared} onClick={shareQR}><Share2 size={19}/><span><strong>{t("share")}</strong><small>{t("shareHint")}</small></span>{busy?<LoaderCircle className={s.spin} size={16}/>:null}</button>
      <div className={s.menuHeading}><Printer size={15}/>{t("cards")}</div>
      {([4,8,16] as const).map(n=>{const g=classroomGrid(n);return <button type="button" key={n} data-qr-count={n} onClick={()=>openPDF(n)}><span className={s.gridIcon} aria-hidden="true" style={{gridTemplateColumns:"repeat("+g.columns+",1fr)"}}>{Array.from({length:n},(_,i)=><i key={i}/>)}</span><span><strong>{t("cards")} ×{fmt.format(n)}</strong><small>{t("sheet")}</small></span><span className={s.micro}>PDF</span></button>})}
      {error?<div role="alert" className={s.error}>{t("failed")} <button type="button" onClick={()=>void prepare()}>{t("retry")}</button></div>:null}
      <div className={s.free}><CheckCircle2 size={12}/>{t("free")}</div>
    </div>:null}
    {!dialog&&status?<p className={s.status} role="status">{status}</p>:null}
    {dialog&&typeof document!=="undefined"?createPortal(<div className={s.portal}><Modal locale={locale} title={t(dialog==="scan"?"scan":dialog==="share"?"share":"cards")} onClose={close}>
      <div className={s.dialog} data-qr-dialog={dialog} dir={locale==="ar"?"rtl":"ltr"}>
        <h3>{title}</h3><span className={s.language}>{t("language")} · {languageName(locale)}</span>
        {!prepared?<div className={s.wait} role={error?"alert":"status"}>
          {error?<><p>{t("failed")}</p><button type="button" className={s.primary} onClick={()=>void prepare()}>{t("retry")}</button></>:<><LoaderCircle size={30} className={s.spin}/><p>{t("loading")}</p></>}
        </div>:dialog==="scan"?<>
          <div className={s.scanLabel}><ScanLine size={19}/>{t("scanMe")}</div>
          <img className={s.symbol} src={prepared.dataUrl} alt={t("scan")+" · "+title+" · "+languageName(locale)} onLoad={()=>setScanLoaded(true)}/>
          <div className={s.countdown}><span>{t("closes")}</span><strong>{fmt.format(seconds)} {t("seconds")}</strong></div>
          <progress className={s.progress} value={seconds} max={QR_SECONDS} aria-label={t("closes")}/>
        </>:dialog==="share"?<>
          <img className={s.shareSymbol} src={prepared.dataUrl} alt={t("scan")+" · "+title}/>
          <p className={s.explain}>{t("fallback")}</p>
          <button className={s.primary} type="button" onClick={()=>engine.current?.downloadBlob(prepared.png,safeFilename(resourceKey,locale))}><Download size={17}/>{t("download")}</button>
          {typeof navigator.share==="function"?<button className={s.secondary} type="button" onClick={shareLink}><Share2 size={17}/>{locale==="fr"?"Partager le lien":locale==="ar"?"مشاركة الرابط":"Share link"}</button>:null}
          <input id={menuId+"-link"} className={s.link} data-qr-link readOnly value={prepared.url} dir="ltr" aria-label={t("copy")} onFocus={e=>e.currentTarget.select()}/>
          <button className={s.secondary} type="button" onClick={()=>void copy()}><Copy size={17}/>{t("copy")}</button>
          {status?<p role="status" className={s.status}>{status}</p>:null}
        </>:<>
          <div className={s.pdfPreview} aria-hidden="true" style={{gridTemplateColumns:"repeat("+classroomGrid(count).columns+",1fr)"}}>{Array.from({length:count},(_,i)=><div key={i}><img src={prepared.dataUrl} alt=""/></div>)}</div>
          <strong>{t("cards")} ×{fmt.format(count)} · A4</strong>
          <div className={s.countdown}><span>{pdfError?t("pdfFailed"):pdf?t("complete"):t("generating")}</span><strong>{fmt.format(percent)}%</strong></div>
          <progress className={s.progress} value={percent} max={100} aria-label={t("generating")}/>
          {pdfError?<button type="button" className={s.primary} onClick={()=>setRetry(n=>n+1)}>{t("retry")}</button>:pdf?<button type="button" className={s.primary} onClick={()=>engine.current?.downloadBlob(pdf,safeFilename(resourceKey,locale,count))}><Download size={17}/>{t("downloadAgain")}</button>:null}
        </>}
      </div>
    </Modal></div>,document.body):null}
  </div>;
}
