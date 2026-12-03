'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const origin=process.env.KIDFLIX_AUDIT_ORIGIN;
if(!origin)throw Error('Set KIDFLIX_AUDIT_ORIGIN to the exact published origin');
const base=new URL(origin);
if(!['https:','http:'].includes(base.protocol)||base.username||base.password||base.pathname!=='/'||base.search||base.hash)throw Error('Invalid audit origin');
const families=['documents','printables','stories','learning','video','audio','visual-cards','presentations','assessments','activities','tools','planners','forms','community','commerce','bundles'];
const locales=['en','fr','ar'];
const expected=new Set((process.env.KIDFLIX_EXPECT_NONEMPTY||'').split(',').filter(Boolean));
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CARD_CHROME?{executablePath:process.env.CARD_CHROME}:{}),args:['--no-sandbox']});
 const issues=[],inventory=[];
 try{
  const page=await browser.newPage({reducedMotion:'reduce'});page.setDefaultTimeout(15000);
  for(const locale of locales)for(const family of families){
   const key=locale+'/'+family;
   try{
    const api=await page.request.get(new URL(family==='documents'?'/api/kidflix/documents?locale='+locale:'/api/kidflix/storefront?locale='+locale+'&family='+family,base).href,{timeout:30000});
    assert(api.ok(),key+' API HTTP '+api.status());
    const json=await api.json(),c=family==='documents'?json:json.catalogue;
    assert(c&&c.configured===true&&Array.isArray(c.rows)&&Number.isSafeInteger(c.total),key+' unconfigured or malformed catalogue');
    const inventoryCount=family==='documents'?c.inventoryTotal:c.counts?.[family];
    inventory.push({key,total:c.total,inventory:inventoryCount??null});
    if(expected.has(key)||expected.has(family)||(family!=='documents'&&Number(inventoryCount)>0))assert(c.total>0,key+' published inventory unexpectedly empty');
    for(const width of [1440,390]){
     await page.setViewportSize({width,height:900});
     const response=await page.goto(new URL('/kidflix/'+locale+'/explore/'+family,base).href,{waitUntil:'domcontentloaded',timeout:45000});
     assert(response?.ok(),key+' route HTTP '+response?.status());
     const rails=page.locator('[data-kf-discovery-track]');await rails.first().waitFor();
     assert.equal(await rails.count(),3,key+' missing native discovery rail');
     for(const [kind,count] of [['categories',6],['focus',12],['needs',6]]){
      const track=page.locator('[data-kf-discovery-rail='+kind+'] [data-kf-discovery-track]');
      assert.equal(await track.locator(':scope > button').count(),count,key+' '+kind+' count');
      await track.evaluate(el=>{el.scrollLeft=0});
      assert(await track.evaluate(el=>{const a=el.firstElementChild.getBoundingClientRect(),r=el.getBoundingClientRect();return a.width>=100&&a.height>=90&&a.left>=r.left-1&&a.right<=r.right+1}),key+' '+kind+' start clipped');
      await track.evaluate(el=>{el.scrollLeft=el.scrollWidth});
      assert(await track.evaluate(el=>{const a=el.lastElementChild.getBoundingClientRect(),r=el.getBoundingClientRect();return a.left>=r.left-1&&a.right<=r.right+1}),key+' '+kind+' end unreachable');
      assert.equal(await track.locator('[data-imagery-slot]').count(),count,key+' imagery slot count');
     }
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),key+' document overflow');
     if(family!=='documents'&&c.rows.length>0)assert(await page.locator('[data-resource-grid]').count(),key+' API resources not rendered');
    }
    console.log('KIDFLIX_LIVE_ROUTE_PASS='+key+' TOTAL='+c.total);
   }catch(e){issues.push(key+': '+e.message);console.error('KIDFLIX_LIVE_ROUTE_FAIL='+key+' '+e.message)}
  }
 }finally{await browser.close()}
 console.log(JSON.stringify({inventory,issues},null,2));
 if(issues.length)process.exitCode=1;else console.log('KIDFLIX_LIVE_ACCEPTANCE=PASS; ROUTES=48; WIDTHS=2');
})().catch(e=>{console.error(e);process.exitCode=1});
