// Isolated browser test of the actual renderer and admin panel, with mocked native transport.
import assert from 'node:assert/strict';
import {cpSync,mkdirSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {chromium} from 'playwright';
const require=createRequire(import.meta.url);
const root=process.cwd(),temp=mkdtempSync(join(root,'.bd-counter-browser-'));
const dir=join(temp,'angelcare-marketplace/bd-network'),port=3198,origin='http://127.0.0.1:'+port;
const write=(p,s)=>{mkdirSync(resolve(temp,p,'..'),{recursive:true});writeFileSync(join(temp,p),s)};
let child,browser;
try {
 mkdirSync(dir,{recursive:true});
 for(const name of ['Badge.tsx','CounterValue.tsx','counter.ts','CounterWorkspace.tsx','VisualMark.tsx','visual.ts','contract.ts','i18n.ts','badge.module.css','workspace.module.css']){
  cpSync(join(root,'angelcare-marketplace/bd-network',name),join(dir,name));
 }
 write('tsconfig.json',JSON.stringify({compilerOptions:{target:'ES2022',lib:['dom','esnext'],module:'esnext',moduleResolution:'bundler',jsx:'react-jsx',strict:true,skipLibCheck:true,paths:{'@/*':['./*']}}}));
 write('package.json',JSON.stringify({name:'bd-counter-browser-fixture',private:true}));
 write('next.config.mjs','export default {devIndicators:false};');
 write('lib/supabase/client.ts', 'const get=()=> (window as any).__bdTest;\nexport function createClient(){return {from(table:string){const q={select(){return q},eq(){return q},async single(){return {data:{mode:get().mode},error:null}},async maybeSingle(){return {data:table==="ac_bd_visual_public_r1"?{enabled:true,source:"preset",preset_id:"v-arrow-left",image_token:null,motion:"none",schedule:"always",start_date:null,end_date:null,months:[]}:null,error:null}}};return q},channel(){const c={on(_event:any,_filter:any,fn:()=>void){get().signal=fn;return c},subscribe(fn:(status:string)=>void){fn("SUBSCRIBED");return c}};return c},async removeChannel(){}}}');
 write('angelcare-marketplace/bd-network/public-actions.ts','export async function resolveBDPublicIdentity(keys:string[]){const x=(window as any).__bdTest;return {revision:String(x.value)+x.mode,rows:keys.filter(()=>x.value).map(lookup_key=>({lookup_key,reference:String(x.value)})),visual:{enabled:true,source:"preset",preset_id:"v-arrow-left",image_png:null,motion:"none",schedule:"always",start_date:null,end_date:null,months:[]},mode:x.mode}}');
 write('angelcare-marketplace/bd-network/rule-actions.ts','import type {BDCounterMode} from "./counter";export async function readBDCounter(_scope:string):Promise<BDCounterMode>{return (window as any).__bdTest.mode} export async function publishBDCounter(_scope:string,mode:BDCounterMode):Promise<BDCounterMode>{const x=(window as any).__bdTest;x.mode=mode;x.signal?.();return mode}');
 write('app/layout.tsx','import type {ReactNode} from "react";export default function Layout({children}:{children:ReactNode}){return <html><body>{children}</body></html>}');
 write('app/page.tsx','"use client";import {BDBadge} from "@/angelcare-marketplace/bd-network/Badge";import CounterWorkspace from "@/angelcare-marketplace/bd-network/CounterWorkspace";export default function Page(){if(typeof window!=="undefined"&&!(window as any).__bdTest)(window as any).__bdTest={value:"490008677",mode:"none"};return <main><div id="badges" style={{display:"flex",gap:12}}>{(["product","service","academy","b2b"] as const).map(kind=><div key={kind} style={{position:"relative",width:180,height:100}}><BDBadge kind={kind} id="10000000-0000-0000-0000-000000000001" card={kind==="product"}/></div>)}</div><CounterWorkspace scope="catalogue"/><div style={{height:1800}}/></main>}');
 let logs='';
 child=spawn(process.execPath,[require.resolve('next/dist/bin/next'),'dev',temp,'--webpack','--hostname','127.0.0.1','-p',String(port)],{cwd:temp,env:{...process.env,NEXT_TELEMETRY_DISABLED:'1'},stdio:['ignore','pipe','pipe']});
 for(const stream of [child.stdout,child.stderr])stream.on('data',b=>{logs=(logs+b).slice(-12000)});
 for(let i=0;i<60;i++){if(child.exitCode!==null)throw Error(logs);try{const r=await fetch(origin,{signal:AbortSignal.timeout(30000)});if(r.ok)break;if(i===59)throw Error(logs)}catch(e){if(i===59)throw e}await new Promise(r=>setTimeout(r,500))}
 browser=await chromium.launch({headless:true,...(process.env.BD_COUNTER_CHROME?{executablePath:process.env.BD_COUNTER_CHROME}:{}),args:['--no-sandbox']});const page=await browser.newPage({viewport:{width:1280,height:900}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin,{waitUntil:'networkidle'});
 const badge=page.locator('[data-bd-network="product"]'),all=page.locator('#badges [data-bd-network]');
 const running=badge.locator('[data-running="true"]');
 const update=async value=>page.evaluate(v=>{window.__bdTest.value=v;window.__bdTest.signal?.()},value);
 const equal=async value=>{
  await page.waitForFunction(v=>Array.from(document.querySelectorAll('#badges [data-bd-network]')).length===4&&Array.from(document.querySelectorAll('#badges [data-bd-network]')).every(el=>el.innerText===v&&!el.querySelector('[data-running="true"]')&&!el.hasAttribute('title')),value);
  assert.equal(await all.count(),4);assert.equal(await badge.locator('svg').count(),1);assert.equal(await badge.getAttribute('aria-label'),'BD reference '+value);
 };
 await equal('490008677');
 assert.equal(await badge.getAttribute('data-bd-placement'),'image');
 assert.equal(await badge.evaluate(el=>getComputedStyle(el).bottom),'4px');
 assert.equal(await badge.locator('svg').evaluate(el=>getComputedStyle(el).width),'16px');
 const modes=['Odometer Animation','Count-Up Animation','Staggered Digit Roll','Slot Machine Counter','Ease-Out Counter'];
 for(let i=0;i<modes.length;i++){
  await page.getByRole('button',{name:new RegExp('^'+modes[i])}).click();
  await page.getByRole('button',{name:'PUBLIER L’EFFET',exact:true}).click();
  await page.getByRole('status').waitFor();
  // Configuration changes do not animate a previously unchanged value.
  assert.equal(await running.count(),0);
  const value=String(514509111+i*10009);
  await update(value);await running.waitFor({state:'attached',timeout:5000});await equal(value);
  await update(value);await page.waitForTimeout(120);assert.equal(await running.count(),0);
 }
 await page.emulateMedia({reducedMotion:'reduce'});await update('000000001');await equal('000000001');assert.equal(await running.count(),0);
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));await update('000000002');await page.waitForTimeout(200);assert.equal(await running.count(),0);
 await page.evaluate(()=>window.scrollTo(0,0));await equal('000000002');
 await update('000000001');await running.waitFor({state:'attached'});await equal('000000001');
 await page.getByRole('button',{name:/^Fixe/}).click();await page.getByRole('button',{name:'PUBLIER L’EFFET',exact:true}).click();await page.getByRole('status').waitFor();
 await update('000000003');await equal('000000003');assert.equal(await running.count(),0);
 await update('');await badge.waitFor({state:'detached'});
 assert.deepEqual(errors,[]);
 console.log('ANGELCARE_BD_NETWORK_COUNTER_R1_BROWSER=PASS');
} finally {
 if(browser)await browser.close();
 if(child&&child.exitCode===null){child.kill('SIGTERM');await new Promise(r=>{child.once('exit',r);setTimeout(r,2000).unref()})}
 rmSync(temp,{recursive:true,force:true});
}
