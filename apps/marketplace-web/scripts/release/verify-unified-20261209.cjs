"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),cp=require("node:child_process");
const root=path.resolve(__dirname,"../../../.."),m=require("./unified-20261209.json");
const git=(...args)=>cp.execFileSync("git",args,{cwd:root,encoding:"utf8",maxBuffer:64*1024*1024}).trim();
for(const sha of m.requiredAncestors)assert.equal(git("merge-base",sha,"HEAD"),sha,"Missing approved ancestry "+sha);
const actual=git("diff","--name-only",m.base,"HEAD").split("\n").filter(Boolean).sort();
assert.deepEqual(actual,[...m.files.map(x=>x.path),...m.releaseFiles].sort(),"Unexpected consolidated delta");
for(const e of m.files){if(e.mode==="000000"){assert.equal(git("ls-tree","HEAD","--",e.path),"","Deleted source returned "+e.path);assert.equal(fs.existsSync(path.join(root,e.path)),false,"Deleted checkout source returned "+e.path);continue;}assert.equal(git("rev-parse","HEAD:"+e.path),e.blob,"Source drift "+e.path);if(e.mode==="100644"||e.mode==="100755")assert.equal(git("hash-object","--no-filters",path.join(root,e.path)),e.blob,"Checkout drift "+e.path);}
assert.equal(git("diff","--name-only",m.base,"HEAD","--","apps/ops-web"),"","OPS source drift");
console.log("ANGELCARE_UNIFIED_20261209_SOURCE=PASS; FILES="+actual.length+"; SHA="+git("rev-parse","HEAD"));
cp.execFileSync(process.execPath,[path.join(root,"apps/marketplace-web/scripts/angelcare-marketplace/verify-approved-header-localization-r6.mjs")],{cwd:root,stdio:"inherit"});
