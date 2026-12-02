"use client";
import Link from "next/link";
import { TrendingUp } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type KeyboardEvent } from "react";
import { I } from "../Icons";
import { path, tr, world, type Locale, type Resource, type Tri } from "../catalogue";
import { useGuest } from "../continuity";
import { usePersonal } from "../journey/store";
import { emitVisitor } from "../journey/events";
import { CardShare } from "./Social";
import { ErrorNote } from "./shared";
import { obj, str, type Row } from "./model";
import { RAIL_LIMIT, RAIL_SPEED, railX, railMayMove, wrap } from "./discovery-motion";
import s from "./discovery-r9.module.css";

type Shelf = "recommended"|"weekly";
const labels:Record<string,readonly [Tri,Tri,string]> = {
  documents:[["Reading","Lecture","قراءة"],["Read","Lire","اقرأ"],"BookOpen"],
  printables:[["Printable","À imprimer","للطباعة"],["Discover","Découvrir","اكتشف"],"Printer"],
  stories:[["Story","Histoire","حكاية"],["Read","Lire","اقرأ"],"BookOpen"],
  learning:[["Course","Cours","دورة"],["Discover","Découvrir","اكتشف"],"GraduationCap"],
  video:[["Video","Vidéo","فيديو"],["Watch","Regarder","شاهد"],"Play"],
  audio:[["Audio","Audio","صوت"],["Listen","Écouter","استمع"],"Headphones"],
  "visual-cards":[["Flashcards","Flashcards","بطاقات"],["Discover","Découvrir","اكتشف"],"Layers"],
  presentations:[["Presentation","Présentation","عرض"],["Explore","Explorer","استكشف"],"Presentation"],
  assessments:[["Quiz","Quiz","اختبار"],["Start","Commencer","ابدأ"],"ClipboardCheck"],
  activities:[["Activity","Activité","نشاط"],["Start","Commencer","ابدأ"],"Puzzle"],
  tools:[["Tool","Outil","أداة"],["Explore","Explorer","استكشف"],"Calculator"],
  planners:[["Planner","Planning","مخطط"],["Discover","Découvrir","اكتشف"],"CalendarDays"],
  forms:[["Questionnaire","Questionnaire","استبيان"],["Open","Ouvrir","افتح"],"ListChecks"],
  community:[["Archive","Archives","أرشيف"],["Explore","Explorer","استكشف"],"Users"],
  commerce:[["Resource","Ressource","مورد"],["Discover","Découvrir","اكتشف"],"Package"],
  bundles:[["Pathway","Parcours","مسار"],["Start","Commencer","ابدأ"],"Route"],
};
const finite=(n:unknown):n is number=>typeof n==="number"&&Number.isFinite(n)&&n>=0;
const safeCount=(n:unknown):n is number=>finite(n)&&Number.isSafeInteger(n);
function RichCard({item,locale,shelf}:{item:Resource;locale:Locale;shelf:Shelf}) {
  const guest=useGuest(), saved=guest.saved.includes(item.key), w=world(item.family)!;
  const [category,cta,icon]:readonly [Tri,Tri,string]=labels[item.family]||[w.title,w.short,w.icon];
  const href=path(locale,"/experience/"+item.key), fmt=new Intl.NumberFormat(locale);
  const age=finite(item.ageMin)&&finite(item.ageMax)&&item.ageMax>=item.ageMin?fmt.format(item.ageMin)+"–"+fmt.format(item.ageMax)+" "+tr(["yrs","ans","سنوات"],locale):"";
  const duration=finite(item.duration)&&item.duration>0?fmt.format(item.duration)+" "+tr(["min","min","د"],locale):"";
  const facts=(Array.isArray(item.discoveryFacts)?item.discoveryFacts:[]).filter(x=>x&&typeof x.label==="string"&&x.label.trim()&&typeof x.icon==="string");
  const formats=[...new Set(item.formats.map(f=>f.toUpperCase()).filter(f=>["PDF","PNG","JPEG","WEBP","MP3","MP4","HTML"].includes(f)))];
  const primary=facts[0];
  const difficulty:Record<string,Tri>={introductory:["Introductory","Initiation","تمهيدي"],developing:["Developing","En développement","قيد التطور"],confident:["Confident","Autonome","متمكن"],advanced:["Advanced","Avancé","متقدم"]};
  const level=Object.hasOwn(difficulty,item.difficulty)?tr(difficulty[item.difficulty],locale):"";
  return <article className={s.card} data-r9-card={item.key} dir={locale==="ar"?"rtl":"ltr"}>
    <div className={s.cover}>
      <Link href={href} tabIndex={-1} aria-hidden="true" draggable={false}>
        {item.image?<img src={item.image} alt="" loading="lazy" decoding="async" draggable={false}/>:<I name={w.icon} size={54}/>}
      </Link>
      <span className={s.category}><I name={w.icon} size={14}/>{tr(category,locale)}</span>
      {age?<span className={s.age}>{age}</span>:null}
      {primary||duration?<span className={s.coverFact}><I name={primary?.icon||"Clock"} size={13}/>{primary?.label||duration}</span>:null}
    </div>
    <div className={s.copy}>
      <div className={s.titleRow}>
        <Link href={href} className={s.title} title={item.title}>{item.title}</Link>
        <div className={s.actions}>
          <button type="button" aria-pressed={saved} aria-label={tr(saved?["Saved","Enregistré","محفوظ"]:["Save","Enregistrer","حفظ"],locale)+" · "+item.title} onClick={()=>guest.toggle(item.key)}><I name={saved?"BookmarkCheck":"Bookmark"} size={17}/></button>
          <CardShare inline resourceKey={item.key} title={item.title} locale={locale}/>
        </div>
      </div>
      {item.summary?<p className={s.summary} title={item.summary}>{item.summary}</p>:<div className={s.summary} aria-hidden="true"/>}
      <div className={s.metadata}>
        <div className={s.factLine}>
          {age?<span><I name="Users" size={13}/>{age}</span>:null}
          {duration?<span><I name="Clock" size={13}/>{duration}</span>:null}
          {level?<span title={level}><I name="Target" size={13}/>{level}</span>:null}
        </div>
        {facts.length?<div className={s.factLine}>{facts.map((f,i)=><span key={i} title={f.label}><I name={f.icon} size={13}/>{f.label}</span>)}</div>:null}
        {item.subject?<div className={s.subject} title={item.subject}><I name="Target" size={12}/>{item.subject}</div>:null}
        <div className={s.bottomFacts}>
          <div className={s.formats}>{formats.map(f=><span key={f} data-format={f}>{f}</span>)}</div>
          <div className={s.metrics}>
            {safeCount(item.loveCount)?<span className={s.likes} title={tr(["Recorded hearts","J’aime enregistrés","إعجابات مسجلة"],locale)}><I name="Heart" size={14}/>{fmt.format(item.loveCount)}</span>:null}
            {shelf==="weekly"&&safeCount(item.recentStarts)&&item.recentStarts>=5?<span className={s.starts} title={tr(["Qualified starts in 7 days","Démarrages sur 7 jours","بدايات خلال ٧ أيام"],locale)}><TrendingUp size={14}/>{fmt.format(item.recentStarts)}</span>:null}
          </div>
        </div>
      </div>
      <Link href={href} className={s.cta}><I name={icon} size={16}/>{tr(cta,locale)}</Link>
    </div>
  </article>;
}
function MotionRail({items,locale,title,shelf,m}:{items:Resource[];locale:Locale;title:string;shelf:Shelf;m:Row}) {
  const track=useRef<HTMLDivElement>(null), offset=useRef(0), layout=useRef({step:0,cycle:0,loop:false}), last=useRef(0), paused=useRef(false), active=useRef(false), keyboardFocus=useRef(false);
  const pointer=useRef({id:-1,x:0,y:0,offset:0,moved:false});
  const suppressClick=useRef(false);
  const [overflow,setOverflow]=useState(false);
  const mark=()=>{last.current=performance.now()};
  const paint=()=>{
    const el=track.current;if(!el)return;
    const {step,cycle,loop}=layout.current;
    offset.current=wrap(offset.current,cycle);
    Array.from(el.children).forEach((child,i)=>{
      (child as HTMLElement).style.transform="translate3d("+railX(i,step,items.length,offset.current,loop)+"px,0,0)";
    });
  };
  const shift=(delta:number)=>{mark();if(layout.current.loop){offset.current+=delta;paint()}};
  const keyList=items.map(x=>x.key).join("|");
  useLayoutEffect(()=>{
    const el=track.current;if(!el)return;
    let visible=false, frame=0, previous=0;
    const media=matchMedia("(prefers-reduced-motion: reduce)");
    const resize=()=>{
      const first=el.firstElementChild as HTMLElement|null;if(!first)return;
      const step=first.getBoundingClientRect().width+8, cycle=step*el.children.length;
      const loop=el.children.length>1&&cycle-8>el.clientWidth+1;
      layout.current={step,cycle,loop};setOverflow(loop);
      if(!loop)offset.current=0;
      paint();
    };
    offset.current=0;mark();resize();
    const ro=new ResizeObserver(resize);ro.observe(el);if(el.firstElementChild)ro.observe(el.firstElementChild);
    const io=new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);previous=0;if(visible&&!frame)frame=requestAnimationFrame(tick);if(!visible&&frame){cancelAnimationFrame(frame);frame=0}},{threshold:0.05});
    function tick(now:number){
      frame=0;
      if(!visible)return;
      const dt=previous?Math.min(50,now-previous):0;previous=now;
      const dialog=!!document.querySelector('[role="dialog"]');
      if(layout.current.loop&&railMayMove(visible&&!document.hidden,media.matches,active.current||keyboardFocus.current||dialog,paused.current,now,last.current)){
        offset.current+=RAIL_SPEED*dt/1000;paint();
      } else if(dialog)last.current=now;
      frame=requestAnimationFrame(tick);
    }
    io.observe(el);
    const wheel=(e:WheelEvent)=>{
      const delta=e.shiftKey?e.deltaY||e.deltaX:e.deltaX;
      if(!layout.current.loop||!delta||(!e.shiftKey&&Math.abs(e.deltaX)<Math.abs(e.deltaY)))return;
      e.preventDefault();shift(delta*(e.deltaMode===1?16:e.deltaMode===2?el.clientWidth:1));
    };
    const release=(e:globalThis.PointerEvent)=>{if(pointer.current.id===e.pointerId){active.current=false;pointer.current.id=-1;mark()}};
    const visibility=()=>{previous=0;mark()};
    el.addEventListener("wheel",wheel,{passive:false});
    window.addEventListener("pointerup",release);window.addEventListener("pointercancel",release);
    document.addEventListener("visibilitychange",visibility);
    return()=>{ro.disconnect();io.disconnect();if(frame)cancelAnimationFrame(frame);el.removeEventListener("wheel",wheel);window.removeEventListener("pointerup",release);window.removeEventListener("pointercancel",release);document.removeEventListener("visibilitychange",visibility)};
  },[keyList]);
  const down=(e:PointerEvent<HTMLDivElement>)=>{
    if(!e.currentTarget.contains(e.target as Node)||!e.isPrimary||e.button!==0)return;
    suppressClick.current=false;mark();active.current=true;
    pointer.current={id:e.pointerId,x:e.clientX,y:e.clientY,offset:offset.current,moved:false};
  };
  const move=(e:PointerEvent<HTMLDivElement>)=>{
    if(!e.currentTarget.contains(e.target as Node))return;
    mark();const p=pointer.current;if(p.id!==e.pointerId||!layout.current.loop)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(!p.moved&&Math.abs(dx)>7&&Math.abs(dx)>Math.abs(dy)){
      p.moved=true;suppressClick.current=true;e.currentTarget.setPointerCapture(e.pointerId);
    }
    if(p.moved){e.preventDefault();offset.current=p.offset-dx;paint()}
  };
  const end=(e:PointerEvent<HTMLDivElement>)=>{
    if(pointer.current.id===e.pointerId){active.current=false;pointer.current.id=-1;mark()}
    if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
  };
  const key=(e:KeyboardEvent<HTMLDivElement>)=>{
    if(e.target!==e.currentTarget)return;
    if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();shift(layout.current.step*(e.key==="ArrowRight"?1:-1))}
    if(e.key==="Home"||e.key==="End"){e.preventDefault();offset.current=e.key==="Home"?0:(items.length-1)*layout.current.step;mark();paint()}
    if(e.key===" "){e.preventDefault();paused.current=!paused.current;mark()}
  };
  const jump=(n:number)=>shift(n*layout.current.step*Math.max(1,Math.floor((track.current?.clientWidth||0)/layout.current.step)-1));
  const subtitle=shelf==="recommended"?tr(["Discover more experiences related to this resource.","Notre sélection d’expériences éducatives à découvrir.","اكتشف المزيد من التجارب التعليمية ذات الصلة."],locale):tr(["Most started experiences over the last 7 days.","Les expériences les plus commencées au cours des 7 derniers jours.","التجارب الأكثر بدءًا خلال الأيام السبعة الماضية."],locale);
  const query=new URLSearchParams();
  if(m.audience)query.set("audience",m.audience);
  if(shelf==="weekly")query.set("sort","popular");
  else if(str(obj(m.definition).subject))query.set("subject",obj(m.definition).subject);
  const all=path(locale,"/explore")+(query.size?"?"+query.toString():"");
  return <section className={s.shelf} data-shelf={shelf} aria-label={title}>
    <header className={s.header}>
      <div className={s.heading}>{shelf==="weekly"?<TrendingUp size={28}/>:<I name="Star" size={28}/>}<h2>{title}</h2></div>
      <p>{subtitle}</p>
      <div className={s.controls}>
        <Link href={all}>{tr(["View all","Tout voir","عرض الكل"],locale)}<I name={locale==="ar"?"ChevronLeft":"ChevronRight"} size={16}/></Link>
        <button type="button" disabled={!overflow} onClick={()=>jump(-1)} aria-label={tr(["Move left","Défiler à gauche","التمرير لليسار"],locale)}><I name="ChevronLeft" size={19}/></button>
        <button type="button" disabled={!overflow} onClick={()=>jump(1)} aria-label={tr(["Move right","Défiler à droite","التمرير لليمين"],locale)}><I name="ChevronRight" size={19}/></button>
      </div>
    </header>
    <div className={s.viewport}>
      <div ref={track} className={s.track} dir="ltr" tabIndex={0} role="region" aria-label={title+" · "+tr(["Arrow keys to browse; Space toggles automatic motion.","Flèches pour parcourir ; espace pour arrêter ou relancer le défilement.","استخدم الأسهم للتصفح والمسافة لإيقاف الحركة أو استئنافها."],locale)}
        onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} onKeyDown={key} onDragStart={e=>e.preventDefault()}
        onFocusCapture={e=>{
          const target=e.target as HTMLElement;if(!e.currentTarget.contains(target))return;
          keyboardFocus.current=target.matches(":focus-visible");mark();
          const card=target.closest<HTMLElement>("[data-r9-card]"),el=track.current;
          if(card&&el&&layout.current.loop){const x=card.getBoundingClientRect(),v=el.getBoundingClientRect();if(x.left<v.left-1||x.right>v.right+1){offset.current=Array.from(el.children).indexOf(card)*layout.current.step;paint()}}
        }}
        onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget)){keyboardFocus.current=false;mark()}}}
        onClickCapture={e=>{
          if(!e.currentTarget.contains(e.target as Node))return;
          if(e.detail>0&&suppressClick.current){e.preventDefault();e.stopPropagation();suppressClick.current=false;return}
          mark();if((e.target as HTMLElement).closest("a")?.getAttribute("href")?.startsWith("/kidflix/"))emitVisitor(m.key,locale,m.releaseId,"recommendation_open");
        }}>
        {items.map(item=><RichCard key={item.key} item={item} locale={locale} shelf={shelf}/>)}
      </div>
    </div>
  </section>;
}
function ShelfLoader({m,locale,shelf,context}:{m:Row;locale:Locale;shelf:Shelf;context:Row}) {
  const personal=usePersonal(), ref=useRef<HTMLDivElement>(null);
  const [rows,setRows]=useState<Resource[]|null>(null),[error,setError]=useState(false),[retry,setRetry]=useState(0);
  const title=shelf==="recommended"?tr(["Recommended for you","Recommandé pour vous","موصى به لك"],locale):tr(["Popular this week","Populaires cette semaine","الرائجة هذا الأسبوع"],locale);
  useEffect(()=>{
    const controller=new AbortController();let started=false;
    const load=async()=>{
      if(started)return;started=true;setError(false);
      try{
        const params=new URLSearchParams({locale,shelf,page:"1",complete:String(context.complete===true)});
        if(shelf==="recommended"&&typeof context.score==="number"&&Number.isFinite(context.score))params.set("score",String(context.score));
        const response=await fetch("/api/kidflix/experience/"+encodeURIComponent(m.key)+"/related?"+params,{signal:controller.signal});
        if(!response.ok)throw Error("DISCOVERY_UNAVAILABLE");
        const data=await response.json();
        if(!Array.isArray(data.rows)||data.rows.length>24)throw Error("INVALID_DISCOVERY");
        const valid=data.rows.filter((r:Resource)=>r&&typeof r.key==="string"&&r.key!==m.key&&typeof r.title==="string"&&!!world(r.family)&&Array.isArray(r.formats)&&r.formats.every(f=>typeof f==="string"));
        if(!controller.signal.aborted)setRows([...new Map<string,Resource>(valid.map((r:Resource)=>[r.key,r])).values()]);
      }catch{if(!controller.signal.aborted)setError(true)}
    };
    const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();void load()}},{rootMargin:"400px"});
    if(ref.current)observer.observe(ref.current);
    return()=>{observer.disconnect();controller.abort()};
  },[m.key,locale,shelf,context.score,context.complete,retry]);
  const items=(rows||[]).filter(r=>shelf==="weekly"||!personal.data.activity.some(a=>a.key===r.key&&a.locale===locale&&a.complete)).slice(0,RAIL_LIMIT);
  if(rows&&!items.length&&!error)return null;
  return <div ref={ref} className={s.loader}>
    {items.length?<MotionRail items={items} locale={locale} title={title} shelf={shelf} m={m}/>:error?<ErrorNote locale={locale} retry={()=>setRetry(n=>n+1)}/>:<div className={s.loading} role="status">{title} · {tr(["Loading…","Chargement…","جارٍ التحميل…"],locale)}</div>}
  </div>;
}
export function DiscoveryExperience({m,locale,context}:{m:Row;locale:Locale;context:Row}) {
  return <div className={s.discovery} id="kidflix-related" data-kidflix-discovery="r9" dir={locale==="ar"?"rtl":"ltr"}>
    <ShelfLoader key={m.key+locale+"recommended"+String(context.score)+String(context.complete)} m={m} locale={locale} shelf="recommended" context={context}/>
    <ShelfLoader key={m.key+locale+"weekly"} m={m} locale={locale} shelf="weekly" context={{}}/>
  </div>;
}
