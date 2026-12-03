import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
const requireFromSEO=createRequire(new URL('../seo-power-ci/package.json',import.meta.url));
const puppeteer=requireFromSEO('puppeteer-core');
const origin=process.env.IMAGERY_R3_CANDIDATE_ORIGIN,chrome=process.env.CHROME_PATH;
assert.ok(origin?.startsWith('http://127.0.0.1:')&&chrome);
const dir=process.env.HEADER_R7_EVIDENCE_DIR||'/tmp/header-r7-evidence';await mkdir(dir,{recursive:true});
// Real candidate IP engine, not a browser mock. This tests the packaged DB, not the external proxy.
const geo=await fetch(origin+'/api/angelcare-marketplace/public/country',{headers:{'X-Real-IP':'8.8.8.8'}});
assert.equal(geo.status,200);const detected=await geo.json();assert.equal(detected.source,'local-database');assert.match(detected.code||'',/^[A-Z]{2}$/);
const flag=await fetch(origin+'/angelcare-marketplace/visitor-country/flags/'+detected.code.toLowerCase()+'.svg');assert.equal(flag.status,200);
const browser=await puppeteer.launch({executablePath:chrome,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 for(const locale of ['fr','en','ar'])for(const width of [1440,390,320]){
  const page=await browser.newPage();try{
   await page.setViewport({width,height:900,deviceScaleFactor:1});
   await page.setRequestInterception(true);
   page.on('request',request=>{const path=new URL(request.url()).pathname;
    // Deterministic client country/currency projection, independent of CI's missing production currency policy.
    if(path.endsWith('/public/country'))void request.respond({status:200,contentType:'application/json',body:JSON.stringify({code:'MA',source:'local-database'})});
    else if(path.endsWith('/public/currency')){const code=new URL(request.url()).searchParams.get('country');void request.respond({status:200,contentType:'application/json',body:JSON.stringify({currency:code==='MA'?'MAD':null})});}
    else void request.continue();
   });
   const res=await page.goto(origin+'/angelcare-marketplace/'+locale,{waitUntil:'domcontentloaded',timeout:45000});assert.equal(res?.status(),200);
   await page.waitForSelector('[data-marketplace-header-assembly="r7"]');
   await page.waitForFunction(()=>{const root=document.querySelector('[data-marketplace-header-assembly]');const flags=[...root.querySelectorAll('[data-visitor-country] img')];return flags.length===2&&flags.every(i=>i.complete&&i.naturalWidth>0)&&root.querySelector('[data-visitor-currency="MAD"]')});
   const audit=()=>page.evaluate(()=>{const a=document.querySelector('[data-marketplace-header-assembly]'),top=a.querySelector('[data-marketplace-header-top]'),main=a.querySelector('[data-marketplace-header-main]'),nav=a.querySelector('[data-marketplace-header-nav]'),slot=a.parentElement.querySelector('[data-live-slot="above_navigation"]'),r=e=>e.getBoundingClientRect();return {children:a.children.length,topGap:r(main).top-r(top).bottom,navGap:r(nav).top-r(main).bottom,slotGap:r(slot).top-r(a).bottom,slotOutside:!a.contains(slot),position:getComputedStyle(a).position,mainPosition:getComputedStyle(main).position,navPosition:getComputedStyle(nav).position,motif:getComputedStyle(main,'::before').backgroundImage.includes('data:image/svg+xml'),links:nav.querySelectorAll('[data-storefront]').length,overflow:document.documentElement.scrollWidth-innerWidth,headerHeight:r(a).height}});
   const first=await audit();assert.equal(first.children,3);assert.equal(first.slotOutside,true);assert.ok(Math.abs(first.topGap)<=2&&Math.abs(first.navGap)<=2,JSON.stringify(first));assert.equal(first.position,'sticky');assert.equal(first.mainPosition,'relative');assert.equal(first.navPosition,'relative');assert.equal(first.motif,true);assert.equal(first.links,12);assert.ok(first.overflow<=2,JSON.stringify(first));assert.ok(first.headerHeight<=175,JSON.stringify(first));
   await page.evaluate(()=>{const a=document.querySelector('[data-marketplace-header-assembly]'),slot=a.parentElement.querySelector('[data-live-slot="above_navigation"]'),promo=document.createElement('div');promo.dataset.r7TestPromo='';promo.style.height='48px';promo.textContent='Campaign placement rehearsal';slot.appendChild(promo)});
   const second=await audit();assert.ok(Math.abs(second.navGap)<=2&&Math.abs(second.slotGap)<=2,JSON.stringify(second));assert.ok(Math.abs(second.headerHeight-first.headerHeight)<=1);
   await page.screenshot({path:dir+'/'+locale+'-'+width+'.png'});console.log('MARKETPLACE_HEADER_R7_BROWSER_PASS='+locale+'-'+width+' '+JSON.stringify(second));
  }finally{await page.close()}
 }
}finally{await browser.close()}
