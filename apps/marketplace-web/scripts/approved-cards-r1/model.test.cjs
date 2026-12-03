require('./load-ts.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict');
const {buildCardView,projectCardAttributes}=require('../../angelcare-marketplace/approved-cards/model.ts');
const fixtures=require('./fixtures.cjs');
test('four native domains preserve reference order and actual values',()=>{for(const [i,domain]of ['product','service','academy','b2b'].entries()){const v=buildCardView(fixtures[i],'fr');assert.equal(v.domain,domain);assert.equal(v.highlights.length,3);assert.equal(v.facts.length,6);assert(!v.price.includes('NaN'))}assert.equal(buildCardView(fixtures[1],'fr').facts[0].key,'recurrence_types')});
test('projection rejects private fields including schema-declared internals',()=>{const p=projectCardAttributes({age_min:0,stock_quantity:0,meal_support_enabled:false,urgent_provider_pool:['private'],provider_id:'private',cost_basis:5,contact:{email:'private'},territory_codes:[{label:'Rabat',provider_id:'secret'}]});assert.deepEqual(p,{age_min:0,stock_quantity:0,meal_support_enabled:false,territory_codes:[{label:'Rabat'}]})});
test('false flags, missing prices and digital stock never manufacture claims',()=>{const row={...fixtures[0],price_amount:null,metadata:{experience_schema_key:'digital-learning-resource',card_attributes:{stock_quantity:0,included_guide:false}}};const v=buildCardView(row,'fr');assert.equal(v.price,'Prix à confirmer');assert.equal(v.stock,false);assert(!v.strips.some(x=>x.values.some(a=>a.key==='included_guide')));assert.equal(v.blocked,false)});
test('cohort capacity is never labeled as remaining seats',()=>{const v=buildCardView(fixtures[2],'fr');assert(v.facts.some(a=>a.label==='Capacité totale'&&a.value==='12 participants'));assert(!JSON.stringify(v).includes('places restantes'))});
test('invalid ranges and non-finite values do not produce invented ranges',()=>{const v=buildCardView({...fixtures[0],metadata:{experience_schema_key:'flashcards-learning-product',card_attributes:{age_min:8,age_max:2,weight_grams:Infinity}}},'fr');assert(!v.highlights.some(a=>a.value.includes('8–2')));assert(!JSON.stringify(v).includes('Infinity'))});
test('French English Arabic use actual schema translations',()=>{for(const locale of ['fr','en','ar'])for(const row of fixtures){const v=buildCardView(row,locale);assert(v.kind);assert(v.cta);assert(v.facts.every(f=>f.label&&f.value))}});
test('published attribute reads are batched and private values stay server-side',async()=>{const Module=require('node:module'),original=Module._load;Module._load=function(request,...args){return request==='server-only'?{}:original.call(this,request,...args)};let attach;try{attach=require('../../angelcare-marketplace/approved-cards/server.ts').attachCardAttributes}finally{Module._load=original}const calls=[];const db={from(table){const q={select(fields){calls.push({table,fields});return q},eq(key,value){calls.at(-1).filter=[key,value];return q},in(key,ids){calls.at(-1).ids=ids;return Promise.resolve({data:ids.map(id=>({id,attributes:{age_min:3,provider_id:'secret',urgent_provider_pool:['secret']}})),error:null})}};return q}};const items=Array.from({length:205},(_,i)=>({...fixtures[0],id:'id-'+i,metadata:{}}));await attach(db,items);assert.equal(calls.length,3);assert(calls.every(c=>c.fields==='id,attributes'&&c.ids.length<=100&&c.filter[0]==='status'&&c.filter[1]==='published'));assert(items.every(i=>JSON.stringify(i.metadata.card_attributes)==='{"age_min":3}'));await attach(db,items);assert.equal(calls.length,3,'Hydrated cards must not trigger a second read')});

