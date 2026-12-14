import React from 'react'
import {createRoot} from 'react-dom/client'
import {Banner} from '../angelcare-marketplace/promo-studio/Runtime'
import {defaultMotion,defaultEffect,type Motion} from '../angelcare-marketplace/promo-studio/stadium-model'
import type {Entry,World} from '../angelcare-marketplace/promo-studio/model'
const p=new URLSearchParams(location.search),world=(p.get('world')||'kidflix') as World,mode=(p.get('mode')||'continuous') as Motion['mode'],a=(n:number)=>({id:'asset'+n,url:n===4?'/missing.svg':'/asset'+n+'.svg',title:'Asset '+n});
const motion:Motion={...defaultMotion(),mode,direction:p.get('dir')==='ltr'?'ltr':'rtl',speed:120,items:{asset2:{...defaultEffect(),preset:'pulse',href:'/target',speed:.5}},inserts:[{id:'insert',asset:a(3),lane:0,after:'asset1',every:0,starts:null,ends:null,width:.5,effect:defaultEffect()}]};
const e:Entry={id:'fixture',world,slot:'home.after-header',name:'Fixture',starts_at:'2026-01-01T00:00:00Z',ends_at:null,recurrence:'once',enabled:true,priority:100,format:p.get('nano')?10:0,effect:Number(p.get('effect')||0),seconds:5,transition:'fade',loop:true,pause:true,cards:[[a(1),a(2),a(4)]],version:7,motion:p.get('legacy')?null:motion};
createRoot(document.getElementById('root')!).render(<Banner item={e}/>);
