import { chromium } from 'playwright';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const dir=resolve('.imagery-parity-fixture'),out=resolve('.imagery-parity-evidence');
const base='http://127.0.0.1:3199';
await mkdir(out,{recursive:true});
await mkdir(resolve(dir,'app'),{recursive:true});
await writeFile(resolve(dir,'package.json'),JSON.stringify({name:'imagery-parity-fixture',private:true}));
await writeFile(resolve(dir,'tsconfig.json'),JSON.stringify({extends:'../tsconfig.json',compilerOptions:{baseUrl:'..',paths:{'@/*':['./*']},incremental:false},include:['app/**/*.tsx'],exclude:['node_modules']}));
await writeFile(resolve(dir,'next.config.mjs'),"import {resolve} from 'node:path'; export default {turbopack:{root:resolve('..')},devIndicators:false};\n");
await writeFile(resolve(dir,'app/layout.tsx'),"import '../../app/globals.css'; export default function Layout({children}:{children:React.ReactNode}){return <html lang='fr'><body>{children}</body></html>}\n");
await writeFile(resolve(dir,'app/page.tsx'),"\"use client\";\nimport {useEffect,useState,type ContextType} from 'react';\nimport {UI} from '../../angelcare-marketplace/digital-customer-experience/components/ui';\nimport {ImageryStudio} from '../../angelcare-marketplace/marketplace-imagery/Studio';\nimport {SanilaImageryEntry} from '../../angelcare-marketplace/sanila-admin/imagery/Entry';\nexport default function Page(){const [scope,setScope]=useState('');useEffect(()=>setScope(new URLSearchParams(location.search).get('scope')||'angelcare'),[]);if(!scope)return null;return scope==='sanila'?<SanilaImageryEntry/>:<UI.Provider value={{locale:'fr',boot:{actor:{id:'fixture',rights:{manage:true,publish:true}}},open:()=>{},refresh:async()=>{},notify:()=>{},create:()=>{},preview:()=>{}} as ContextType<typeof UI>}><ImageryStudio/></UI.Provider>}\n");
const server=spawn(process.execPath,[resolve('node_modules/next/dist/bin/next'),'dev',dir,'--hostname','127.0.0.1','--port','3199'],{stdio:['ignore','pipe','pipe'],env:{...process.env,NEXT_TELEMETRY_DISABLED:'1'}});
let logs='';
server.stdout.on('data',b=>{logs+=b;process.stdout.write(b)});
server.stderr.on('data',b=>{logs+=b;process.stderr.write(b)});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let browser;
try{
 let ready=false;for(let i=0;i<90;i++){try{const r=await fetch(base);if(r.ok){ready=true;break}}catch{}await sleep(1000)}
 assert.ok(ready,'Fixture server unavailable');
 browser=await chromium.launch({headless:true});
 const config={version:1,slots:{}};
 for(const width of [1440,390]){
  const results={};
  for(const scope of ['angelcare','sanila']){
   const page=await browser.newPage({viewport:{width,height:1000}});
   const calls=[];
   await page.route('**/api/angelcare-marketplace/**',async route=>{
    const u=new URL(route.request().url()),op=u.searchParams.get('op');
    calls.push({path:u.pathname,op});
    let data={scopeKey:'fixture-scope',draft:config,live:config,draftHash:'fixture-hash',record:{revision:1,data:{draftHost:'my.angelcarehub.com',liveHost:'my.angelcarehub.com'}},versions:[],liveDelivery:{config,diagnostics:{status:'published',slots:{}}}};
    if(op==='bootstrap')data={id:'fixture',rights:{manage:true,publish:true}};
    if(u.searchParams.get('page')==='all')data={pages:[]};
    await route.fulfill({json:{ok:true,data}});
   });
   await page.route('**/angelcare-marketplace/fr**',async route=>{if(route.request().resourceType()==='document')return route.fulfill({contentType:'text/html',body:'<!doctype html><html><body>Preview fixture</body></html>'});await route.continue()});
   const url=base+'/?scope='+scope;
   await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
   const studio=page.locator('[data-native-imagery-studio="'+scope+'"]');
   await studio.waitFor({timeout:120000});
   await studio.getByText('Saved configuration',{exact:false}).waitFor({timeout:30000});
   await studio.getByRole('heading',{name:'Workspace page preview'}).waitFor();
   const controlNames=['Public hostname','Preview language','Undo imagery change','Redo imagery change','Preview width 1440','Preview width 820','Preview width 390'];
   const present={};
   for(const name of controlNames){const el=studio.getByLabel(name,{exact:true});present[name]=await el.count();assert.equal(present[name],1,scope+' '+name)}
   for(const name of ['images','framing','playback','badges']){const button=studio.getByRole('button',{name,exact:true});assert.equal(await button.count(),1);await button.click();assert.equal(await button.getAttribute('aria-pressed'),'true')}
   await studio.getByRole('button',{name:'Preview width 390',exact:true}).click();
   assert.equal(await studio.getByRole('button',{name:'Preview width 390',exact:true}).getAttribute('aria-pressed'),'true');
   const iframe=studio.locator('iframe');assert.equal(await iframe.count(),1);
   assert.equal(await iframe.evaluate(el=>Math.round(parseFloat(el.style.width))),390);
   assert.ok(calls.some(x=>x.op===(scope==='sanila'?'sanila_imagery':'angelcare_imagery')&&x.path===(scope==='sanila'?'/api/angelcare-marketplace/admin/sanila/imagery':'/api/angelcare-marketplace/admin/imagery')));
   assert.ok(!calls.some(x=>x.op===(scope==='sanila'?'angelcare_imagery':'sanila_imagery')));
   results[scope]=present;
   await page.screenshot({path:resolve(out,scope+'-'+width+'.png'),fullPage:true});
   await page.close();
  }
  assert.deepEqual(results.angelcare,results.sanila);
 }
 console.log('SANILA_IMAGERY_SHARED_BROWSER_PARITY=PASS (isolated fixture, not production)');
}finally{
 await browser?.close();server.kill('SIGTERM');
 await writeFile(resolve(out,'fixture-server.log'),logs);
 await rm(dir,{recursive:true,force:true});
}
