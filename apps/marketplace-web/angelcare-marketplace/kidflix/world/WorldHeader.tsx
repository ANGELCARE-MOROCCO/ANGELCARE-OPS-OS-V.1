"use client";
import {PromoLogo} from "../../promo-studio/Runtime";
import {Artwork} from "../imagery/Runtime";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
  type CSSProperties,
  type PointerEvent,
  type KeyboardEvent,
} from "react";
import { Search, LayoutGrid, X } from "lucide-react";
import { I } from "../Icons";
import { railX, wrap, railMayMove } from "../detail/discovery-motion";
import {autoDelta,advanceMomentum,recordSwipe,releaseVelocity,HEADER_DRAG_THRESHOLD,type SwipeSample} from "./header-motion";
import { WORLDS, path, tr, type Locale } from "../catalogue";
import { PersonalNavigation } from "../personal/PersonalNavigation";
import { interpretSearch } from "../journey/contract";
import { navigateKidFlix } from "../navigation-events";
import { discoveryHref, localizedHref, routeFamily } from "./model";
import s from "./shell.module.css";
export function CategoryMark({ index }: { index: number }) {
  const w=WORLDS[index];
  return <Artwork kind="sprite" slot={`shared.header.category.${w.key}`} section="Shared category navigation" label={w.title[0]} className={s.categoryMark} aria-hidden="true" style={{color:w.color}}>
    <I name={w.icon} size={28} strokeWidth={2.5}/>
  </Artwork>;
}
function CategoryTitle({title}:{title:string}){
  const box=useRef<HTMLSpanElement>(null),text=useRef<HTMLSpanElement>(null);
  useEffect(()=>{
    const b=box.current,t=text.current;if(!b||!t)return;
    const measure=()=>{
      const n=Math.max(0,t.scrollWidth-b.clientWidth);
      b.dataset.overflow=n>1?"true":"false";
      b.style.setProperty("--title-shift",(-n)+"px");
      b.style.setProperty("--title-time",Math.max(3,n/15+2)+"s");
    };
    measure();const ro=new ResizeObserver(measure);ro.observe(b);ro.observe(t);
    document.fonts?.ready.then(()=>{if(b.isConnected)measure()});
    return()=>ro.disconnect();
  },[title]);
  return <span ref={box} className={s.categoryTitle}><span ref={text} dir="auto">{title}</span></span>;
}
// One real link per category. Physical motion stays right-to-left in all languages.
type RailPointer={id:number;x:number;y:number;start:number;axis:"pending"|"horizontal"|"vertical";kind:string;samples:SwipeSample[]};
export function HeaderCategoryRail({locale,family,paused,blocked}:{locale:Locale;family?:string;paused:boolean;blocked:boolean}){
  const rail=useRef<HTMLElement>(null),offset=useRef(0),step=useRef(0),loop=useRef(false),last=useRef(0),held=useRef(false),focused=useRef(false),hovered=useRef(false);
  const pointer=useRef<RailPointer|null>(null),suppress=useRef(false),velocity=useRef(0),dirty=useRef(true),autoSince=useRef(0);
  const mark=()=>{last.current=performance.now();autoSince.current=0;if(rail.current&&rail.current.dataset.hold!=="true")rail.current.dataset.hold="true"};
  const reduced=()=>matchMedia("(prefers-reduced-motion: reduce)").matches||document.documentElement.dataset.kidflixMotion==="no";
  const paint=()=>{
    const el=rail.current;if(!el)return;
    offset.current=wrap(offset.current,step.current*WORLDS.length);
    for(let i=0;i<el.children.length;i++){
      const child=el.children[i] as HTMLElement;
      child.style.transform=loop.current?"translate3d("+railX(i,step.current,WORLDS.length,offset.current,true)+"px,0,0)":"";
    }
    dirty.current=false;
  };
  const finish=(id:number,allowFling:boolean,x:number,t:number)=>{
    const p=pointer.current;if(!p||p.id!==id)return;
    pointer.current=null;held.current=false;
    if(allowFling&&p.axis==="horizontal"){
      const dx=x-p.x;
      offset.current=p.start-dx;dirty.current=true;
      if(p.samples.at(-1)?.x!==x)recordSwipe(p.samples,x,t);
      // Touch and pen get native-style kinetic motion; mouse keeps direct grab control.
      velocity.current=p.kind!=="mouse"&&!reduced()?releaseVelocity(p.samples,t):0;
    }else velocity.current=0;
    mark();
  };
  useEffect(()=>{
    const el=rail.current;if(!el)return;
    const small=matchMedia("(max-width:1000px)"),motion=matchMedia("(prefers-reduced-motion: reduce)");
    let frame=0,previous=0,visible=true;
    const resize=()=>{
      const first=el.firstElementChild as HTMLElement|null;
      if(!first)return;
      const next=small.matches,oldStep=step.current,oldLoop=loop.current;
      // Measure the compact category width before deciding whether circular wrapping is safe.
      el.dataset.loop=String(next);
      step.current=first.offsetWidth;
      // One completely offscreen slot is necessary to wrap without duplicating a visible link.
      loop.current=next&&step.current>0&&step.current*WORLDS.length>=el.clientWidth+step.current;
      el.dataset.loop=String(loop.current);
      if(oldLoop!==loop.current||oldStep!==step.current){pointer.current=null;held.current=false;velocity.current=0;}
      if(!loop.current)offset.current=0;
      paint();mark();
    };
    function tick(now:number){
      frame=0;if(!small.matches||!visible||document.hidden)return;
      const dt=previous?Math.max(0,Math.min(50,now-previous)):0;previous=now;
      const reduce=motion.matches||document.documentElement.dataset.kidflixMotion==="no";
      if(reduce||blocked||!loop.current)velocity.current=0;
      let phase="idle";
      if(loop.current&&pointer.current?.axis==="horizontal")phase="drag";
      else if(loop.current&&velocity.current!==0&&!held.current&&!focused.current&&!hovered.current){
        const next=advanceMomentum(velocity.current,dt);
        offset.current+=next.delta;velocity.current=next.velocity;dirty.current=true;
        mark();phase=velocity.current!==0?"momentum":"idle";
      }else{
        // A new input or focus must not resume an old fling later.
        if(held.current||focused.current||hovered.current)velocity.current=0;
        const may=loop.current&&railMayMove(visible,reduce,held.current||focused.current||hovered.current||blocked,paused,now,last.current);
        if(may){
          if(!autoSince.current)autoSince.current=now;
          const delta=autoDelta(dt,now-autoSince.current);
          if(delta){offset.current+=delta;dirty.current=true;}
          phase="auto";
        }else autoSince.current=0;
      }
      const hold=String(phase!=="auto");
      if(el!.dataset.hold!==hold)el!.dataset.hold=hold;
      if(el!.dataset.kfRailMotion!==phase)el!.dataset.kfRailMotion=phase;
      if(dirty.current)paint();
      frame=requestAnimationFrame(tick);
    }
    const sync=()=>{
      if(frame)cancelAnimationFrame(frame);frame=0;previous=0;
      if(!visible||document.hidden||!small.matches||motion.matches){velocity.current=0;if(!visible||document.hidden||!small.matches){pointer.current=null;held.current=false;}}
      mark();if(small.matches&&visible&&!document.hidden)frame=requestAnimationFrame(tick);
    };
    const ro=new ResizeObserver(resize);ro.observe(el);
    const io=new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);sync()});io.observe(el);
    const release=(e:globalThis.PointerEvent)=>finish(e.pointerId,e.type==="pointerup",e.clientX,e.timeStamp);
    const wheel=(e:WheelEvent)=>{
      if(!loop.current||(!e.shiftKey&&Math.abs(e.deltaX)<=Math.abs(e.deltaY)))return;
      const delta=e.shiftKey?e.deltaY||e.deltaX:e.deltaX;if(!delta)return;
      e.preventDefault();velocity.current=0;mark();offset.current+=delta*(e.deltaMode===1?16:e.deltaMode===2?el.clientWidth:1);dirty.current=true;
    };
    resize();sync();
    small.addEventListener("change",resize);small.addEventListener("change",sync);motion.addEventListener("change",sync);
    window.addEventListener("pointerup",release);window.addEventListener("pointercancel",release);
    document.addEventListener("visibilitychange",sync);el.addEventListener("wheel",wheel,{passive:false});
    return()=>{ro.disconnect();io.disconnect();if(frame)cancelAnimationFrame(frame);small.removeEventListener("change",resize);small.removeEventListener("change",sync);motion.removeEventListener("change",sync);window.removeEventListener("pointerup",release);window.removeEventListener("pointercancel",release);document.removeEventListener("visibilitychange",sync);el.removeEventListener("wheel",wheel);pointer.current=null;held.current=false;velocity.current=0;};
  },[locale,paused,blocked]);
  const down=(e:PointerEvent<HTMLElement>)=>{
    if(!loop.current||!e.isPrimary||e.button!==0)return;
    // Interrupt inertia at the currently rendered position, without a jump.
    velocity.current=0;held.current=true;suppress.current=false;mark();
    pointer.current={id:e.pointerId,x:e.clientX,y:e.clientY,start:offset.current,axis:"pending",kind:e.pointerType,samples:[{x:e.clientX,t:e.timeStamp}]};
  };
  const move=(e:PointerEvent<HTMLElement>)=>{
    const p=pointer.current;if(!loop.current||!p||p.id!==e.pointerId)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(p.axis==="pending"){
      if(Math.max(Math.abs(dx),Math.abs(dy))<HEADER_DRAG_THRESHOLD)return;
      if(Math.abs(dy)>=Math.abs(dx)){p.axis="vertical";suppress.current=true;return;}
      p.axis="horizontal";suppress.current=true;
      try{e.currentTarget.setPointerCapture(e.pointerId)}catch{/* The window release listener remains available. */}
    }
    if(p.axis!=="horizontal")return;
    e.preventDefault();mark();
    const samples=e.nativeEvent.getCoalescedEvents?.()||[];
    for(const sample of samples)recordSwipe(p.samples,sample.clientX,sample.timeStamp);
    recordSwipe(p.samples,e.clientX,e.timeStamp);
    offset.current=p.start-dx;dirty.current=true;
  };
  const end=(e:PointerEvent<HTMLElement>)=>{
    // Implicit capture may move from a child link to the rail; ignore that child's lost-capture event.
    if(e.type==="lostpointercapture"&&e.target!==e.currentTarget)return;
    finish(e.pointerId,e.type==="pointerup",e.clientX,e.timeStamp);
    if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
  };
  const key=(e:KeyboardEvent<HTMLElement>)=>{
    if(!loop.current)return;
    const links=Array.from(e.currentTarget.querySelectorAll<HTMLAnchorElement>("a"));
    const i=links.indexOf(e.target as HTMLAnchorElement);
    if(["ArrowRight","ArrowLeft","Home","End"].includes(e.key)){
      e.preventDefault();velocity.current=0;const n=e.key==="Home"?0:e.key==="End"?links.length-1:((Math.max(0,i)+(e.key==="ArrowRight"?1:-1)+links.length)%links.length);
      offset.current=n*step.current;paint();links[n]?.focus({preventScroll:true});mark();
    }
  };
  return <nav ref={rail} className={s.rail} data-kf-header-rail data-hold="true" aria-label={tr(["Resource categories","Catégories de ressources","فئات الموارد"],locale)}
    onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} onDragStart={e=>e.preventDefault()} onKeyDown={key}
    onPointerEnter={e=>{if(e.pointerType==="mouse"){hovered.current=true;velocity.current=0;mark()}}} onPointerLeave={()=>{hovered.current=false;mark()}}
    onFocusCapture={e=>{const a=(e.target as HTMLElement).closest("a");focused.current=(e.target as HTMLElement).matches(":focus-visible");if(focused.current)velocity.current=0;mark();if(a&&loop.current&&focused.current){const v=e.currentTarget.getBoundingClientRect(),r=a.getBoundingClientRect();if(r.left<v.left||r.right>v.right){offset.current=Array.from(e.currentTarget.children).indexOf(a)*step.current;paint()}}}}
    onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget)){focused.current=false;mark()}}}
    onClickCapture={e=>{if(e.detail>0&&suppress.current){e.preventDefault();e.stopPropagation();suppress.current=false;return}mark()}}>
    {WORLDS.map((world,index)=><Link key={world.key} href={path(locale,"/explore/"+world.key)} aria-current={family===world.key?"page":undefined} aria-label={tr(world.title,locale)} title={tr(world.title,locale)} data-kf-header-category={world.key} style={{"--category-color":world.color} as CSSProperties}><CategoryMark index={index}/><CategoryTitle title={tr(world.title,locale)}/></Link>)}
  </nav>;
}
export function WorldHeader({ locale }: { locale: Locale }) {
  const pathname = usePathname(),
    params = useSearchParams(),
    query = params.toString(),
    route = pathname + "?" + query;
  const family = routeFamily(pathname),
    searchValue = params.get("q") || "";
  const [search, setSearch] = useState(searchValue),
    [open, setOpen] = useState(false),
    [filter, setFilter] = useState(""),
    [hash, setHash] = useState(""),
    [mobileSearch,setMobileSearch]=useState(false),
    [motionPaused,setMotionPaused]=useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    opener = useRef<HTMLButtonElement>(null),
    searchToggle=useRef<HTMLButtonElement>(null),
    searchInput=useRef<HTMLInputElement>(null),
    id = useId(),
    titleId = useId(),
    searchId = useId();
  useEffect(() => {
    setSearch(searchValue);
    setOpen(false);
    setFilter("");setMobileSearch(false);
  }, [route, searchValue]);
  useEffect(()=>{try{setMotionPaused(localStorage.getItem("kidflix-header-motion")==="paused")}catch{}},[]);
  useEffect(()=>{if(mobileSearch)searchInput.current?.focus()},[mobileSearch]);
  useEffect(() => {
    const read = () => setHash(location.hash);
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [route]);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (!open) {
      if (element.open) element.close();
      return;
    }
    if (!element.open) element.showModal();
    element.querySelector("input")?.focus();
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
      if (element.open) element.close();
    };
  }, [open]);
  const results = WORLDS.filter((w) =>
    (tr(w.title, locale) + " " + tr(w.short, locale))
      .toLocaleLowerCase(locale)
      .includes(filter.trim().toLocaleLowerCase(locale)),
  );
  function submit(event: FormEvent) {
    event.preventDefault();setMobileSearch(false);
    navigateKidFlix(
      discoveryHref(locale, { ...interpretSearch(search), page: "1" }),
    );
  }
  function close() {
    setOpen(false);
  }
  function backdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target !== event.currentTarget) return;
    const r = event.currentTarget.getBoundingClientRect();
    if (
      event.clientX < r.left ||
      event.clientX > r.right ||
      event.clientY < r.top ||
      event.clientY > r.bottom
    )
      close();
  }
  return (
    <header className={s.header} data-kidflix-world-header="r1" data-kidflix-header-r2>
      <div className={s.main} data-search-open={mobileSearch}>
        <Link className={s.brand} href={path(locale)} aria-label={tr(["KidFlix homepage","Accueil KidFlix","الصفحة الرئيسية لكيدفليكس"],locale)}>
          <PromoLogo><img src="/kidflix/kidflix-official-optimized.webp" alt="KidFlix" width={175} height={76} fetchPriority="high"/></PromoLogo>
        </Link>
        <div className={s.tagline}><strong>{tr(["Helping curious minds learn & grow","Pour apprendre, découvrir et grandir","للتعلّم والاكتشاف والنمو"],locale)}</strong><span>{tr(["Resources for home & classrooms","Des ressources pour la maison et la classe","موارد للمنزل والصف"],locale)}</span></div>
        <button ref={searchToggle} type="button" className={s.searchToggle} aria-expanded={mobileSearch} aria-controls={searchId+"-global"} aria-label={tr(["Search KidFlix","Rechercher dans KidFlix","ابحث في كيدفليكس"],locale)} onClick={()=>setMobileSearch(v=>!v)}>{mobileSearch?<X size={19}/>:<Search size={19}/>}</button>
        <form id={searchId+"-global"} className={s.search} action={path(locale,"/explore")} role="search" onSubmit={submit} onKeyDown={e=>{if(e.key==="Escape"&&mobileSearch){e.preventDefault();setMobileSearch(false);searchToggle.current?.focus()}}}>
          <Search size={19} aria-hidden="true"/>
          <input ref={searchInput} type="search" name="q" maxLength={100} value={search} onChange={e=>setSearch(e.target.value)} aria-label={tr(["Search KidFlix","Rechercher dans KidFlix","ابحث في كيدفليكس"],locale)} placeholder={tr(["Search experiences, topics, resources…","Rechercher des expériences, sujets, ressources…","ابحث عن التجارب والمواضيع والموارد…"],locale)}/>
          <button type="submit" aria-label={tr(["Search","Rechercher","بحث"],locale)}>{tr(["Search","Rechercher","بحث"],locale)}</button>
        </form>
        <button className={s.browse} type="button" aria-label={tr(["Browse categories","Explorer les catégories","تصفح الفئات"],locale)} aria-expanded={open} aria-controls={id} aria-haspopup="dialog" onClick={e=>{opener.current=e.currentTarget;setOpen(true)}}><LayoutGrid size={19}/><span>{tr(["Browse Categories","Explorer les catégories","تصفح الفئات"],locale)}</span></button>
        <nav className={s.languages} aria-label={tr(["Languages","Langues","اللغات"],locale)}>
          {(["en","fr","ar"] as const).map(l=><Link key={l} href={localizedHref(pathname,query,l,hash)} lang={l} aria-current={l===locale?"page":undefined}>{l.toUpperCase()}</Link>)}
        </nav>
        <PersonalNavigation locale={locale}/>
      </div>
      <HeaderCategoryRail locale={locale} family={family} paused={motionPaused} blocked={open||mobileSearch}/>
      <dialog
        ref={dialog}
        id={id}
        className={s.dialog}
        aria-labelledby={titleId}
        onCancel={(event) => {
          event.preventDefault();
          close();
        }}
        onClose={() => {
          setOpen(false);
          if (opener.current?.isConnected)
            opener.current.focus({ preventScroll: true });
        }}
        onClick={backdrop}
      >
        <div className={s.dialogHeading}>
          <div>
            <span>KIDFLIX</span>
            <h2 id={titleId}>
              {tr(
                [
                  "Explore all 16 categories",
                  "Explorer les 16 catégories",
                  "استكشف الفئات الست عشرة",
                ],
                locale,
              )}
            </h2>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label={tr(
              ["Close categories", "Fermer les catégories", "إغلاق الفئات"],
              locale,
            )}
          >
            <X size={21} />
          </button>
        </div>
        <label className={s.menuSearch} htmlFor={searchId}>
          <Search size={17} />
          <input
            id={searchId}
            type="search"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder={tr(
              ["Find a category", "Trouver une catégorie", "ابحث عن فئة"],
              locale,
            )}
            aria-label={tr(
              ["Find a category", "Trouver une catégorie", "ابحث عن فئة"],
              locale,
            )}
          />
        </label>
        <button type="button" className={s.motionOption} aria-pressed={motionPaused} onClick={()=>{const next=!motionPaused;setMotionPaused(next);try{localStorage.setItem("kidflix-header-motion",next?"paused":"auto")}catch{}}}>{motionPaused?tr(["Resume automatic navigation","Reprendre le défilement automatique","استئناف التمرير التلقائي"],locale):tr(["Pause automatic navigation","Arrêter le défilement automatique","إيقاف التمرير التلقائي"],locale)}</button>
        <div className={s.menuGrid}>
          {results.map((world) => (
            <Link
              key={world.key}
              href={path(locale, "/explore/" + world.key)}
              onClick={close}
            >
              <CategoryMark
                index={WORLDS.findIndex((w) => w.key === world.key)}
              />
              <strong>{tr(world.title, locale)}</strong>
              <span>{tr(world.short, locale)}</span>
            </Link>
          ))}
        </div>
        {!results.length ? (
          <p className={s.menuEmpty} role="status">
            {tr(
              [
                "No matching category. Try another word.",
                "Aucune catégorie correspondante. Essayez un autre mot.",
                "لا توجد فئة مطابقة. جرّب كلمة أخرى.",
              ],
              locale,
            )}
          </p>
        ) : null}
        <Link className={s.all} href={path(locale, "/explore")} onClick={close}>
          {tr(
            [
              "Search all resources",
              "Rechercher toutes les ressources",
              "ابحث في جميع الموارد",
            ],
            locale,
          )}
        </Link>
      </dialog>
    </header>
  );
}
