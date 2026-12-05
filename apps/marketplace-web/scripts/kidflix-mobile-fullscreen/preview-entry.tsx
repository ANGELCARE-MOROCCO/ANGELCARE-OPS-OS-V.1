// Actual public components; synthetic resource is confined to this local QA harness.
import React,{useCallback,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {DetailWorkspace} from '../../angelcare-marketplace/kidflix/detail/workspace/Workspace';
import {UniversalInteractivePlayer} from '../../angelcare-marketplace/kidflix/detail/UniversalInteractivePlayer';
import {Presentations} from '../../angelcare-marketplace/kidflix/detail/Media';
import {VisualCards} from '../../angelcare-marketplace/kidflix/detail/VisualCards';
import {ResourceSurface} from '../../angelcare-marketplace/kidflix/journey/Tools';
import detailCSS from '../../angelcare-marketplace/kidflix/detail/detail.module.css';
const params=new URLSearchParams(location.search),locale=(params.get('locale')||'fr') as 'fr'|'en'|'ar',html=params.has('html'),slides=params.has('slides');
function Preview(){
 const [state,setState]=useState<any>({}),update=useCallback((next:any)=>setState((v:any)=>({...v,...next})),[]);
 const d:any={mode:'Flashcard Study Mode',ageMin:1,ageMax:6,frames:[{id:'a',title:'QA slide A',assetId:'image'},{id:'b',title:'QA slide B',assetId:'image'}],cards:[{id:'a',front:'QA · A',assetId:'image'},{id:'b',front:'QA · B',assetId:'image'}],...(html?{interactivePackage:{id:'11111111-1111-4111-8111-111111111111'}}:{})};
 const p:any={locale,preview:true,engine:'study',d,state,update,m:{key:'qa-only',title:'QA fullscreen continuity',family:slides?'presentations':'visual-cards',releaseId:'22222222-2222-4222-8222-222222222222',definition:d,bindings:{media:{image:{url:'/qa.svg',mime:'image/svg+xml'}},offers:{}}}};
 return <><header id="page-header">Page header outside the experience</header><div id="clipping-parent"><article className={`${detailCSS.detail} ${detailCSS.reference}`}><DetailWorkspace p={p} titleId="qa-title" saved={false} onSave={()=>{}} files={null}><section className={detailCSS.playerSurface}><ResourceSurface props={p} compact>{html?<UniversalInteractivePlayer p={p} packageId="11111111-1111-4111-8111-111111111111" checksum={'a'.repeat(64)}/>:<><input aria-label="Continuity sentinel" defaultValue=""/>{slides?<Presentations {...p}/>:<VisualCards {...p}/>}</>}</ResourceSurface></section></DetailWorkspace></article></div><div style={{height:800}}>End of QA page</div></>;
}
document.documentElement.lang=locale;document.documentElement.dir=locale==='ar'?'rtl':'ltr';createRoot(document.getElementById('root')!).render(<Preview/>);