test('unknown and prototype-like schemas safely use native kind fallback',()=>{for(const key of ['__proto__','toString','unknown']){const v=buildCardView({...fixtures[0],metadata:{experience_schema_key:key,card_attributes:{age_min:3,age_max:6}}},'fr');assert.equal(v.domain,'product');assert(v.kind)}});

// Shared offline country authority: real packaged DB-IP, no provider or telemetry dependency.
const {countryForHeaders,parseIp,lookupRange}=require('../../angelcare-marketplace/visitor-country/lookup.ts');
test('offline country resolves actual packaged IPv4 and IPv6 ranges',async()=>{
 for(const [ip,code] of [['105.158.0.1','MA'],['196.200.160.1','MA'],['41.140.0.1','MA'],['8.8.8.8','US'],['1.178.90.1','FR'],['1.178.10.1','DE'],['2001:470:54a6::','MA'],['2001:420:8f::','FR'],['2001:418:144d::','DE']]){
   assert.deepEqual(await countryForHeaders(new Headers({'x-real-ip':ip})),{code,source:'local-database'},ip);
 }
 assert.deepEqual(await countryForHeaders(new Headers({'x-forwarded-for':'105.158.0.1, 172.18.0.1'})),{code:'MA',source:'local-database'});
 assert.deepEqual(await countryForHeaders(new Headers({'x-real-ip':'::ffff:105.158.0.1'})),{code:'MA',source:'local-database'});
});
test('country headers cannot override IP-derived country; unknown stays unknown',async()=>{
 assert.deepEqual(await countryForHeaders(new Headers({'x-real-ip':'105.158.0.1','cf-ipcountry':'FR','x-vercel-ip-country':'US','x-country-code':'DE','x-geo-country':'ES'})),{code:'MA',source:'local-database'});
 for(const ip of ['','invalid','127.0.0.1','10.0.0.1','172.18.0.1','192.168.1.1','::1','fc00::1','2001:db8::1']){
  assert.deepEqual(await countryForHeaders(new Headers({'x-real-ip':ip,'cf-ipcountry':'MA','accept-language':'fr-MA'})),{code:null,source:'unresolved'},ip);
 }
 assert.deepEqual(await countryForHeaders(new Headers()),{code:null,source:'unresolved'});
});
test('offline range lookup checks boundaries and rejects malformed tables',()=>{
 const row=Buffer.concat([Buffer.from([105,158,0,0]),Buffer.from([105,158,0,255]),Buffer.from('MA')]);
 assert.equal(lookupRange(parseIp('105.158.0.0'),row),'MA');
 assert.equal(lookupRange(parseIp('105.158.0.255'),row),'MA');
 assert.equal(lookupRange(parseIp('105.158.1.0'),row),null);
 assert.equal(lookupRange(parseIp('105.158.0.1'),row.subarray(0,9)),null);
});
test('header and X-Ray use the same offline country resolver, preserving ingestion',()=>{
 const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'../..');
 const read=p=>fs.readFileSync(path.join(root,p),'utf8');
 const lookup=read('angelcare-marketplace/visitor-country/lookup.ts');
 const repo=read('angelcare-marketplace/store-xray/repository.ts');
 const route=read('app/api/angelcare-marketplace/public/country/route.ts');
 for(const required of ['readFile','country-v4.bin','country-v6.bin','lookupRange','requestIp'])assert(lookup.includes(required),required);
 for(const forbidden of ['fetch(','createServiceClient','sessionStorage','localStorage'])assert(!lookup.includes(forbidden),forbidden);
 assert(repo.includes('await countryForHeaders(request.headers)'));
 assert(repo.includes('await requestNetwork(request)'));
 assert.match(repo,/angelcare_marketplace_live_experience_interactions/);
 assert(route.includes('countryForHeaders(request.headers)'));
 assert.match(route,/private, no-store, max-age=0/);
 assert.match(route,/X-Forwarded-For, X-Real-IP/);
});
