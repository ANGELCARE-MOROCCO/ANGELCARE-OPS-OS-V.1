'use client'
import {useEffect,useId,useRef,useState,type ReactNode} from 'react'
import Link from '@/angelcare-marketplace/navigation-care-orbit/CareOrbitLink'
import {ArrowRight,Award,Bed,BookOpen,Building2,CalendarDays,Check,ClipboardCheck,Clock3,Eye,Gauge,GitCompareArrows,Heart,ImageOff,Info,Languages,Layers3,MapPin,MonitorSmartphone,Package,Play,ReceiptText,Ruler,Share2,SlidersHorizontal,Users,Utensils,Weight,X} from 'lucide-react'
import {ManagedImage} from '../marketplace-imagery/ManagedImage'
import {buildCardView,tr,type Atom,type CardItem} from './model'
import type {CatalogLocale} from '../catalog-discovery/types'
import {useCardEngagement} from './engagement'
import s from './approved-cards.module.css'

const icons={users:Users,clock:Clock3,calendar:CalendarDays,languages:Languages,map:MapPin,ruler:Ruler,weight:Weight,gauge:Gauge,clipboard:ClipboardCheck,receipt:ReceiptText,building:Building2,book:BookOpen,package:Package,layers:Layers3,award:Award,screen:MonitorSmartphone,sliders:SlidersHorizontal,play:Play,meal:Utensils,bed:Bed}
function Symbol({name}:{name:string}){const Icon=icons[name as keyof typeof icons]||Package;return <Icon aria-hidden="true"/>}
function Chip({atom}:{atom:Atom}){return <span className={s.chip} data-tone={atom.tone} title={atom.label}><Symbol name={atom.icon}/><span>{atom.value}</span></span>}
export type ApprovedCardProps={item:CardItem;locale:CatalogLocale;href?:string;ctaHref?:string;ctaLabel?:string;image?:ReactNode;onNavigate?:()=>void;onSave?:()=>void;onCompare?:()=>void;onPreview?:()=>void;saved?:boolean;compared?:boolean;busy?:boolean;compareBusy?:boolean;className?:string;attribution?:ReactNode;context?:ReactNode;previewAction?:ReactNode;dataAttributes?:Record<string,string|boolean|undefined>}
/** One visual authority for all four approved families. Native wrappers retain
 * selection controllers, detail paths, attribution and conversion authority. */
