"use strict";
// Shared production Source, reader, export dialog, PDF engine and HTTP handler.
// Publication and vault I/O are test boundaries; this is not physical-device certification.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),assert=require('node:assert/strict'),esbuild=require('esbuild');
const {chromium}=require('playwright'),{PDFDocument,rgb}=require('pdf-lib');
const app=path.resolve(__dirname,'..'),out=fs.mkdtempSync(path.join(os.tmpdir(),'kf-pdf-r11-'));process.chdir(app);
const id='44444444-4444-4444-8444-444444444444',release='22222222-2222-4222-8222-222222222222';
const m={key:'qa-pdf',releaseId:release,title:'KidFlix — Learning PDF',family:'documents',definition:{downloadAllowed:true,units:[{id:'u',assetId:id}],outputs:[{id:'whole-pdf',label:'PDF',assetId:id,mime:'application/pdf',scope:'whole',enabled:true}]},bindings:{media:{[id]:{url:'/api/angelcare-marketplace/media/'+id+'/qa.pdf',mime:'application/pdf'}}}};
let bytes,failNext=false,downloads=0,cancelled=0;let browser,server;
(async()=>{try{
 const doc=await PDFDocument.create();for(const color of [rgb(1,0,0),rgb(0,0,1)]){const page=doc.addPage([240,320]);page.drawRectangle({x:0,y:0,width:240,height:320,color});}bytes=Buffer.from(await doc.save());
 const stub={name:'published-native-boundaries',setup(build){build.onResolve({filter:/\/kidflix\/(detail\/service|documents\/delivery|server)$/},a=>({path:a.path,namespace:'boundary'}));build.onLoad({filter:/.*/,namespace:'boundary'},a=>({contents:a.path.endsWith('/detail/service')?'export const getDetail=async()=>globalThis.__pdfFixture;':a.path.endsWith('/documents/delivery')?'export const fetchPublishedDocumentBinary=async()=>globalThis.__pdfBytes;':'export const publicHost=h=>h;',loader:'js'}));}};
 await esbuild.build({entryPoints:['app/api/kidflix/pdf-compat/route.ts'],outfile:path.join(out,'route.cjs'),bundle:true,platform:'node',format:'cjs',alias:{'@':app},plugins:[stub],logLevel:'silent'});
 await esbuild.build({entryPoints:['app/api/kidflix/pdf-runtime/[...file]/route.ts'],outfile:path.join(out,'runtime.cjs'),bundle:true,platform:'node',format:'cjs',logLevel:'silent'});
 await esbuild.build({entryPoints:['scripts/kidflix-pdf-r11-preview.tsx'],outfile:path.join(out,'entry.js'),bundle:true,jsx:'automatic',alias:{'@':app},define:{'process.env.NODE_ENV':'"production"'},logLevel:'silent'});
 const route=require(path.join(out,'route.cjs')),runtime=require(path.join(out,'runtime.cjs'));globalThis.__pdfFixture={releaseId:release,manifest:m};globalThis.__pdfBytes=bytes;
 server=http.createServer(async(req,res)=>{try{
  const u=new URL(req.url,'http://127.0.0.1');
  if(u.pathname==='/api/kidflix/pdf-compat'){
   if(failNext){failNext=false;res.writeHead(503,{'Content-Type':'application/json'});return res.end('{"error":"PDF_BINARY_UNAVAILABLE"}');}
   const result=await route.GET(new Request(u,{headers:{host:'my.angelcarehub.com','user-agent':req.headers['user-agent']||''}}));
   const data=Buffer.from(await result.arrayBuffer());res.writeHead(result.status,Object.fromEntries(result.headers));
   if(u.searchParams.get('mode')==='download'&&result.status===200){downloads++;let sent=0;const timer=setInterval(()=>{if(sent>=data.length){clearInterval(timer);res.end();}else{const end=Math.min(data.length,sent+Math.ceil(data.length/8));res.write(data.subarray(sent,end));sent=end;}},100);res.on('close',()=>{clearInterval(timer);if(sent<data.length)cancelled++;});return;}
   return res.end(data);
  }
  if(u.pathname.startsWith('/api/kidflix/pdf-runtime/')){const r=await runtime.GET(new Request(u),{params:Promise.resolve({file:u.pathname.split('/').slice(4)})});res.writeHead(r.status,Object.fromEntries(r.headers));return res.end(Buffer.from(await r.arrayBuffer()));}
  if(u.pathname==='/entry.js'||u.pathname==='/entry.css'){res.setHeader('Content-Type',u.pathname.endsWith('.css')?'text/css':'text/javascript');return res.end(fs.readFileSync(out+u.pathname));}
  if(u.pathname.startsWith('/api/')){res.writeHead(200,{'Content-Type':'application/json'});return res.end('{}');}
  res.setHeader('Content-Type','text/html');res.end('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/entry.css"><style>body{margin:0;font:14px Arial;background:#fff}#root{padding:6px;max-width:1000px;margin:auto}</style></head><body><div id="root"></div><script src="/entry.js"></script></body></html>');
 }catch(e){console.error(e);if(!res.headersSent)res.writeHead(500);res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 let executablePath=process.env.KIDFLIX_QA_CHROME;if(!executablePath)try{executablePath=await (require('@sparticuz/chromium').default||require('@sparticuz/chromium')).executablePath();}catch{}
 browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const ua='Mozilla/5.0 (Linux; Android 14; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36';
 const ready=async(page,index=1)=>page.waitForFunction(index=>{const e=document.querySelector('[data-kidflix-pdf="r11"][data-kidflix-pdf-phase="ready"]'),c=e?.querySelector('canvas');if(!c?.width)return false;const color=c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data;return index===1?color[0]>200&&color[2]<30:color[2]>200&&color[0]<30;},index,{timeout:30000});
 for(const [name,agent,width] of [['desktop',undefined,1280],['android',ua,390],['old-apk',ua+' KidFlixAPK/1.0.1',390],['new-apk',ua+' KidFlixAPK/1.0.2 KidFlixExport/1',390],['ios','Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1',390]]){
  const context=await browser.newContext({viewport:{width,height:844},...(agent?{userAgent:agent}:{})}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin);await ready(page);assert.equal(await page.locator('iframe,object,embed').count(),0,name);
  assert.equal(await page.locator('[data-kidflix-view-toolbar]').count(),1);await page.getByRole('button',{name:'Increase zoom',exact:true}).click();await ready(page);await page.getByRole('button',{name:'Fullscreen',exact:true}).click();await ready(page);await page.getByRole('button',{name:'Exit',exact:true}).click();await ready(page);await page.getByRole('button',{name:'Next page',exact:true}).click();await ready(page,2);
  await page.getByRole('button',{name:'Rotate page',exact:true}).click();await ready(page,2);await page.setViewportSize({width:844,height:390});await ready(page,2);
  assert.deepEqual(errors,[],name);if(name==='desktop'){
   await page.screenshot({path:path.join(out,'desktop.png')});
   const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'Download this PDF',exact:true}).click();const dialog=page.locator('[data-kidflix-pdf-download]');await dialog.waitFor();assert.equal(await dialog.locator('iframe').count(),0);await dialog.getByRole('progressbar').waitFor();const download=await downloadPromise;assert.match(download.suggestedFilename(),/\.pdf$/);assert.deepEqual(fs.readFileSync(await download.path()),bytes);await dialog.waitFor({state:'visible'});assert.equal(await dialog.getByRole('progressbar').getAttribute('aria-valuenow'),'100');await page.screenshot({path:path.join(out,'download.png')});await dialog.getByRole('button',{name:'Close',exact:true}).click();
   await page.getByRole('button',{name:'Download this PDF',exact:true}).click();await page.waitForFunction(()=>{const n=Number(document.querySelector('[data-kidflix-pdf-download] [role=progressbar]')?.getAttribute('aria-valuenow'));return n>0&&n<100;});await page.locator('[data-kidflix-pdf-download]').getByRole('button',{name:'Cancel',exact:true}).click();await page.waitForTimeout(200);assert.ok(cancelled>=1);
  }
  await page.goto(origin+'/?download=0');await ready(page);assert.equal(await page.getByRole('button',{name:'Download this PDF',exact:true}).count(),0);await context.close();
 }
 for(const locale of ['fr','ar']){const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();await page.goto(origin+'/?locale='+locale+'&download=0');await ready(page);assert.equal(await page.locator('iframe').count(),0);if(locale==='ar')assert.equal(await page.locator('[data-kidflix-pdf]').getAttribute('dir'),'rtl');await context.close();}
 const ctx=await browser.newContext(),p=await ctx.newPage();failNext=true;await p.goto(origin);await p.getByRole('alert').waitFor();await p.getByRole('button',{name:'Retry',exact:true}).click();await ready(p);await ctx.close();
 console.log('KIDFLIX_PDF_R11_BROWSER=PASS '+JSON.stringify({downloads,cancelled,evidence:out,devices:5}));
 }finally{await browser?.close();await new Promise(r=>server?server.close(r):r());}})().catch(e=>{console.error(e);process.exitCode=1;});
