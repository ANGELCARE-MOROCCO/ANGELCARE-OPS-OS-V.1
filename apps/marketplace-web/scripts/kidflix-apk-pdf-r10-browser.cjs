"use strict";
/* Real PDF.js canvas pixels, actual shared public player and versioned runtime endpoint;
   synthetic binary only. This is a browser test, not physical Android certification. */
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),http=require("node:http"),assert=require("node:assert/strict"),esbuild=require("esbuild"),ts=require("typescript");
const {chromium}=require("playwright"),{PDFDocument,rgb}=require("pdf-lib");
const app=path.resolve(__dirname,".."),out=fs.mkdtempSync(path.join(os.tmpdir(),"kidflix-pdf-r10-"));
const runtimeFile=path.join(app,"app/api/kidflix/pdf-runtime/[...file]/route.ts");
const runtimeExports={};
new Function("require","exports",ts.transpileModule(fs.readFileSync(runtimeFile,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText)(require,runtimeExports);
process.chdir(app);
esbuild.buildSync({entryPoints:[path.join(__dirname,"kidflix-mobile-fullscreen/preview-entry.tsx")],outfile:path.join(out,"entry.js"),bundle:true,jsx:"automatic",alias:{"@":app,"next/link":path.join(app,"scripts/kidflix-dossier-workspace/next-stub.tsx"),"next/navigation":path.join(app,"scripts/kidflix-dossier-workspace/next-stub.tsx"),"next/dynamic":path.join(app,"scripts/kidflix-dossier-workspace/next-dynamic-stub.tsx")},define:{"process.env.NEXT_PUBLIC_KIDFLIX_INTERACTIVE_RUNTIME_ORIGIN":JSON.stringify("https://my.angelcarehub.com"),"process.env.NEXT_PUBLIC_KIDFLIX_OFFICIAL_LOGO_PATH":JSON.stringify("")},nodePaths:[path.join(app,"node_modules")],logLevel:"warning"});
let bytes,failNext=false,compatRequests=0,runtimeRequests=0;
const server=http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,"http://127.0.0.1");
  if(url.pathname.startsWith("/api/kidflix/pdf-runtime/")){
   runtimeRequests++;
   const file=url.pathname.slice("/api/kidflix/pdf-runtime/".length).split("/");
   const response=await runtimeExports.GET(new Request(url),{params:Promise.resolve({file})});
   res.writeHead(response.status,Object.fromEntries(response.headers));return res.end(Buffer.from(await response.arrayBuffer()));
  }
  if(url.pathname==="/api/kidflix/pdf-compat"){
   compatRequests++;
   if(failNext){failNext=false;res.writeHead(503,{"Content-Type":"application/json"});return res.end("{}");}
   assert.match(req.headers["user-agent"]||"",/KidFlixAPK\/1\.0\.1/);
   assert.equal(url.searchParams.get("asset"),"44444444-4444-4444-8444-444444444444");
   assert.equal(url.searchParams.get("release"),"22222222-2222-4222-8222-222222222222");
   res.writeHead(200,{"Content-Type":"application/pdf","Content-Length":bytes.length,"Cache-Control":"no-store"});return res.end(bytes);
  }
  if(url.pathname==="/qa.pdf"){res.writeHead(200,{"Content-Type":"application/pdf"});return res.end(bytes);}
  if(url.pathname==="/entry.js"||url.pathname==="/entry.css"){res.setHeader("Content-Type",url.pathname.endsWith(".css")?"text/css":"text/javascript");return res.end(fs.readFileSync(out+url.pathname));}
  if(url.pathname==="/qa.svg"||url.pathname==="/api/kidflix/media"){res.setHeader("Content-Type","image/svg+xml");return res.end('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="220"><rect width="240" height="220" fill="#edf7ff"/></svg>');}
  res.setHeader("Content-Type","text/html");res.end('<!doctype html><html><head><link rel="stylesheet" href="/entry.css"><style>body{margin:0;font-family:Arial}#clipping-parent{margin:10px;}</style></head><body><div id="root"></div><script src="/entry.js"></script></body></html>');
 }catch(e){console.error(e);if(!res.headersSent)res.writeHead(500);res.end();}
});
const ua="Mozilla/5.0 (Linux; Android 14; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/125.0.0.0 Mobile Safari/537.36";
(async()=>{let browser;try{
 const pdf=await PDFDocument.create();
 for(const color of [rgb(1,0,0),rgb(0,0,1)]){const page=pdf.addPage([240,320]);page.drawRectangle({x:0,y:0,width:240,height:320,color});}
 bytes=Buffer.from(await pdf.save());
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));const origin="http://127.0.0.1:"+server.address().port;
 browser=await chromium.launch({headless:true,executablePath:process.env.KIDFLIX_QA_CHROME||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]});
 const ready=async(page,index)=>page.waitForFunction(({index})=>{
  const reader=document.querySelector('[data-kidflix-apk-pdf="r10"][data-kidflix-pdf-phase="ready"]'),canvas=reader?.querySelector("canvas");
  if(!canvas||reader.querySelectorAll("canvas").length!==1||!canvas.width||!canvas.height)return false;
  const color=canvas.getContext("2d").getImageData(Math.floor(canvas.width/2),Math.floor(canvas.height/2),1,1).data;
  return index===1?color[0]>200&&color[2]<30:color[2]>200&&color[0]<30;
 },{index},{timeout:30000});
 for(const userAgent of [undefined,ua]){
  const before=runtimeRequests,old=compatRequests,context=await browser.newContext({viewport:{width:390,height:844},...(userAgent?{userAgent}:{})}),page=await context.newPage();
  await page.goto(origin+"/?locale=en&pdf=1");await page.locator('[data-kidflix-native-source=pdf] iframe').waitFor();
  assert.equal(await page.locator('[data-kidflix-apk-pdf]').count(),0);assert.equal(runtimeRequests,before);assert.equal(compatRequests,old);await context.close();
 }
 const context=await browser.newContext({viewport:{width:390,height:844},userAgent:ua+" KidFlixAPK/1.0.1"}),page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
 failNext=true;await page.goto(origin+"/?locale=en&pdf=1");
 const reader=page.locator('[data-kidflix-apk-pdf="r10"]');
 await reader.getByRole("alert").waitFor({timeout:30000});await reader.getByRole("button",{name:"Retry",exact:true}).click();await ready(page,1);
 assert.equal(await page.locator('[data-kidflix-native-source=pdf] iframe').count(),0);
 await reader.getByRole("button",{name:"Next",exact:true}).click();await ready(page,2);
 const toolbar=page.locator('[data-kidflix-view-toolbar="r9"]').first();await toolbar.locator("button").filter({hasText:"+"}).click();await ready(page,2);
 await page.setViewportSize({width:844,height:390});await ready(page,2);
 await reader.getByRole("button",{name:"Previous",exact:true}).click();await ready(page,1);
 assert.equal(await reader.locator("canvas").count(),1);assert.deepEqual(errors,[]);assert.ok(compatRequests>=2&&runtimeRequests>=3);
 const before=compatRequests;await page.goto(origin+"/?locale=en&mixed=1");await page.waitForFunction(()=>[...document.querySelectorAll('[data-kidflix-source-player=image] img')].some(img=>img.complete&&img.naturalWidth>0));
 assert.equal(await page.locator('[data-kidflix-apk-pdf]').count(),0);assert.equal(compatRequests,before);
 await context.close();console.log("KIDFLIX_APK_PDF_R10_BROWSER=PASS (synthetic PDF, real canvas, retry, page navigation, zoom, orientation, unmarked browsers and image isolation)");
 }finally{await browser?.close();server.close();fs.rmSync(out,{recursive:true,force:true});}})().catch(e=>{console.error(e);process.exitCode=1;});
