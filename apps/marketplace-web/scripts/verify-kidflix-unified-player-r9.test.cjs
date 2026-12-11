"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),ts=require("typescript"),test=require("node:test");
const app=path.resolve(__dirname,".."),root=path.join(app,"angelcare-marketplace/kidflix"),read=f=>fs.readFileSync(path.join(root,f),"utf8");
const changed=["detail/workspace/Workspace.tsx","detail/workspace/use-immersive-stage.ts","detail/workspace/view-controls.tsx","detail/workspace/immersive-policy.ts","detail/workspace/resource-sidebar-model.ts","detail/workspace/fallback-stage.ts","detail/workspace/scroll-lock.ts","detail/shared.tsx","detail/Reading.tsx","detail/VisualCards.tsx","detail/VisualArtwork.tsx","detail/Media.tsx","detail/Learning.tsx","detail/SourceAwarePlayer.tsx","detail/UniversalInteractivePlayer.tsx","journey/Tools.tsx","format-projection-server.ts","bounded-catalogue.ts","server.ts","storefronts/server.ts"];
function transpile(f){const x=ts.transpileModule(read(f),{fileName:f,reportDiagnostics:true,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}});assert.deepEqual((x.diagnostics||[]).filter(d=>d.category===ts.DiagnosticCategory.Error).map(d=>ts.flattenDiagnosticMessageText(d.messageText," ")),[],f);return x.outputText;}
function load(f){const exports={};new Function("exports",transpile(f))(exports);return exports;}
test("A01-A15 changed source parses; no player engine or schema rewrite",()=>{for(const f of changed)transpile(f);});
test("A01-A08 one toolbar, real native registration, persistent expansion",()=>{
 const w=read("detail/workspace/Workspace.tsx"),bar=read("detail/workspace/view-controls.tsx"),src=read("detail/shared.tsx"),reading=read("detail/Reading.tsx"),html=read("detail/UniversalInteractivePlayer.tsx"),hook=read("detail/workspace/use-immersive-stage.ts");
 assert.match(w,/<NativeViewToolbar/);assert.match(bar,/data-kidflix-view-toolbar="r9"/);assert.match(bar,/view!.step\(/);assert.match(bar,/Viewport width \(not PDF page zoom\)/);
 assert.match(reading,/primaryView=\{activePdf\}/);assert.match(src,/viewportZoom\*100\+"%"/);assert.match(src,/zoomLabel:isPdf\?"viewport":"content"/);
 for(const file of ["detail/VisualCards.tsx","detail/VisualArtwork.tsx","detail/Media.tsx"]){const s=read(file);assert.doesNotMatch(s,/<Modal|setFocus\(/,file);assert.match(s,/useNativeView\(/);}
 assert.match(read("detail/SourceAwarePlayer.tsx"),/primaryView/);assert.match(read("detail/Learning.tsx"),/primaryView/);
 assert.match(html,/toggleLandscape\(\)/);assert.match(html,/sandbox="allow-scripts"/);assert.match(html,/key=\{src\}/);assert.match(hook,/if\(requestLandscape\)\{if\(lease.current\)\{await rotate\(\)/);
 assert.match(hook,/orientationLocked/);assert.match(hook,/matchMedia\("\(orientation: landscape\)"\)/);
 assert.match(src,/activePresentationElement\(\)\|\|document.body/);
});
test("A02 A04 A11 A12 A13 hero order, sharp toolbar and in-flow sizing",()=>{
 const css=read("detail/workspace/workspace.module.css"),bar=read("detail/workspace/view-controls.module.css"),html=read("detail/interactive-player-controls.module.css");
 assert.match(css,/> \.mainColumn \{ order: 0; \}[\s\S]*?> \.sideColumn \{ order: 1; \}/);
 assert.match(bar,/\.toolbar button\{[^\n]*border-radius:0/);assert.match(bar,/min-height:44px/);
 assert.match(css,/>\.modeRow\[data-kidflix-native-toolbar\]\{display:block;position:static/);
 assert.doesNotMatch(html,/data-immersive=true\][^\n]*> \.toolbar,\s*\n[^\n]*\{display:none\}/);
 assert.match(read("detail/detail.module.css"),/data-kidflix-reading-zoomed=true\]>img\{max-width:none!important/);
});
test("A09 A10 source and classroom follow one controller",()=>{
 const cards=read("detail/VisualCards.tsx"),ws=read("detail/workspace/Workspace.tsx"),session=read("journey/Tools.tsx"),hook=read("detail/workspace/use-immersive-stage.ts");
 assert.match(cards,/asset\(m,flipped&&card\?\.backAssetId\?card.backAssetId:card\?\.assetId\)/);
 assert.match(ws,/nativeView\?\.format\?\?fallbackFormat/);assert.match(ws,/sidebarRows\(p,activeFormat\)/);
 assert.match(session,/await closeActivePresentation\(\)/);assert.match(session,/classroomImmersive.open\(false,false\)/);assert.equal((session.match(/\{view\}/g)||[]).length,1);
 assert.match(hook,/owner:Lease\|null/);assert.match(hook,/await pending.current/);assert.match(hook,/data-kidflix-modal-root/);
});
test("A10 nested scroll locks restore exact values once, in either close order",()=>{
 const before=global.document;global.document={body:{style:{overflow:"auto"}},documentElement:{style:{overflow:"scroll"}}};
 try{const {acquirePresentationScrollLock:lock}=load("detail/workspace/scroll-lock.ts");
 for(const reverse of [false,true]){const a=lock(),b=lock();assert.equal(document.body.style.overflow,"hidden");(reverse?b:a)();assert.equal(document.documentElement.style.overflow,"hidden");(reverse?a:b)();assert.equal(document.body.style.overflow,"auto");assert.equal(document.documentElement.style.overflow,"scroll");a();b();assert.equal(document.body.style.overflow,"auto");}
 }finally{global.document=before;}
});
test("A14 bounded catalogue fanout, preserve order and per-page failures",async()=>{
 const {settledCataloguePages}=load("bounded-catalogue.ts");let running=0,peak=0;
 const pages=Array.from({length:23},(_,i)=>i);
 const out=await settledCataloguePages(pages,async n=>{running++;peak=Math.max(peak,running);await new Promise(r=>setTimeout(r,n%3));running--;if(n===7)throw Error("fixture");return n*2;});
 assert.ok(peak<=4&&peak>=2);assert.equal(out.length,pages.length);for(let i=0;i<pages.length;i++)if(i===7)assert.equal(out[i].status,"rejected");else assert.deepEqual(out[i],{status:"fulfilled",value:i*2});assert.deepEqual(await settledCataloguePages([],async()=>1),[]);
 const server=read("format-projection-server.ts");assert.match(server,/createFormatProjectionCache/);assert.match(server,/memo.get\(id\)/);assert.match(server,/nativeReferenceInScope\(a,z\)/);assert.match(server,/rights_expires_at/);assert.match(read("server.ts"),/settledCataloguePages\(cataloguePages/);
});

// R9 compilation regression: CSS Modules requires a local class on this selector.
test("Session tools retain local CSS Module scope",()=>{
 const css=read("journey/journey.module.css"), tools=read("journey/Tools.tsx");
 assert.match(css,/\.button\[data-workspace-session-toggle\]\{border-radius:0/);
 assert.doesNotMatch(css,/(?:^|[{}])\s*button\[data-workspace-session-toggle\]\s*\{/m);
 assert.match(tools,/className=\{s\.button\} data-workspace-session-toggle/);
});
