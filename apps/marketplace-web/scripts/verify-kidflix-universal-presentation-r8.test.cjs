"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),ts=require("typescript");
const root=path.resolve(__dirname,"../angelcare-marketplace/kidflix");
for(const ext of [".ts",".tsx"])require.extensions[ext]=(mod,file)=>{
 const result=ts.transpileModule(fs.readFileSync(file,"utf8"),{fileName:file,reportDiagnostics:true,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}});
 assert.equal((result.diagnostics||[]).filter(d=>d.category===ts.DiagnosticCategory.Error).length,0,file);
 mod._compile(result.outputText,file);
};
const {sourceFormats,formatSourceIds,downloadMimeAllowed}=require(root+"/detail/published-media.ts");
const {WORLDS}=require(root+"/catalogue.ts");
const id="a1000000-0000-4000-8000-000000000001",cover="a1000000-0000-4000-8000-000000000002",other="a1000000-0000-4000-8000-000000000003";
const formats=[["application/pdf","PDF"],["image/png","PNG"],["image/jpeg","JPEG"],["image/webp","WEBP"],["image/avif","AVIF"],["audio/mpeg","MP3"],["video/mp4","MP4"]];
const source=(family,mime,downloadAllowed)=>({family,definition:{downloadAllowed,coverAssetId:cover,[family==="visual-cards"?"cards":family==="presentations"?"frames":"units"]:[{assetId:id,kind:"wrong"}]},bindings:{media:{[id]:{mime,url:"https://example.test/resource"},[cover]:{mime:"image/png",url:"https://example.test/cover"},[other]:{mime:"application/pdf",url:"https://example.test/unused"}}}});
assert.equal(WORLDS.length,16);
let cases=0;
for(const w of WORLDS)for(const [mime,format] of formats)for(const download of [true,false]){
 const m=source(w.key,mime,download);
 assert.deepEqual(sourceFormats(m),[format]);assert.deepEqual(formatSourceIds(w.key,m.definition),[id]);assert.equal(downloadMimeAllowed(mime),mime==="application/pdf"||mime==="image/png");cases++;
 const missing=structuredClone(m);delete missing.bindings.media[id];assert.deepEqual(sourceFormats(missing),[]);
 const wrong=structuredClone(m);wrong.bindings.media[id].url="javascript:alert(1)";assert.deepEqual(sourceFormats(wrong),[]);
}
const onlyCover=source("printables","image/png",true);onlyCover.definition.units=[];assert.deepEqual(sourceFormats(onlyCover),[]);
const out=source("documents","application/pdf",false);out.definition.units=[];out.definition.outputs=[{id:"published",label:"PDF",assetId:id,mime:"application/pdf"}];assert.deepEqual(sourceFormats(out),["PDF"]);out.definition.outputs[0].enabled=false;assert.deepEqual(sourceFormats(out),[]);
const mismatched=source("documents","video/mp4",false);mismatched.definition.units=[];mismatched.definition.outputs=[{id:"published",label:"PDF",assetId:id,mime:"application/pdf"}];assert.deepEqual(sourceFormats(mismatched),[]);
const html=source("printables","application/pdf",true);html.definition.delivery={kind:"html"};html.definition.interactivePackage={id:other};assert.deepEqual(sourceFormats(html),["HTML"]);html.definition.delivery={kind:"native"};assert.deepEqual(sourceFormats(html),["PDF"]);
const mixed=source("printables","application/pdf",false);mixed.definition.units.push({contentAssetId:other});mixed.bindings.media[other].mime="image/png";assert.deepEqual(sourceFormats(mixed),["PDF","PNG"]);
const read=f=>fs.readFileSync(path.join(root,f),"utf8");
const shared=read("detail/shared.tsx"),reading=read("detail/Reading.tsx"),workspace=read("detail/workspace/Workspace.tsx"),sidebar=read("detail/workspace/resource-sidebar-model.ts"),session=read("journey/Tools.tsx"),server=read("format-projection-server.ts");
const pdf=shared.slice(shared.indexOf('data-kidflix-native-source="pdf"'),shared.indexOf('export function Modal'));
assert.doesNotMatch(pdf,/t\("retry"/);assert.match(pdf,/onError=\{\(\)=>setFailed\(true\)\}/);
assert.match(shared,/a&&failed\?<Button/);assert.match(shared,/createPortal\(rendered, activePresentationElement\(\)\|\|document.body\)/);
assert.doesNotMatch(reading,/<Modal|setFocus\(/);assert.match(reading,/useNativeView\(/);assert.match(reading,/primaryView=\{activePdf\}/);assert.match(reading,/data-kidflix-reading-format/);
assert.match(workspace,/sourceFormats\(m,d\)/);assert.match(read("detail/workspace/view-controls.tsx"),/data-kidflix-immersive-toggle/);assert.match(sidebar,/sourceFormats\(m,d\)/);assert.match(session,/classroomPdf = delivery.mode!==/);
for(const f of ["server.ts","documents/server.ts","storefronts/server.ts"])assert.match(read(f),/await verifiedCardFormats\(/);
assert.match(server,/eq\("state","published"\)/);assert.match(server,/z.record_id===row.id/);assert.match(server,/nativeReferenceInScope\(a,z\)/);assert.match(server,/rights_expires_at/);assert.match(server,/cachedRows\(mediaIds,cache\.media/);assert.match(server,/chunks\(fresh\)/);
assert.match(read("detail/detail.module.css"),/\.reference \.readerTools\[data-kidflix-view-tools\]\{background:#fff;[^\n]*border-radius:0/);
console.log("KIDFLIX_R8_FORMAT_MATRIX="+cases+"; SOURCE_CONTRACT=PASS");
