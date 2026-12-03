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

// Shared native country authority: no session identity, IP lookup, or telemetry write.
const {nativeCountryCode,countryForHeaders,COUNTRY_HEADER_NAMES}=require('../../angelcare-marketplace/visitor-country/lookup.ts');
test('AngelCare native country resolves all four existing ingress headers with existing priority',async()=>{
 for(const name of COUNTRY_HEADER_NAMES){const headers=new Headers({[name]:' fr '});assert.equal(nativeCountryCode(headers),'FR');assert.deepEqual(await countryForHeaders(headers),{code:'FR',source:'native-network'})}
 const headers=new Headers({'cf-ipcountry':'MA','x-vercel-ip-country':'FR','x-country-code':'ES','x-geo-country':'GB'});assert.equal(nativeCountryCode(headers),'MA');
});
test('country resolution never guesses from IP, locale or unknown geography',async()=>{
 for(const value of ['','XX','ZZ','T1','FR, MA','not-a-country']){const h=new Headers({'cf-ipcountry':value,'x-real-ip':'8.8.8.8','accept-language':'fr-MA'});assert.deepEqual(await countryForHeaders(h),{code:null,source:'unresolved'})}
 assert.equal(nativeCountryCode(new Headers({'cf-ipcountry':'XX','x-geo-country':'MA'})),'MA');
 assert.deepEqual(await countryForHeaders(new Headers()),{code:null,source:'unresolved'});
});
test('header and native X-Ray use one resolver with no local database or external dependency',()=>{
 const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'../..');
 const read=p=>fs.readFileSync(path.join(root,p),'utf8');
 const lookup=read('angelcare-marketplace/visitor-country/lookup.ts');
 const repo=read('angelcare-marketplace/store-xray/repository.ts');
 const route=read('app/api/angelcare-marketplace/public/country/route.ts');
 for(const forbidden of ['readFile','country-v4.bin','country-v6.bin','fetch(','createServiceClient','sessionStorage','localStorage'])assert(!lookup.includes(forbidden),forbidden);
 assert(repo.includes('nativeCountryCode(request.headers)'));
 assert.match(repo,/angelcare_marketplace_live_experience_interactions/);
 assert(route.includes('countryForHeaders(request.headers)'));
 assert.match(route,/private, no-store, max-age=0/);
});
