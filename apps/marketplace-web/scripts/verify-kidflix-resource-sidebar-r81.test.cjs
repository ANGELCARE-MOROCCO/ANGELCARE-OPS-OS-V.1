"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),ts=require("typescript");
for(const ext of [".ts",".tsx"]) require.extensions[ext]=(mod,file)=> {
  const result=ts.transpileModule(fs.readFileSync(file,"utf8"),{fileName:file,reportDiagnostics:true,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}});
  assert.equal((result.diagnostics||[]).filter(d=>d.category===ts.DiagnosticCategory.Error).length,0,file);
  mod._compile(result.outputText,file);
};
const root=path.resolve(__dirname,"../angelcare-marketplace");
const {FAMILIES}=require(root+"/digital-customer-experience/registry.ts");
const {sidebarRows,sidebarProgress,sidebarKeywords,sidebarFileSize}=require(root+"/kidflix/detail/workspace/resource-sidebar-model.ts");
const icons=fs.readFileSync(root+"/kidflix/Icons.tsx","utf8").split("const icons = {")[1].split("};")[0];
const keys=new Set(icons.match(/[A-Z][A-Za-z0-9]+/g));
const p=(family,locale,mode,engine,definition={},state={})=>{const d={mode,continuityPolicy:"device",ageMin:1,ageMax:6,...definition};return {m:{family,definition:d,audience:"child",bindings:{media:{},offers:{}}},d,locale,engine,state,update(){}};};
assert.equal(FAMILIES.length,16);
let n=0;
for(const family of FAMILIES) {
  assert.equal(family.modesContract.length,4);
  for(const mode of family.modesContract) for(const locale of ["fr","en","ar"]) {
    const x=p(family.key,locale,mode.key,mode.engine,{responsibleStaffId:"PRIVATE_STAFF",privateReceiverId:"PRIVATE_RECEIVER",answer:"PRIVATE_ANSWER",internalNotes:"PRIVATE_NOTES"});
    const r=sidebarRows(x);
    assert.ok(r.some(v=>v.key==="mode"&&v.value));
    assert.ok(r.every(v=>v.value&&v.label&&keys.has(v.icon)),family.key+" "+locale);
    assert.equal(new Set(r.map(v=>v.key)).size,r.length);
    assert.doesNotMatch(JSON.stringify(r),/PRIVATE_/);
    assert.ok(!r.some(v=>v.key==="extent"));
    n++;
  }
}
assert.equal(n,192);
const cards=p("visual-cards","fr","Flashcard Study Mode","study",{cards:[{id:"a"},{id:"b"},{id:"c"},{id:"d"}]},{known:["a","a","unknown"]});
assert.equal(sidebarRows(cards).find(x=>x.key==="extent").value,"4");
assert.equal(sidebarProgress(cards).percent,25);
assert.equal(sidebarProgress({...cards,d:{...cards.d,continuityPolicy:"none"}}).percent,null);
assert.equal(sidebarProgress({...cards,state:{complete:true}}).percent,100);
const course=p("learning","en","Course player","course",{units:[{id:"a"},{id:"b"},{id:"c",required:false}]},{completed:["a"]});
assert.equal(sidebarProgress(course).percent,50);
const quiz=p("assessments","en","Quiz Player","quiz",{questions:[{id:"a"},{id:"b"}]},{answers:{a:"choice"}});
assert.equal(sidebarProgress(quiz).percent,50);
const form=p("forms","fr","Upload-Enabled Submission Page","upload",{fields:[{id:"a",type:"text"},{id:"b",type:"file"}],attachmentMaxMb:20});
assert.equal(sidebarRows(form).find(x=>x.key==="extent").value,"1");
assert.ok(!sidebarRows(form).some(x=>x.key==="attachmentMaxMb"));
const commerce=p("commerce","en","Shoppable Article","shoppable",{offers:[{nativeId:"offer"}]});
commerce.m.bindings.offers.offer={url:"/offer"};
assert.ok(!sidebarRows(commerce).some(x=>x.key==="extent"));
assert.equal(sidebarProgress(p("documents","en","Article Reader","article")).percent,null);
assert.deepEqual(sidebarKeywords({...cards,d:{subject:"Animals",skillTags:"Nature\nAnimals",keywords:["Wildlife","Nature"]}}),["Animals","Nature","Wildlife"]);
assert.equal(sidebarFileSize({asset:{bytes:1048576}},"en"),"1 MB");
assert.equal(sidebarFileSize({asset:{}},"en"),"");
console.log("KIDFLIX_R81_MODE_LANGUAGE_MATRIX="+n+"; NATIVE_PROGRESS_AND_PRIVACY=PASS");