export function ApprovedOfferCard({item,locale,href:givenHref,ctaHref,ctaLabel,image,onNavigate,onSave,onCompare,onPreview,saved,compared,busy,compareBusy,className='',attribution,context,previewAction,dataAttributes}:ApprovedCardProps){
 const view=buildCardView(item,locale),href=givenHref||`/angelcare-marketplace/${locale}/marketplace/item/${encodeURIComponent(item.slug)}`
 const native=useCardEngagement(item,locale,!onSave||!onCompare),dialog=useRef<HTMLDialogElement>(null),previewButton=useRef<HTMLButtonElement>(null),heading=useId(),[open,setOpen]=useState(false),[shared,setShared]=useState(false),[shareError,setShareError]=useState(false),[failedImage,setFailedImage]=useState(false)
 const isSaved=saved??native.saved,isCompared=compared??native.compared,saveBusy=busy??native.saveBusy,comparisonBusy=compareBusy??busy??native.compareBusy
 useEffect(()=>{setFailedImage(false)},[item.media_url])
 useEffect(()=>{if(open)dialog.current?.showModal();else dialog.current?.close()},[open])
 function close(){setOpen(false);previewButton.current?.focus()}
 async function share(){setShareError(false);try{const url=new URL(href,window.location.origin).href;if(navigator.share)await navigator.share({title:item.name,url});else await navigator.clipboard.writeText(url);setShared(true)}catch(error){if(!(error instanceof Error&&error.name==='AbortError'))setShareError(true)}}
 const Kind=view.domain==='service'?CalendarDays:view.domain==='academy'?BookOpen:view.domain==='b2b'?Building2:Layers3
 const noteRows=view.notes.length?<div className={s.notes}>{view.notes.map(atom=><div key={atom.key} data-note={atom.key}><Symbol name={atom.icon}/><span>{atom.key==='pause_enabled'?atom.value:<><b>{atom.label}</b> : {atom.value}</>}</span></div>)}</div>:null
 const intro=<div className={s.intro}><div className={s.badges}><span className={s.kind} data-domain={view.domain}><Kind aria-hidden="true"/>{view.kind}</span><span className={s.status} data-blocked={view.blocked}>{view.stock?<Package aria-hidden="true"/>:<i/>}{view.status}</span></div><h3><Link href={href} onClick={onNavigate}>{item.name}</Link></h3>{item.short_description?<p>{item.short_description}</p>:null}{view.highlights.length?<div className={s.highlights} data-card-highlights="r1">{view.highlights.map(atom=><Chip key={atom.key} atom={atom}/>)}</div>:null}</div>
 return <div className={`${s.frame} ${className}`} data-approved-frame="r1" data-approved-large={dataAttributes?.['data-large']}>
  <article {...dataAttributes} className={s.card} data-approved-card="r1" data-card-domain={view.domain} data-card-schema={view.schema} dir={locale==='ar'?'rtl':'ltr'}>
   {attribution}<header className={s.header}><span className={s.brand}>AngelCare</span><button type="button" className={s.save} onClick={onSave||native.save} aria-pressed={isSaved} disabled={saveBusy} aria-label={tr(isSaved?['Retirer des favoris','Remove from saved','إزالة من المحفوظات']:['Enregistrer','Save','حفظ'],locale)+' · '+item.name}><Heart aria-hidden="true" fill={isSaved?'currentColor':'none'}/></button></header>
   <div className={s.opening}><Link className={s.image} href={href} onClick={onNavigate} aria-label={item.name}>{image!==undefined?image:item.media_url&&!failedImage?<ManagedImage src={item.media_url} alt={item.name} loading="lazy" decoding="async" width={800} height={800} onError={()=>setFailedImage(true)}/>:<span className={s.noImage}><ImageOff aria-hidden="true"/>{item.name}</span>}</Link>{intro}</div>
   <div className={s.body}>
    {context}
    {view.facts.length?<dl className={s.facts}>{view.facts.map(atom=><div key={atom.key}><span className={s.symbol} data-tone={atom.tone}><Symbol name={atom.icon}/></span><div><dt>{atom.label}</dt><dd>{atom.value}</dd></div></div>)}</dl>:null}
    {view.domain==='academy'?noteRows:null}
    {view.strips.map(strip=><div className={s.strip} key={strip.key} data-strip={strip.key}>{strip.label?<strong>{strip.label}</strong>:null}<div>{strip.values.map(atom=><Chip key={atom.key} atom={atom}/>)}</div>{strip.key==='variants'?<small>{tr(['Éditions ou variantes distinctes, selon les options.','Separate editions or variants, subject to options.','إصدارات أو خيارات مستقلة حسب الاختيار.'],locale)}</small>:null}</div>)}
    {view.domain!=='academy'?noteRows:null}
    {view.schema==='home-childcare-recurring'?<div className={s.notice}><Info aria-hidden="true"/><span><b>{tr(['Offre proposée','Offered service','الخدمة المقترحة'],locale)}</b> {tr(['(service de garde récurrente). Certaines conditions s’appliquent. Aucune disponibilité d’intervenant n’est garantie.','(recurring childcare). Conditions apply. Caregiver availability is not guaranteed.','(رعاية متكررة). تطبق شروط معينة ولا يتم ضمان توفر مقدم الرعاية.'],locale)}</span></div>:null}
    <div className={s.commercial}><strong className={s.price} data-domain={view.domain}>{view.priceParts?<>{view.priceParts.lead?<small className={s.priceLead}>{view.priceParts.lead}</small>:null}<span>{view.priceParts.amount}</span>{view.priceParts.unit?<small className={s.priceUnit}>{view.priceParts.unit}</small>:null}</>:view.price}</strong><Link className={s.cta} href={view.blocked?href:ctaHref||href} onClick={onNavigate}>{ctaLabel||view.cta}<ArrowRight aria-hidden="true"/></Link></div>
    <footer className={s.utilities}><button ref={previewButton} type="button" onClick={()=>onPreview?onPreview():setOpen(true)}><Eye aria-hidden="true"/>{tr(['Aperçu','Preview','معاينة'],locale)}</button><button type="button" aria-pressed={isCompared} disabled={comparisonBusy} onClick={onCompare||native.compare}>{isCompared?<Check aria-hidden="true"/>:<GitCompareArrows aria-hidden="true"/>}{tr(['Comparer','Compare','مقارنة'],locale)}</button><button type="button" onClick={()=>void share()}><Share2 aria-hidden="true"/>{tr(shared?['Copié','Copied','تم النسخ']:['Partager','Share','مشاركة'],locale)}</button></footer>
    {native.error||shareError?<p className={s.feedback} role="status">{native.error||tr(['Le partage n’a pas abouti. Réessayez.','Sharing failed. Please retry.','تعذرت المشاركة. حاول مجدداً.'],locale)}</p>:null}
   </div>
  </article>
  <dialog ref={dialog} className={s.dialog} aria-labelledby={heading} onCancel={event=>{event.preventDefault();close()}} onClick={event=>{if(event.target===event.currentTarget)close()}}><header><h2 id={heading}>{item.name}</h2><button type="button" onClick={close} aria-label={tr(['Fermer','Close','إغلاق'],locale)}><X/></button></header>{open?<><p>{item.short_description}</p><dl>{[...view.highlights,...view.facts,...view.notes].map(atom=><div key={atom.key}><dt>{atom.label}</dt><dd>{atom.value}</dd></div>)}</dl>{previewAction}<Link className={s.cta} href={href}>{view.cta}<ArrowRight/></Link></>:null}</dialog>
 </div>
}
