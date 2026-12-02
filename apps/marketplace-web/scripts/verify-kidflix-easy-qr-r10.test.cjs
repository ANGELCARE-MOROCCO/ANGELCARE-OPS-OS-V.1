"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),ts=require("typescript"),QRCode=require("qrcode");
require.extensions[".ts"]=(mod,file)=>{
  const result=ts.transpileModule(fs.readFileSync(file,"utf8"),{fileName:file,reportDiagnostics:true,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}});
  assert.equal((result.diagnostics||[]).filter(d=>d.category===ts.DiagnosticCategory.Error).length,0,file);mod._compile(result.outputText,file);
};
const root=path.resolve(__dirname,"../angelcare-marketplace/kidflix/detail/easy-qr");
const {classroomGrid,experienceUrl,remainingSeconds,QR_SECONDS,logoRegion,logoDamageSafe,safeFilename,A4_MM,PT_PER_MM}=require(root+"/contract.ts");
const {qrText}=require(root+"/copy.ts");
assert.equal(QR_SECONDS,20);
for(const [count,cols,rows,w,h] of [[4,2,2,105,148.5],[8,2,4,105,74.25],[16,4,4,52.5,74.25]]){
  const g=classroomGrid(count);
  assert.deepEqual([g.columns,g.rows,g.width,g.height],[cols,rows,w,h]);
  assert.equal(g.cards.length,count);assert.equal(g.cards.reduce((a,c)=>a+c.width*c.height,0),210*297);
  for(const c of g.cards){assert.ok(c.x>=0&&c.y>=0&&c.x+c.width<=210&&c.y+c.height<=297);assert.ok(g.qr<=c.width-8&&g.qr<c.height)}
  assert.equal(g.cards.at(-1).x+w,210);assert.equal(g.cards.at(-1).y+h,297);
}
assert.throws(()=>classroomGrid(5));assert.equal(remainingSeconds(20000,0),20);assert.equal(remainingSeconds(20000,19999),1);assert.equal(remainingSeconds(20000,20000),0);assert.equal(remainingSeconds(20000,90000),0);
let cases=0;
for(const locale of ["en","fr","ar"]){
  for(const key of ["ab","animals-of-australia","a".repeat(120)]){
    const url=experienceUrl("https://my.angelcarehub.com/other?secret=1#x",key,locale);
    assert.equal(url,"https://my.angelcarehub.com/kidflix/"+locale+"/experience/"+key);
    const initial=QRCode.create(url,{errorCorrectionLevel:"H"});
    let safe=false;
    for(let version=initial.version;version<=17;version++){
      const m=QRCode.create(url,{version,errorCorrectionLevel:"H"}).modules;
      const reserved=(r,c)=>Boolean(m.isReserved(r,c)),region=logoRegion(m.size,reserved);
      // Test the same normalization as the renderer against the real matrix.
      for(let r=0;r<m.size;r++)for(let c=0;c<m.size;c++){
        assert.equal(typeof reserved(r,c),"boolean");
        assert.equal(reserved(r,c),!!m.isReserved(r,c));
      }
      if(!region||!logoDamageSafe(version,m.size,reserved,region))continue;
      assert.equal(region.start*2+region.side,m.size);
      assert.ok(region.side<=m.size*.15);
      assert.ok(classroomGrid(16).qr/(m.size+8)>=.4);
      safe=true;break;
    }
    assert.ok(safe,"No safe branded QR for "+url);cases++;
  }
  for(const word of ["badge","scan","share","cards","scanMe","generating","complete","failed","free"])assert.ok(qrText(word,locale));
  assert.match(safeFilename("animals",locale,16),/16-a4\.pdf$/);
}
assert.throws(()=>experienceUrl("javascript:alert(1)","ab","en"));
assert.throws(()=>experienceUrl("https://example.org","../secret","en"));
const ui=fs.readFileSync(root+"/EasyQR.tsx","utf8"),render=fs.readFileSync(root+"/render.ts","utf8");
assert.match(ui,/navigator\.share\(data\)/);assert.match(ui,/navigator\.canShare\(data\)/);
assert.match(ui,/classroomPDF\(prepared/);assert.match(ui,/onLoad=\{\(\)=>setScanLoaded\(true\)\}/);
assert.match(render,/errorCorrectionLevel:"H"/);assert.match(render,/quiet=4/);assert.match(render,/logoDamageSafe/);
assert.match(render,/const reserved=\(r:number,c:number\):boolean=>Boolean\(matrix\.isReserved\(r,c\)\)/);
assert.match(render,/logoRegion\(matrix\.size,reserved\)/);
assert.match(render,/logoDamageSafe\(version,matrix\.size,reserved,region\)/);
assert.doesNotMatch(render,/as typeof matrix/);
assert.match(render,/doc\.addPage\(\[A4_MM\.width\*PT_PER_MM,A4_MM\.height\*PT_PER_MM\]\)/);
assert.match(render,/progress\(100\)/);
console.log("KIDFLIX_EASY_QR_R10_GRID_TIMER_URL_AND_MATRIX="+cases+"; PASS");
