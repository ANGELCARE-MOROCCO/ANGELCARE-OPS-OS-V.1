"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),test=require("node:test"),ts=require("typescript");
const app=path.resolve(__dirname,".."),root=path.resolve(app,"../.."),read=f=>fs.readFileSync(path.join(app,f),"utf8"),detail="angelcare-marketplace/kidflix/detail/";
function load(f){const result=ts.transpileModule(read(f),{fileName:f,reportDiagnostics:true,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}});assert.deepEqual((result.diagnostics||[]).filter(d=>d.category===ts.DiagnosticCategory.Error),[]);const exports={};if(f.endsWith("apk-pdf-policy.ts"))new Function("exports",result.outputText)(exports);return exports;}
test("strict APK marker, not ordinary Android or generic WebView",()=>{
 const {usesApkPdfCompatibility:select}=load(detail+"apk-pdf-policy.ts");
 assert.equal(select("Mozilla/5.0 (Linux; Android 14; wv) Chrome/125.0 Mobile Safari/537.36 KidFlixAPK/1.0.1"),true);
 for(const ua of ["Mozilla/5.0 (Linux; Android 14) Chrome/125.0","Mozilla/5.0 (Linux; Android 14; wv)","Mozilla/5.0 Chrome/125.0 KidFlixAPK/1.0.1","Android FakeKidFlixAPK/1.0.1","Android KidFlixAPK/1.0.1evil","Android KidFlixAPK/2.0"])assert.equal(select(ua),false,ua);
});
test("PDF-only source branch and existing iframe/toolbar preserved",()=>{
 const src=read(detail+"shared.tsx");assert.match(src,/apkPdf=isPdf&&apk===true/);assert.match(src,/<ApkPdfCompatibility/);assert.match(src,/<iframe/);assert.match(src,/#toolbar=1/);assert.match(src,/useNativeView\(/);
 assert.match(src,/requestApk\?\?clientApk/);assert.match(read("app/kidflix/[locale]/experience/[key]/page.tsx"),/<ApkPdfBoundary enabled=\{usesApkPdfCompatibility/);
 for(const f of [detail+"shared.tsx",detail+"apk-pdf-context.tsx",detail+"ApkPdfCompatibility.tsx","app/api/kidflix/pdf-compat/route.ts","app/api/kidflix/pdf-runtime/[...file]/route.ts"])load(f);
});
test("published viewing source and bounded delivery; no download route",()=>{
 const src=read("app/api/kidflix/pdf-compat/route.ts");for(const pattern of [/primarySourceRows/,/backAssetId/,/publishedMediaIds/,/fetchPublishedDocumentBinary/,/takeBudget/,/current.releaseId===release/,/private, no-store/])assert.match(src,pattern);
 assert.doesNotMatch(src,/downloadAllowed\s*=|\.insert\(|\.update\(/);
 const viewer=read(detail+"ApkPdfCompatibility.tsx");for(const pattern of [/isEvalSupported:false/,/enableXfa:false/,/MAX_PIXELS=4_000_000/,/abort\.abort\(/,/render\?\.cancel\(/,/task\?\.destroy\(/,/node\.replaceChildren\(canvas\)/])assert.match(viewer,pattern);
});
test("locked runtime and unchanged APK security",()=>{
 const pkg=JSON.parse(read("package.json")),lock=JSON.parse(read("package-lock.json"));
 assert.equal(pkg.dependencies["pdfjs-dist"],"4.10.38");assert.equal(lock.packages["node_modules/pdfjs-dist"].version,"4.10.38");
 const native=fs.readFileSync(path.join(root,"mobile/kidflix-android/app/src/main/java/com/angelcare/kidflix/KidFlixLauncherActivity.java"),"utf8");
 for(const pattern of [/KidFlixAPK\/1\.0\.1/,/setAllowFileAccess\(false\)/,/setAllowUniversalAccessFromFileURLs\(false\)/,/MIXED_CONTENT_NEVER_ALLOW/,/setSupportMultipleWindows\(false\)/,/handler.cancel\(\)/])assert.match(native,pattern);
});
