"use client";
import { CardShare } from "./Social";
import Link from "next/link";
import { Eye } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
} from "react";
import { I } from "../Icons";
import { path, tr, world, type Locale, type Resource } from "../catalogue";
import { useGuest } from "../continuity";
import { obj, type Row } from "./model";
import { t } from "./copy";
import s from "./detail.module.css";
import { DiscoveryExperience } from "./DiscoveryExperience";
/** Only skill recommendations fetch their own published, privacy-thresholded view totals. */
function SkillCardMetrics({item,locale}:{item:Resource;locale:Locale}){
  const target=useRef<HTMLDivElement>(null);
  const [visible,setVisible]=useState(false);
  const [views,setViews]=useState<number|null|undefined>(undefined);
  useEffect(()=>{
    const el=target.current;
    if(!el)return;
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting)){setVisible(true);observer.disconnect()}
    },{rootMargin:"160px"});
    observer.observe(el);
    return()=>observer.disconnect();
  },[item.key]);
  useEffect(()=>{
    if(!visible||!item.releaseId)return;
    const controller=new AbortController();
    setViews(undefined);
    void fetch("/api/kidflix/experience/"+encodeURIComponent(item.key)+"/engagement?locale="+encodeURIComponent(locale),{
      credentials:"same-origin",signal:controller.signal
    }).then(async response=>{
      if(!response.ok)throw Error("METRICS_UNAVAILABLE");
      const data:unknown=await response.json();
      if(!data||typeof data!=="object"||Array.isArray(data))throw Error("INVALID_METRICS");
      const v=data as Record<string,unknown>;
      if(v.available!==true||v.threshold!==5||!(v.views===null||(typeof v.views==="number"&&Number.isSafeInteger(v.views)&&v.views>=5)))throw Error("INVALID_METRICS");
      if(!controller.signal.aborted)setViews(v.views as number|null);
    }).catch(()=>{if(!controller.signal.aborted)setViews(undefined)});
    return()=>controller.abort();
  },[visible,item.key,item.releaseId,locale]);
  const likes=typeof item.loveCount==="number"&&Number.isSafeInteger(item.loveCount)&&item.loveCount>=0?item.loveCount:null;
  return <div ref={target} className={s.skillMetrics} aria-label={tr(["Community activity","Activité de la communauté","نشاط المجتمع"],locale)}>
    {likes!==null?<span title={tr(["Hearts","Cœurs","إعجابات"],locale)}><I name="Heart" size={12}/><strong>{new Intl.NumberFormat(locale).format(likes)}</strong><small>{tr(["likes","j’aime","إعجاب"],locale)}</small></span>:null}
    {views!==undefined?<span title={tr(["Consented resource views","Vues de la ressource avec consentement","مشاهدات المورد بموافقة"],locale)}><Eye size={12}/><strong>{views===null?"<5":new Intl.NumberFormat(locale).format(views)}</strong><small>{tr(["views","vues","مشاهدات"],locale)}</small></span>:null}
  </div>;
}
export function ResourceCard({
  item,
  locale,
  reason,
  skillVariant=false,
}: {
  item: Resource & { facts?: Row };
  reason?: string;
  locale: Locale;
  skillVariant?: boolean;
}) {
  const w = world(item.family)!,
    guest = useGuest(),
    saved = guest.saved.includes(item.key),
    label = ["video"].includes(item.family)
      ? t("watch", locale)
      : item.family === "audio"
        ? t("listen", locale)
        : item.family === "documents"
          ? t("read", locale)
          : t("open", locale),
    facts = obj(item.facts);
  return (
    <article className={`${s.resourceCard} ${skillVariant?s.skillCard:""}`} data-family={item.family}>
      <div className={s.resourceImage}>
        <Link
          href={path(locale, "/experience/" + item.key)}
          tabIndex={-1}
          aria-hidden="true"
        >
          {item.image ? (
            <img src={item.image} alt="" loading="lazy" draggable={false} />
          ) : (
            <I name={w.icon} size={54} />
          )}
        </Link>
        <span className={s.resourceBadge} style={{ background: w.color }}>
          {tr(w.title, locale)}
        </span>
        <CardShare resourceKey={item.key} title={item.title} locale={locale} />
        <button
          className={s.heart}
          style={{ right: "auto", insetInlineEnd: 9 }}
          aria-label={t(saved ? "saved" : "save", locale) + " · " + item.title}
          aria-pressed={saved}
          onClick={() => guest.toggle(item.key)}
        >
          <I name="Bookmark" size={18} />
        </button>
      </div>
      <div className={s.resourceCopy}>
        <Link
          href={path(locale, "/experience/" + item.key)}
          className={s.resourceTitle}
        >
          {item.title}
        </Link>
        {reason ? <small>{reason}</small> : null}
        {item.summary ? <p>{item.summary}</p> : null}
        <div className={s.cardFacts}>
          {item.ageMin !== null && item.ageMax !== null ? (
            <span>
              {item.ageMin}–{item.ageMax}
            </span>
          ) : null}
          {item.duration ? <span>{item.duration} min</span> : null}
          {Object.entries(obj(facts.counts))
            .slice(0, 1)
            .map(([key, count]) => (
              <span key={key}>
                {String(count)} {key}
              </span>
            ))}
          {item.formats.map((format) => (
            <span key={format}>{format}</span>
          ))}
        </div>
        {skillVariant?<SkillCardMetrics item={item} locale={locale}/>:null}
        <Link
          href={path(locale, "/experience/" + item.key)}
          className={s.cardCTA}
        >
          {label} <I name="ArrowRight" size={15} />
        </Link>
      </div>
    </article>
  );
}

/** R9 replaces only the detail recommendation surface. */
export function DiscoveryRails({m,locale,context={}}:{m:Row;locale:Locale;context?:Row}) {
  return <DiscoveryExperience m={m} locale={locale} context={context}/>;
}
