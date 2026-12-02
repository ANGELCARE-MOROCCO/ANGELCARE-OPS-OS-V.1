import assert from "node:assert/strict";
import { chromium } from "playwright";
import { PDFDocument } from "pdf-lib";
import { readFile } from "node:fs/promises";
// Run only against a real published experience. No writes, accounts or payments.
const origin=process.env.KIDFLIX_QR_TEST_ORIGIN,key=process.env.KIDFLIX_QR_TEST_KEY;
if(!origin||!key)throw Error("Set KIDFLIX_QR_TEST_ORIGIN and KIDFLIX_QR_TEST_KEY to a published experience available in EN/FR/AR.");
const browser=await chromium.launch({headless:true});
let pdfs=0,scans=0,shares=0;
try{
  for(const locale of ["en","fr","ar"]){
    const context=await browser.newContext({acceptDownloads:true,viewport:{width:1280,height:900}});
    await context.addInitScript(()=>{
      Object.defineProperty(navigator,"canShare",{configurable:true,value:data=>data.files?.[0]?.type==="image/png"});
      Object.defineProperty(navigator,"share",{configurable:true,value:async data=>{
        window.__kidflixQRShare={title:data.title,text:data.text,name:data.files?.[0]?.name,type:data.files?.[0]?.type,size:data.files?.[0]?.size};
      }});
    });
    const page=await context.newPage(),url=new URL("/kidflix/"+locale+"/experience/"+encodeURIComponent(key),origin).href;
    await page.goto(url,{waitUntil:"domcontentloaded"});
    const root=page.locator('[data-kidflix-easy-qr="r10"]'),trigger=root.locator('button[aria-expanded]');
    await trigger.waitFor({timeout:30000});
    await trigger.click();await root.locator('[data-qr-action="scan"]').click();
    const scan=page.locator('[data-qr-dialog="scan"]');
    await scan.locator("img").waitFor({timeout:30000});
    const decoded=await scan.locator("img").evaluate(async img=>{
      await img.decode();
      if(!globalThis.BarcodeDetector)return null;
      const formats=await BarcodeDetector.getSupportedFormats();
      if(!formats.includes("qr_code"))return null;
      return (await new BarcodeDetector({formats:["qr_code"]}).detect(img)).map(x=>x.rawValue);
    });
    if(decoded!==null)assert.ok(decoded.includes(url),"Native scan failed");
    assert.match(await scan.locator("img").getAttribute("src"),/^data:image\/png;base64,/);
    await scan.waitFor({state:"detached",timeout:23000});scans++;
    await trigger.click();await root.locator('[data-qr-action="share"]').click();
    await page.waitForFunction(()=>window.__kidflixQRShare?.size>0);
    const share=await page.evaluate(()=>window.__kidflixQRShare);
    assert.equal(share.type,"image/png");assert.ok(share.text.includes(url));shares++;
    for(const count of [4,8,16]){
      await trigger.click();
      const downloadPromise=page.waitForEvent("download",{timeout:30000});
      await root.locator('[data-qr-count="'+count+'"]').click();
      const download=await downloadPromise;
      const file=await download.path();assert.ok(file);
      const doc=await PDFDocument.load(await readFile(file));
      assert.equal(doc.getPageCount(),1);
      const {width,height}=doc.getPage(0).getSize();
      assert.ok(Math.abs(width-210*72/25.4)<.01&&Math.abs(height-297*72/25.4)<.01);
      assert.ok(download.suggestedFilename().endsWith("-qr-"+count+"-a4.pdf"));
      await page.locator('[data-qr-dialog="pdf"] progress[value="100"]').waitFor();
      await page.keyboard.press("Escape");pdfs++;
    }
    await context.close();
  }
}finally{await browser.close()}
console.log(JSON.stringify({KIDFLIX_QR_BROWSER:"PASS",scans,shares,pdfs}));
