"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),ts=require("typescript");
for(const ext of [".ts",".tsx"])require.extensions[ext]=(mod,file)=>{
 const result=ts.transpileModule(fs.readFileSync(file,"utf8"),{fileName:file,reportDiagnostics:true,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}});
 assert.equal((result.diagnostics||[]).filter(d=>d.category===ts.DiagnosticCategory.Error).length,0,file);
 mod._compile(result.outputText,file);
};
const app=path.resolve(__dirname,".."),root=path.join(app,"angelcare-marketplace/kidflix/bd-network");
const c=require(root+"/registry-contract.ts"),r=require(root+"/rules.ts"),fot=require(root+"/fot-catalog.ts");
assert.equal(c.kinds.length,16);assert.equal(new Set(c.kinds).size,16);
for(const kind of c.kinds){assert.equal(typeof c.categoryLabels[kind],"string");assert.equal(c.lookupKeys(kind,"a1000000-0000-4000-8000-000000000001")[0],kind+":a1000000-0000-4000-8000-000000000001");}
const entries=[{title:"Même titre",reference:"000001"},{title:"Même titre",reference:"9".repeat(64)},{title:'"Hello", العربية\nLigne 2',reference:""}];
assert.deepEqual(c.parseCSV(c.encodeCSV(entries)),entries);
assert.deepEqual(c.parseCSV('title;reference\r\n"Same";"0007"\r\n'),[{title:"Same",reference:"0007"}]);
for(const v of ["","0","0001","9".repeat(64)])assert.equal(c.referenceValid(v),true);
for(const v of ["-1","1.5","1e8","9".repeat(65),"١٢٣","1,000"])assert.equal(c.referenceValid(v),false);
for(const v of ['title,reference\n"broken,5','title,reference\n"X","1e5"','id,reference\nX,10','title,reference\nX,1,2'])assert.throws(()=>c.parseCSV(v));
const base=r.defaultFormula();
for(const frequency of [1,5,10,24,1440])for(const duration of ["7d","1m","1y","manual"])for(const mode of ["fixed","percent"])assert.equal(r.validFormula({...base,frequency,duration,mode}),true);
for(const frequency of [0,1441,1.5])assert.equal(r.validFormula({...base,frequency}),false);
for(const amount of ["","0","-1","1e3","9".repeat(65)])assert.equal(r.validFormula({...base,amount}),false);
assert.equal(r.validFormula({...base,mode:"fixed",amount:"1.5"}),false);
assert.equal(r.validFormula({...base,mode:"percent",amount:"0.45"}),true);
assert.equal(r.validFormula({...base,duration:"custom",ends_at:null}),false);
assert.equal(r.validFormula({...base,duration:"custom",ends_at:"2027-01-01T00:00:00Z"}),true);
assert.equal(r.ruleProgress({started_at:"2026-12-10T00:00:00Z",ends_at:"2026-12-11T00:00:00Z"},"2026-12-10T12:00:00Z"),50);
assert.equal(fot.BD_FOT.length,10);assert.equal(fot.BD_FOT.reduce((s,x)=>s+x.sections.length,0),90);
const sql=fs.readFileSync(path.join(app,"docs/KIDFLIX_BD_NETWORK_R2.sql"),"utf8"),route=fs.readFileSync(path.join(app,"app/api/angelcare-marketplace/admin/digital-customer-experience/bd-network-kidflix/r2/route.ts"),"utf8");
for(const match of route.matchAll(/db\.rpc\("(ac_kidflix_bd_[a-z0-9_]+)"/g))assert.ok(sql.includes("FUNCTION public."+match[1]+"("),match[1]);
assert.doesNotMatch(sql,/(UPDATE|DELETE FROM|INSERT INTO) public\.ac_dce_/);
assert.doesNotMatch(sql,/(UPDATE|DELETE FROM|INSERT INTO) public\.ac_bd_/);
assert.match(sql,/KIDFLIX_BD_R2_RUNTIME_SMOKE_ROLLBACK_PASS/);
assert.match(sql,/cron\.schedule\('kidflix-bd-network-r2'/);
assert.match(route,/assertAdminLoginSameOrigin/);assert.match(route,/authorize\(c,"publish"\)/);
for(const name of ["Workspace.tsx","RuleWorkspace.tsx","VisualWorkspace.tsx","CounterWorkspace.tsx","DashboardWorkspace.tsx","HistoryWorkspace.tsx","BDFotWorkspace.tsx"]){
 const file=path.join(root,name),source=fs.readFileSync(file,"utf8"),res=ts.transpileModule(source,{fileName:file,reportDiagnostics:true,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}});
 assert.equal((res.diagnostics||[]).filter(d=>d.category===ts.DiagnosticCategory.Error).length,0,file);
}
const legacyReads=sql.split("\n").filter(l=>l.includes("FROM public.ac_kidflix_bd_audit_r1 a"));
assert.equal(legacyReads.length,2);
for(const l of legacyReads){assert.ok(l.includes("coalesce(to_jsonb(a)->>'actor',to_jsonb(a)->>'actor_id')"));assert.doesNotMatch(l,/\ba\.actor_id\b/);}
for(const l of legacyReads){assert.doesNotMatch(l,/\ba\.scope_key\b/);assert.ok(l.includes("to_jsonb(a)->>'scope_key'"));assert.ok(l.includes("to_jsonb(a) ? 'tenant_id' AND to_jsonb(a) ? 'territory_id'"));assert.ok(l.includes("ELSE nullif(to_jsonb(a)->>'scope','') END)=p_scope"));}
assert.ok(sql.includes("((config->'visual'::text)-'image_png'::text)"));
assert.doesNotMatch(sql,/->\s*'[^']+'\s*-\s*'/);
console.log("KIDFLIX_BD_NETWORK_R2_SOURCE_CONTRACT=PASS");
