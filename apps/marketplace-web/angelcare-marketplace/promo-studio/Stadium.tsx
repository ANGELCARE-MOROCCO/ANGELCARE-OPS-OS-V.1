'use client'
import {useEffect,useMemo,useRef,useState,type CSSProperties} from 'react'
import {FORMATS,slots,type Entry} from './model'
import {sequence,wrap,locate,direction,crossed,type Segment} from './stadium-model'
import s from './promo.module.css'
const keyOf=(a:Segment)=>a.asset.id+'|'+a.asset.url
function loadImage(url:string,signal:AbortSignal){return new Promise<boolean>(resolve=>{const img=new Image();let settled=false;const done=(v:boolean)=>{if(settled)return;settled=true;clearTimeout(timer);signal.removeEventListener('abort',abort);img.onload=null;img.onerror=null;if(!v)img.src='';resolve(v)};const abort=()=>done(false),timer=setTimeout(()=>done(false),12000);signal.addEventListener('abort',abort,{once:true});img.onload=()=>{if(typeof img.decode==='function')void img.decode().then(()=>done(true),()=>done(img.naturalWidth>0));else done(img.naturalWidth>0)};img.onerror=()=>done(false);if(signal.aborted)done(false);else img.src=url})}
const queue:Array<()=>void>=[];let running=0;
function drain(){while(running<4&&queue.length){running++;queue.shift()!()}}
function preload(url:string,signal:AbortSignal){return new Promise<boolean>(resolve=>{queue.push(()=>{if(signal.aborted){running--;resolve(false);drain();return}void loadImage(url,signal).then(resolve).finally(()=>{running--;drain()})});drain()})}
const frames:Record<string,Keyframe[]>={
 pulse:[{transform:'scale(1)'},{transform:'scale(1.035)'},{transform:'scale(1)'}],
 'light-sweep':[{backgroundPosition:'-150% 0'},{backgroundPosition:'250% 0'}],
 neon:[{boxShadow:'inset 0 0 0 0 #49aaff00'},{boxShadow:'inset 0 0 0 2px #49aaff'},{boxShadow:'inset 0 0 0 0 #49aaff00'}],
 spotlight:[{filter:'brightness(1)'},{filter:'brightness(1.12)'},{filter:'brightness(1)'}],
 reveal:[{opacity:0},{opacity:.23},{opacity:0}],
 zoom:[{transform:'scale(1)'},{transform:'scale(1.06)'},{transform:'scale(1)'}],
 gold:[{backgroundPosition:'-150% 0'},{backgroundPosition:'250% 0'}],
 breathing:[{transform:'scale(1)'},{transform:'scale(1.025)'},{transform:'scale(1)'}],
 progressive:[{opacity:0},{opacity:.18},{opacity:0}],
 diagonal:[{backgroundPosition:'-150% 0'},{backgroundPosition:'250% 0'}],
 'double-pulse':[{transform:'scale(1)'},{transform:'scale(1.025)'},{transform:'scale(1)'},{transform:'scale(1.025)'},{transform:'scale(1)'}],
 glow:[{boxShadow:'inset 0 0 0 0 #ffcf4400'},{boxShadow:'inset 0 0 8px 2px #ffcf44'},{boxShadow:'inset 0 0 0 0 #ffcf4400'}],
 entrance:[{filter:'brightness(1)'},{filter:'brightness(1.08)'},{filter:'brightness(1)'}],
 cinematic:[{transform:'scale(1)'},{transform:'scale(1.045)'},{transform:'scale(1)'}],
 sparkle:[{opacity:0},{opacity:.15},{opacity:0}]
}
const overlays=new Set(['light-sweep','neon','reveal','gold','progressive','diagonal','glow','sparkle'])
export function Stadium({item,index}:{item:Entry;index:number}){const m=item.motion!,f=FORMATS[item.format],host=useRef<HTMLDivElement>(null),track=useRef<HTMLDivElement>(null),position=useRef(0),travel=useRef(0),autoRetry=useRef(''),geometry=useRef<{width:number;total:number;keys:string[]}>({width:0,total:0,keys:[]}),animations=useRef<Animation[]>([]);const [now,setNow]=useState(0),[width,setWidth]=useState(0),[ready,setReady]=useState<Set<string>>(new Set()),[failed,setFailed]=useState<Set<string>>(new Set()),[rendered,setRendered]=useState<Set<string>>(new Set()),[retry,setRetry]=useState(0),[paused,setPaused]=useState(false),[hover,setHover]=useState(false),[visible,setVisible]=useState(false),[reduced,setReduced]=useState(false),[hidden,setHidden]=useState(false),[current,setCurrent]=useState(0),[ended,setEnded]=useState(false);
 useEffect(()=>{setNow(Date.now());const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer)},[])
 const all=useMemo(()=>sequence(item.cards[index]||[],m.mode==='static'?{...m,inserts:[]}:m,index,now||Date.now()),[item,m,index,now]);const signature=JSON.stringify(all.map(a=>[keyOf(a),a.key,a.width,a.effect]));const assets=useMemo(()=>all,[signature]);const mediaKey=JSON.stringify([...new Set(assets.map(keyOf))].sort());const media=useMemo(()=>assets,[mediaKey]);
 useEffect(()=>{const ctrl=new AbortController();let next=0;setReady(old=>new Set([...old].filter(k=>media.some(a=>keyOf(a)===k))));setFailed(old=>new Set([...old].filter(k=>media.some(a=>keyOf(a)===k))));setRendered(old=>new Set([...old].filter(k=>media.some(a=>keyOf(a)===k))));const unique=[...new Map(media.map(a=>[keyOf(a),a])).values()];async function worker(){while(!ctrl.signal.aborted&&next<unique.length){const a=unique[next++],k=keyOf(a);const ok=await preload(a.asset.url,ctrl.signal);if(ctrl.signal.aborted)return;if(ok){setReady(old=>new Set([...old,k]));setFailed(old=>new Set([...old].filter(v=>v!==k)))}else{setFailed(old=>new Set([...old,k]));setReady(old=>new Set([...old].filter(v=>v!==k)))}}}for(let n=0;n<Math.min(3,unique.length);n++)void worker();return()=>ctrl.abort()},[mediaKey,retry])
 useEffect(()=>{const node=host.current;if(!node)return;const measure=()=>setWidth(node.clientWidth);const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(measure):null;ro?.observe(node);window.addEventListener('resize',measure);measure();const io=typeof IntersectionObserver!=='undefined'?new IntersectionObserver(e=>setVisible(e.some(x=>x.isIntersecting))):null;io?.observe(node);if(!io)setVisible(true);const q=window.matchMedia('(prefers-reduced-motion: reduce)'),motion=()=>setReduced(q.matches),vis=()=>setHidden(document.hidden);q.addEventListener?.('change',motion);document.addEventListener('visibilitychange',vis);motion();vis();return()=>{ro?.disconnect();io?.disconnect();window.removeEventListener('resize',measure);q.removeEventListener?.('change',motion);document.removeEventListener('visibilitychange',vis)}},[])
 const usable=assets.filter(a=>ready.has(keyOf(a))&&!failed.has(keyOf(a)));const segmentKey=JSON.stringify(usable.map(a=>[a.key,keyOf(a),a.width,a.effect]));const segments=useMemo(()=>usable,[segmentKey]);const factor=Math.max(1,1/(segments.reduce((n,a)=>n+a.width,0)||1)),widths=segments.map(a=>width*a.width*factor),total=widths.reduce((a,b)=>a+b,0),dir=direction(m,index,Math.max(0,slots(item.world,item.slot.split('.')[0]).indexOf(item.slot))),staticMode=reduced||m.mode==='static',stop=paused||hover&&item.pause||hidden||!visible||staticMode||ended;
 useEffect(()=>{if(!failed.size||hidden||!visible||autoRetry.current===mediaKey)return;const t=setTimeout(()=>{autoRetry.current=mediaKey;setRetry(n=>n+1)},15000);return()=>clearTimeout(t)},[failed.size,hidden,visible,mediaKey]);
 useEffect(()=>{
  setEnded(false);const prev=geometry.current,keys=segments.map(a=>a.key);
  const same=prev.keys.join('|')===keys.join('|');
  const next=same&&prev.total?position.current/prev.total*total:dir==='ltr'&&!item.loop?Math.max(0,total-width):0;
  position.current=staticMode?0:item.loop?wrap(next,total):Math.max(0,Math.min(total-width,next));travel.current=position.current;geometry.current={width,total,keys};
  setCurrent(locate(widths,wrap(position.current+width/2,total)).index);
  if(track.current)track.current.style.transform='translate3d('+(-position.current)+'px,0,0)';
  for(const a of animations.current)a.cancel();animations.current=[];
 },[segmentKey,width,dir,item.loop,staticMode])
 useEffect(()=>{
  const node=track.current;
  for(const a of animations.current){if(a.playState==='finished'||a.playState==='idle')continue;stop?a.pause():a.play()}
  if(!node||!total||!width||stop||segments.length<2)return;
  let frame=0,last=0,lastIndex=-1;
  const markers=segments.map((a,n)=>{const center=widths.slice(0,n).reduce((x,y)=>x+y,0)+widths[n]/2,probe=a.effect.trigger==='center'?width/2:a.effect.trigger==='entry'?(dir==='rtl'?width:0):(dir==='rtl'?0:width);return {a,n,marker:center-probe}});
  const tick=(t:number)=>{
   const dt=last?Math.min(t-last,50)/1000:0;last=t;
   const at=locate(widths,wrap(position.current+width/2,total)),active=segments[at.index];
   const speed=m.speed*(m.mode==='express'?1.5:1)*(m.mode==='variable'||m.mode==='focus'?active.effect.speed:1)*(m.mode==='focus'&&active.effect.preset!=='none'?.65:1);
   const before=travel.current,raw=before+(dir==='rtl'?1:-1)*speed*dt;
   travel.current=item.loop?raw:Math.max(0,Math.min(total-width,raw));
   position.current=item.loop?wrap(travel.current,total):travel.current;
   node.style.transform='translate3d('+(-position.current)+'px,0,0)';
   const centerIndex=locate(widths,wrap(position.current+width/2,total)).index;
   if(centerIndex!==lastIndex){lastIndex=centerIndex;setCurrent(centerIndex)}
   for(const {a,n,marker} of markers){const preset=a.effect.preset==='none'&&m.mode==='flash'&&a.key.startsWith('insert:')?'reveal':a.effect.preset;if(preset==='none'||!crossed(before,travel.current,marker,total))continue;
    const targets=node.querySelectorAll<HTMLElement>('[data-segment-index="'+n+'"] '+(overlays.has(preset)?'[data-stadium-overlay]':'img'));
    for(const target of targets){target.dataset.preset=preset;if(typeof target.animate==='function'&&frames[preset]){animations.current=animations.current.filter(z=>z.playState!=='finished'&&z.playState!=='idle');for(const old of target.getAnimations?.()||[])old.cancel();animations.current.push(target.animate(frames[preset],{duration:a.effect.duration,easing:'ease-in-out'}))}}
   }
   if(item.loop||dir==='rtl'&&position.current<total-width||dir==='ltr'&&position.current>0)frame=requestAnimationFrame(tick);else setEnded(true)
  };frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame)
 },[segmentKey,width,total,dir,stop,item.loop,m.mode,m.speed])
 useEffect(()=>()=>{for(const a of animations.current)a.cancel()},[])
 const move=(n:number)=>{setEnded(false);const i=wrap(n,segments.length);position.current=widths.slice(0,i).reduce((a,b)=>a+b,0);if(!item.loop)position.current=Math.min(position.current,Math.max(0,total-width));travel.current=position.current;if(track.current)track.current.style.transform='translate3d('+(-position.current)+'px,0,0)';setCurrent(i)}
 const copies=staticMode?1:2;const selected=segments[wrap(current,segments.length)];function image(a:Segment,i:number,duplicate:boolean){const content=<><img src={a.asset.url} alt={duplicate?'':a.asset.title} draggable={false} onLoad={()=>setRendered(old=>old.has(keyOf(a))?old:new Set([...old,keyOf(a)]))} onError={()=>setFailed(old=>new Set([...old,keyOf(a)]))}/><span data-stadium-overlay="" className={s.stadiumOverlay}/></>;return <div key={(duplicate?'b':'a')+a.key} data-segment-index={i} className={s.stadiumTile} style={{width:staticMode?width:width*a.width*factor}} aria-hidden={duplicate||undefined}>{a.effect.href?<a href={a.effect.href} tabIndex={duplicate?-1:0} onFocus={e=>{if(!duplicate&&e.currentTarget.matches(':focus-visible')){setPaused(true);if(!staticMode)move(i)}}}>{content}</a>:content}</div>}
 return <div ref={host} className={s.stadium} style={{aspectRatio:f[1]+'/'+f[2]} as CSSProperties} data-stadium="r1" data-revision={item.version} data-campaign={item.id} data-position={current+1} data-decoded={ready.size} data-failed={failed.size} data-resolved={media.length} data-rendered={(staticMode?(selected?[selected]:[]):segments).filter(a=>rendered.has(keyOf(a))).length} data-visible={selected?.asset.id||''} data-animation={staticMode?'static':ended?'ended':stop?'paused':segments.length>1?'moving':'static'} onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)}><div className={s.stadiumViewport}>{segments.length?<div data-stadium-track="" className={s.stadiumTrack} ref={track} style={staticMode?{transform:'none'}:undefined}>{staticMode&&selected?image(selected,current,false):Array.from({length:copies},(_,copy)=>segments.map((a,i)=>image(a,i,copy>0)))}</div>:<div className={s.stadiumEmpty} role="status">{failed.size?'Média indisponible':'Chargement…'}</div>}</div>{segments.length>1&&m.mode!=='static'&&<div className={s.stadiumControls}>{staticMode?<><button type="button" aria-label="Précédent" onClick={()=>setCurrent(n=>wrap(n-1,segments.length))}>‹</button><button type="button" aria-label="Suivant" onClick={()=>setCurrent(n=>wrap(n+1,segments.length))}>›</button></>:<button type="button" aria-label={paused||ended?'Reprendre la publicité':'Mettre la publicité en pause'} onClick={()=>{if(ended){move(dir==='rtl'?0:segments.length-1);setPaused(false)}else setPaused(v=>!v)}}>{paused||ended?'▶':'Ⅱ'}</button>}</div>}{failed.size>0&&<button type="button" className={s.stadiumRetry} onClick={()=>setRetry(n=>n+1)} aria-label="Réessayer les médias">↻</button>}</div>
}
