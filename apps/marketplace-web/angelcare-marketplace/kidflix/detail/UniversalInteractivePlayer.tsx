'use client';
import { useContext,useEffect,useRef,useState } from 'react';
import { Maximize, Minimize, RotateCw, RefreshCw, Focus, CircleHelp, Scan, ShieldCheck, Monitor, SlidersHorizontal } from 'lucide-react';
import { useImmersiveStage } from './workspace/use-immersive-stage';
import { ClassroomControllerContext,NativeViewToolbar } from './workspace/view-controls';
import { baseViewport,fitScale,scaledSize,stageHeight,validGeometry,clamp,type FitMode,type Size } from './player-fit-r4';
import type { PlayerProps } from './shared';
import s from './interactive-player-controls.module.css';
const uuid=(v:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
type KfBridge={contract:string;channel:string;action:string;data?:any};
export function UniversalInteractivePlayer({p,packageId,checksum,entry='index.html'}:{p:PlayerProps;packageId:string;checksum:string;entry?:string}){
  const t=(en:string,fr:string,ar:string)=>p.locale==='fr'?fr:p.locale==='ar'?ar:en;
  const frame=useRef<HTMLIFrameElement>(null),shell=useRef<HTMLElement>(null),toolbar=useRef<HTMLDivElement>(null),footer=useRef<HTMLDivElement>(null),fullButton=useRef<HTMLButtonElement>(null);
  const [failure,setFailure]=useState(''),[ready,setReady]=useState(false),[bridge,setBridge]=useState(false),[busy,setBusy]=useState(false),[channel,setChannel]=useState(''),[reload,setReload]=useState(0);
  const [percent,setPercent]=useState<number|null>(null);
  const viewport=useRef<HTMLDivElement>(null);
  const [mode,setMode]=useState<FitMode>("smart"),[manual,setManual]=useState(1),[focus,setFocus]=useState(false),[help,setHelp]=useState(false);

  const [space,setSpace]=useState<Size>({width:800,height:600});
  const ownImmersive=useImmersiveStage(shell,fullButton,p.locale),classController=useContext(ClassroomControllerContext),immersive=classController||ownImmersive;
  const base=immersive.active?{width:Math.round(clamp(space.width,320,1440)),height:Math.round(clamp(space.height,320,2400))}:baseViewport(space),basis=base.width+":"+base.height;
  const [geometry,setGeometry]=useState<{basis:string;size:Size}|null>(null);
  const size=geometry?.basis===basis?geometry.size:base;
  const zoom=fitScale(mode,size,space,manual),rendered=scaledSize(size,zoom);
  const lastReport=useRef<{basis:string;width:number;height:number}|null>(null);

  const setFit=(value:FitMode)=>{if(value==="manual")setManual(clamp(zoom,.25,3));setMode(value);viewport.current?.scrollTo({top:0,left:0})};
  const step=(delta:number)=>{setManual(clamp(Math.round((zoom+delta)*100)/100,.25,3));setMode("manual")};
  useEffect(()=>{setChannel(crypto.randomUUID());setReady(false);setBridge(false);setFailure('');setPercent(null);setGeometry(null);lastReport.current=null},[packageId,p.m.releaseId,reload]);
  const configuredOrigin=process.env.NEXT_PUBLIC_KIDFLIX_INTERACTIVE_RUNTIME_ORIGIN||'';
  const officialLogo=process.env.NEXT_PUBLIC_KIDFLIX_OFFICIAL_LOGO_PATH||'/kidflix/kidflix-official.png';
  const [origin,setOrigin]=useState(''),[originResolved,setOriginResolved]=useState(false);
  useEffect(()=>{
    try{
      const u=new URL(configuredOrigin||window.location.origin);
      // KIDFLIX_RUNTIME_ROOT_HOST_BRIDGE_R1: The root is a public application
      // entrypoint. Executable HTML remains on the existing authorized runtime.
      if(window.location.hostname.toLowerCase()==='angelcarehub.com'&&
         u.origin==='https://angelcarehub.com'&&u.pathname==='/'&&!u.search&&!u.hash)
        u.hostname='my.angelcarehub.com';
      setOrigin(u.protocol==='https:'&&u.pathname==='/'&&!u.search&&!u.hash?u.origin:'');
    }catch{setOrigin('')}finally{setOriginResolved(true)}
  },[configuredOrigin]);
  const valid=!!channel&&uuid(packageId)&&uuid(String(p.m.releaseId))&&/^[a-f0-9]{64}$/i.test(checksum)&&!!origin&&/^[A-Za-z0-9/_.-]+\.html$/.test(entry)&&!entry.split('/').includes('..')&&/^\/[A-Za-z0-9/_.-]+\.png$/.test(officialLogo);
  // Available space is independent of the scaled canvas.
  useEffect(()=>{
    const el=shell.current;if(!el)return;
    const measure=()=>{
      const height=immersive.active?el.clientHeight:(window.visualViewport?.height||window.innerHeight)*.76;
      const chrome=(toolbar.current?.offsetHeight||0)+(footer.current?.offsetHeight||0)+24;
      const next=ownImmersive.active&&viewport.current?{width:Math.max(1,viewport.current.clientWidth),height:Math.max(1,viewport.current.clientHeight)}:classController?{width:Math.max(1,el.clientWidth-6),height:Math.max(64,(el.closest('[data-kidflix-classroom-stage]')?.clientHeight||height)-chrome)}:{width:Math.max(1,el.clientWidth-12),height:Math.max(64,Math.floor(Math.min(height,800)-chrome))};
      setSpace(v=>v.width===next.width&&v.height===next.height?v:next);
    };
    measure();const observer=new ResizeObserver(measure);observer.observe(el);if(viewport.current)observer.observe(viewport.current);if(toolbar.current)observer.observe(toolbar.current);if(footer.current)observer.observe(footer.current);
    window.addEventListener('resize',measure);window.visualViewport?.addEventListener('resize',measure);
    return()=>{observer.disconnect();window.removeEventListener('resize',measure);window.visualViewport?.removeEventListener('resize',measure)};
  },[valid,immersive.active,ownImmersive.active,!!classController,focus,help]);

  const src=valid?`${origin}/api/kidflix/interactive/runtime/release/${encodeURIComponent(String(p.m.releaseId))}/${packageId}/${entry.split('/').map(encodeURIComponent).join('/')}#kfchannel=${channel}`:'';
  useEffect(()=>{
    if(!valid)return;
    const receive=(e:MessageEvent<KfBridge>)=>{
      if(e.source!==frame.current?.contentWindow||e.origin!=='null'||e.data?.contract!=='kidflix.interactive.bridge.1'||e.data?.channel!==channel)return;
      const d=e.data.data||{};
      switch(e.data.action){
        case 'host.geometry':{
          const g=validGeometry(d);if(!g||Math.abs(g.viewportWidth-size.width)>2||Math.abs(g.viewportHeight-size.height)>2)break;
          const last=lastReport.current;lastReport.current={basis,width:g.viewportWidth,height:g.viewportHeight};
          // Ignore the first echo after a host-induced iframe resize; later intrinsic changes are accepted.
          if(last?.basis===basis&&(last.width!==g.viewportWidth||last.height!==g.viewportHeight))break;
          const next={width:Math.max(base.width,g.width),height:Math.max(64,g.height)};
          if(Math.abs(next.width-size.width)>2||Math.abs(next.height-size.height)>2)setGeometry({basis,size:next});break;
        }
        case 'host.loaded':setReady(true);setBusy(false);if(d.assetsReady===false)setFailure(t('Some experience assets could not load. Reload or contact the publisher.','Certains fichiers n’ont pas pu être chargés. Relancez ou contactez l’éditeur.','تعذر تحميل بعض الملفات. أعد المحاولة أو اتصل بالناشر.'));break;
        case 'host.assetError':case 'host.runtimeError':setFailure(String(d.message||d.source||t('An experience asset could not load.','Un fichier de l’expérience n’a pas pu être chargé.','تعذر تحميل ملف من التجربة.')).slice(0,240));break;
        case 'ready':setReady(true);setBridge(true);setBusy(false);frame.current?.contentWindow?.postMessage({contract:'kidflix.interactive.bridge.1',channel,action:'restore',data:{state:p.state.interactiveState||{}}},'*');break;
        case 'progress':{const v=Number(d.percent);if(Number.isFinite(v)&&v>=0&&v<=100){setPercent(v);p.update({started:true,interactivePercent:v})}break}
        case 'save':{const v=d.state;if(v&&typeof v==='object'&&!Array.isArray(v)&&JSON.stringify(v).length<=12000)p.update({started:true,interactiveState:v});break}
        case 'answer':p.update({started:true});break;
        case 'complete':p.update({started:true,interactiveReportedComplete:true});break;
        case 'error':setFailure(t('The experience reported an error. Reload or contact the publisher.','L’expérience a signalé une erreur. Relancez ou contactez l’éditeur.','أبلغت التجربة عن خطأ. أعد المحاولة أو اتصل بالناشر.'));setBusy(false);break;
      }
    };
    window.addEventListener('message',receive);
    return()=>window.removeEventListener('message',receive);
  },[origin,channel,valid,p.update,p.state.interactiveState,basis,size.width,size.height,base.width]);
  useEffect(()=>{if(!valid||ready)return;const timeoutId=setTimeout(()=>{if(!ready)setFailure(t('The experience is not responding yet. You can reload it.','L’expérience ne répond pas encore. Vous pouvez la relancer.','التجربة لا تستجيب بعد. يمكنك إعادة تحميلها.'))},16000);return()=>clearTimeout(timeoutId)},[valid,ready,src]);
  if(!valid)return <section ref={shell} tabIndex={-1} className={`${s.shell} ${ownImmersive.fallback?s.fullscreenShell:''}`} data-kf-player-r4 data-immersive={ownImmersive.active}>
    <NativeViewToolbar locale={p.locale} controller={immersive} view={null} trigger={fullButton}/>
    <div role="status" className={s.message}>{!channel||!originResolved?t('Preparing interactive player…','Préparation du lecteur interactif…','جارٍ إعداد المشغل التفاعلي…'):t('The interactive player configuration is unavailable. Please contact the publisher.','La configuration du lecteur interactif est indisponible. Contactez l’éditeur.','إعداد المشغل التفاعلي غير متاح. يرجى الاتصال بالناشر.')}</div>
  </section>;
  const labels:Record<FitMode,string>={smart:t('Smart Fit','Ajustement intelligent','ملاءمة ذكية'),width:t('Fit width','Ajuster la largeur','ملاءمة العرض'),height:t('Fit height','Ajuster la hauteur','ملاءمة الارتفاع'),entire:t('Fit entire experience','Ajuster toute l’expérience','ملاءمة التجربة كاملة'),actual:t('Actual size','Taille réelle','الحجم الفعلي'),manual:t('Manual zoom','Zoom manuel','تكبير يدوي')};
  const retry=()=>{setReady(false);setFailure('');setBusy(true);setReload(x=>x+1)};
  return <section ref={shell} tabIndex={-1} className={`${s.shell} ${ownImmersive.fallback?s.fullscreenShell:''}`} data-kf-player-r4 data-fit={mode} data-focus={focus} data-immersive={ownImmersive.active} data-immersive-tools={true} role={immersive.active&&!classController?'dialog':undefined} aria-modal={immersive.active&&!classController||undefined} aria-label={t('KidFlix interactive experience','Expérience KidFlix interactive','تجربة كيدفليكس التفاعلية')} onKeyDown={e=>{if(e.target!==e.currentTarget&&e.target!==viewport.current)return;if(e.key==='+'||e.key==='='){e.preventDefault();step(.25)}else if(e.key==='-'){e.preventDefault();step(-.25)}else if(e.key==='0'){e.preventDefault();setFit("smart")}}}>
    <div ref={toolbar} className={s.toolbar}>
      <div className={s.brandRow}>
        <div className={s.brand}><span className={s.brandIcon}><SlidersHorizontal size={20}/></span><div className={s.brandText}><strong>KidFlix Experience Player</strong><span>{String(p.m.title||'')} · {p.locale.toUpperCase()}</span></div></div>
        <span className={s.status} data-ready={ready&&!failure}><i className={s.liveDot}/>{failure?t('Attention','Attention','تنبيه'):ready?t('Ready','Prêt','جاهز'):t('Loading','Chargement','جارٍ التحميل')}</span>
        <div className={s.utility}><button type="button" className={s.control} onClick={retry} title={t('Reload','Relancer','إعادة التحميل')} aria-label={t('Reload','Relancer','إعادة التحميل')}><RefreshCw size={16}/></button><button type="button" className={s.control} aria-expanded={help} onClick={()=>setHelp(v=>!v)} aria-label={t('Player help','Aide du lecteur','مساعدة المشغل')}><CircleHelp size={17}/></button></div>
      </div>
      <div className={s.controls} role="group" aria-label={t('Player controls','Commandes du lecteur','أدوات التحكم بالمشغل')}>
        <label className={s.fitSelect}><Scan size={16}/><select aria-label={t('Display mode','Mode d’affichage','وضع العرض')} value={mode} onChange={e=>setFit(e.target.value as FitMode)}>{Object.entries(labels).map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label>
        <div className={s.zoomGroup}><button type="button" className={s.control} disabled={zoom<=.25} aria-label={t('Zoom out','Réduire','تصغير')} onClick={()=>step(-.25)}>−</button><output className={s.scale} aria-label={t('Zoom level','Niveau de zoom','مستوى التكبير')}>{Math.round(zoom*100)}%</output><button type="button" className={s.control} disabled={zoom>=3} aria-label={t('Zoom in','Agrandir','تكبير')} onClick={()=>step(.25)}>+</button></div>
        <button type="button" className={s.control} onClick={()=>setFit("entire")}><Scan size={16}/>{t('Fit','Ajuster','ملاءمة')}</button>
        <button type="button" className={s.control} aria-pressed={focus} onClick={()=>setFocus(v=>!v)}><Focus size={16}/>{t('Focus','Concentration','تركيز')}</button>
        <button type="button" className={s.control} onClick={()=>void immersive.toggleLandscape()} aria-pressed={immersive.orientationLocked}><RotateCw size={16}/>{t('Landscape','Paysage','أفقي')}</button>
        <button ref={fullButton} type="button" className={s.control} onClick={()=>void immersive.toggle(false)} aria-pressed={immersive.active}>{immersive.active?<Minimize size={16}/>:<Maximize size={16}/>} {immersive.active?t('Exit fullscreen','Quitter le plein écran','الخروج من ملء الشاشة'):t('Fullscreen','Plein écran','ملء الشاشة')}</button>
      </div>
      {help&&<p className={s.message}>{t('Smart Fit adapts to your screen. Choose Fit Width for long pages. Use +, − or 0 while the player frame is focused; scroll to pan enlarged content.','L’ajustement intelligent s’adapte à votre écran. Ajustez la largeur pour les pages longues. Utilisez +, − ou 0 avec le cadre sélectionné. Faites défiler pour explorer.','تتكيف الملاءمة الذكية مع شاشتك. اختر ملاءمة العرض للصفحات الطويلة. استخدم + أو − أو 0 عند تحديد الإطار ومرر لاستعراض المحتوى.')}</p>}
    </div>
    <div ref={viewport} className={s.viewport} tabIndex={0} aria-label={t('Experience canvas','Zone de l’expérience','مساحة التجربة')} style={{height:stageHeight(rendered,space)}} data-kf-fit-viewport>
      <div className={s.canvas} style={{width:rendered.width,height:rendered.height}} data-kf-fit-canvas>
        <iframe key={src} ref={frame} className={s.frame} title={String(p.m.title||'KidFlix interactive experience')} src={src} sandbox="allow-scripts" referrerPolicy="no-referrer" allow="fullscreen" style={{width:size.width,height:size.height,transform:`scale(${zoom})`,transformOrigin:'top left'}}/>
      </div>
      {!ready&&!failure&&<div className={s.loading} role="status"><i/>{t('Opening your interactive experience…','Ouverture de votre expérience interactive…','جارٍ فتح تجربتك التفاعلية…')}</div>}
    </div>
    <div ref={footer} className={s.footer}>
      <div className={s.footerLine}><span><ShieldCheck size={15}/>{t('Isolated experience','Expérience isolée','تجربة معزولة')}</span><span><Monitor size={15}/>{labels[mode]}</span>{percent!==null&&bridge&&<span>{t('Progress','Progression','التقدم')} · {Math.round(percent)}%</span>}<span>HTML</span></div>
      {immersive.notice&&<p className={s.message} role="status">{immersive.notice}</p>}
      {failure&&<div className={s.error} role="alert"><span>{failure} {busy?t('Retrying…','Nouvelle tentative…','جارٍ إعادة المحاولة…'):''}</span><button type="button" className={s.control} onClick={retry}>{t('Reload','Relancer','إعادة التحميل')}</button></div>}
    </div>
  </section>;
}
