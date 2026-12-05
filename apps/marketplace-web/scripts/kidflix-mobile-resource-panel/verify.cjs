/* Real global and KidFlix CSS: regression for the ERP-wide mobile aside rule.
   Layout-only fixture; action handlers and resource data are not replaced. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const esbuild = require('esbuild');
const {chromium} = require('playwright');
const app = path.resolve(__dirname,'../..');
const out = fs.mkdtempSync(path.join(os.tmpdir(),'kidflix-mobile-panel-'));
const sidebarFile = path.join(app,'angelcare-marketplace/kidflix/detail/workspace/resource-sidebar.module.css');
const globalCSS = fs.readFileSync(path.join(app,'app/globals.css'),'utf8').replace(/^@import[^;]*;/gm,'');
const baseline = require('node:child_process').execFileSync('git',['show','e727aebe9fdbe6c1f139fba3af89fcf685320980:apps/marketplace-web/angelcare-marketplace/kidflix/detail/workspace/resource-sidebar.module.css'],{cwd:app,encoding:'utf8'});
async function run(){
 const m=await import('@sparticuz/chromium');
 const browser=await chromium.launch({headless:true,executablePath:await (m.default||m).executablePath(),args:['--no-sandbox','--disable-dev-shm-usage']});
 let checks=0;
 try {
  for(const before of [true,false]){
   const source=path.join(out,before?'before.module.css':'after.module.css');
   fs.writeFileSync(source,before?baseline:fs.readFileSync(sidebarFile,'utf8'));
   const entry=path.join(out,before?'before.cjs':'after.cjs');
   esbuild.buildSync({stdin:{contents:`import styles from ${JSON.stringify(source)};import workspace from ${JSON.stringify(path.join(app,"angelcare-marketplace/kidflix/detail/workspace/workspace.module.css"))};export default {styles,workspace};`,resolveDir:app,loader:'js'},bundle:true,format:'cjs',outfile:entry,logLevel:'silent'});
   const {styles:s,workspace:w}=require(entry).default, css=fs.readFileSync(entry.replace('.cjs','.css'),'utf8');
   for(const locale of ['fr','en','ar'])for(const width of [320,390,610,900,1100,1440]){
    const page=await browser.newPage({viewport:{width,height:900}});
    await page.setContent(`<html lang="${locale}" dir="${locale==='ar'?'rtl':'ltr'}"><body><aside id="admin">ERP navigation</aside><div class="${w.workspace}" data-kidflix-navigation="r6"><aside id="resource" class="${w.sideColumn} ${s.sidebar}" data-kidflix-resource-sidebar="r8"><section class="${s.acquisition}" data-kidflix-resource-console="r9"><button id="share">Share</button><button id="save">Save</button><button id="qr">QR</button><button id="class-mode">Class mode</button></section><section class="${s.metadata}"><dl><div><dt>Category</dt><dd>Visual cards</dd></div></dl></section></aside></div></body></html>`);
    await page.addStyleTag({content:globalCSS});await page.addStyleTag({content:css});
    const visible=await page.locator('#resource').isVisible();
    assert.equal(visible,before?width>1100:true,`${before?'before':'after'} ${locale} ${width}`);
    assert.equal(await page.locator('#admin').isVisible(),width>1100,'ERP navigation must retain its existing rule');
    if(!before){
     for(const id of ['share','save','qr','class-mode'])assert.ok(await page.locator('#'+id).isVisible(),id);
     assert.ok(await page.locator('dd').isVisible(),'classification metadata');
     await page.locator('#resource').evaluate(el=>el.hidden=true);
     assert.equal(await page.locator('#resource').isVisible(),false,'explicit hidden remains respected');
     await page.locator('#resource').evaluate(el=>el.hidden=false);
     await page.emulateMedia({media:'print'});
     assert.equal(await page.locator('#resource').isVisible(),false,'print remains hidden');
    }
    checks++;await page.close();
   }
  }
  console.log(`KIDFLIX_MOBILE_RESOURCE_PANEL=PASS; ${checks} before/after locale/viewport cases; admin, explicit-hidden and print contracts preserved`);
 }finally{await browser.close();fs.rmSync(out,{recursive:true,force:true})}
}
run().catch(e=>{console.error(e);process.exitCode=1});
