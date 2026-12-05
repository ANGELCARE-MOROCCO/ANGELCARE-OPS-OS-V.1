import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
const requireFromSEO=createRequire(new URL('../seo-power-ci/package.json',import.meta.url));
const puppeteer=requireFromSEO('puppeteer-core');
const origin=process.env.IMAGERY_R3_CANDIDATE_ORIGIN,chrome=process.env.CHROME_PATH;
assert.ok(origin?.startsWith('http://127.0.0.1:')&&chrome);
const dir=process.env.HEADER_R7_EVIDENCE_DIR||'/tmp/header-r7-evidence';await mkdir(dir,{recursive:true});
// Real candidate API resolves known public IPs through the packaged offline DB.
// The loopback-only fixture emulates verified ingress IP forwarding, not country output.
// Actual production ingress provenance still requires deployment acceptance.
const countryPath='/api/angelcare-marketplace/public/country';
for(const [headers,code,source] of [
  [{'x-real-ip':'105.158.0.1'},'MA','local-database'],
  [{'x-real-ip':'8.8.8.8'},'US','local-database'],
  [{'x-real-ip':'1.178.90.1'},'FR','local-database'],
  [{'x-real-ip':'2001:470:54a6::'},'MA','local-database'],
  [{'x-real-ip':'2001:420:8f::'},'FR','local-database'],
  [{'x-forwarded-for':'41.140.0.1, 172.18.0.1'},'MA','local-database'],
  [{'x-real-ip':'105.158.0.1','cf-ipcountry':'FR','x-vercel-ip-country':'US'},'MA','local-database'],
  [{'x-real-ip':'127.0.0.1','x-forwarded-for':'127.0.0.1','cf-ipcountry':'MA'},null,'unresolved']
]){
  const geo=await fetch(origin+countryPath,{headers});
  assert.equal(geo.status,200);
  assert.match(geo.headers.get('cache-control')||'',/no-store/);
  assert.deepEqual(await geo.json(),{code,source},'Offline country contract: '+JSON.stringify(headers));
  if(code){const flag=await fetch(origin+'/angelcare-marketplace/visitor-country/flags/'+code.toLowerCase()+'.svg');assert.equal(flag.status,200);}
}
console.log('ANGELCARE_OFFLINE_COUNTRY_CANDIDATE=PASS');
const browser=await puppeteer.launch({executablePath:chrome,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 for(const locale of ['fr','en','ar'])for(const width of [1440,390,320]){
  const page=await browser.newPage();try{
   await page.setViewport({width,height:900,deviceScaleFactor:1});
   await page.setRequestInterception(true);
   page.on('request',request=>{const path=new URL(request.url()).pathname;
    // Exercise the actual offline country API with a known Moroccan ingress IP.
    // Currency remains a deterministic fixture because CI lacks production currency policy.
    if(path===countryPath)void request.continue({headers:{...request.headers(),'x-real-ip':'105.158.0.1'}});
    else if(path==='/api/angelcare-marketplace/public/currency'){
      // The current endpoint resolves country from trusted ingress, not a client query.
      // This deterministic test response represents an approved Morocco policy.
      void request.respond({status:200,contentType:'application/json',headers:{'cache-control':'private, no-store'},body:JSON.stringify({currency:'MAD',pricingCurrency:'MAD',effectiveRate:'1',mode:'live',stale:false})});
    }
    else void request.continue();
   });
   const res=await page.goto(origin+'/angelcare-marketplace/'+locale,{waitUntil:'domcontentloaded',timeout:45000});assert.equal(res?.status(),200);
   await page.waitForSelector('[data-marketplace-header-assembly="r7"]');
   await page.waitForFunction(()=>{const root=document.querySelector('[data-marketplace-header-assembly]');const flags=[...root.querySelectorAll('[data-visitor-country] img')];return flags.length===2&&flags.every(i=>i.complete&&i.naturalWidth>0&&i.closest('[data-visitor-country]')?.getAttribute('data-visitor-country')==='MA')&&root.querySelector('[data-visitor-currency="MAD"]')});
   const audit=()=>page.evaluate(()=>{const a=document.querySelector('[data-marketplace-header-assembly]'),top=a.querySelector('[data-marketplace-header-top]'),main=a.querySelector('[data-marketplace-header-main]'),nav=a.querySelector('[data-marketplace-header-nav]'),slot=a.parentElement.querySelector('[data-live-slot="above_navigation"]'),r=e=>e.getBoundingClientRect();return {children:a.children.length,topGap:r(main).top-r(top).bottom,navGap:r(nav).top-r(main).bottom,slotGap:r(slot).top-r(a).bottom,slotOutside:!a.contains(slot),position:getComputedStyle(a).position,mainPosition:getComputedStyle(main).position,navPosition:getComputedStyle(nav).position,motif:getComputedStyle(main,'::before').backgroundImage.includes('data:image/svg+xml'),links:nav.querySelectorAll('[data-storefront]').length,overflow:document.documentElement.scrollWidth-innerWidth,headerHeight:r(a).height}});
   const first=await audit();assert.equal(first.children,3);assert.equal(first.slotOutside,true);assert.ok(Math.abs(first.topGap)<=2&&Math.abs(first.navGap)<=2,JSON.stringify(first));assert.equal(first.position,'sticky');assert.equal(first.mainPosition,'relative');assert.equal(first.navPosition,'relative');assert.equal(first.motif,true);assert.equal(first.links,12);assert.ok(first.overflow<=2,JSON.stringify(first));assert.ok(first.headerHeight<=175,JSON.stringify(first));
   await page.evaluate(()=>{const a=document.querySelector('[data-marketplace-header-assembly]'),slot=a.parentElement.querySelector('[data-live-slot="above_navigation"]'),promo=document.createElement('div');promo.dataset.r7TestPromo='';promo.style.height='48px';promo.textContent='Campaign placement rehearsal';slot.appendChild(promo)});
   const second=await audit();assert.ok(Math.abs(second.navGap)<=2&&Math.abs(second.slotGap)<=2,JSON.stringify(second));assert.ok(Math.abs(second.headerHeight-first.headerHeight)<=1);
   await page.screenshot({path:dir+'/'+locale+'-'+width+'.png'});console.log('MARKETPLACE_HEADER_R7_BROWSER_PASS='+locale+'-'+width+' '+JSON.stringify(second));
  }finally{await page.close()}
 }
}finally{await browser.close()}
