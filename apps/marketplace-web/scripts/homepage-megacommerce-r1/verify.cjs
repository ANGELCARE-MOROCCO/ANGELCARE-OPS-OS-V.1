const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript')
const root=path.resolve(__dirname,'../..')
require.extensions['.ts']=(module,file)=>module._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true,resolveJsonModule:true}}).outputText,file)
const {NATIVE_FAMILIES,BUSINESS_RANGES,rangeItems,homeInventory,unique,RAIL_LIMIT}=require('../../angelcare-marketplace/homepage-megacommerce/catalogue.ts')
const {BANNERS,COPY,campaignAccessLabel}=require('../../angelcare-marketplace/homepage-megacommerce/content.ts')
const {resolveSlot,pageSlots}=require('../../angelcare-marketplace/marketplace-imagery/registry.ts')
const {LEGACY_HOME_SLOTS}=require('../../angelcare-marketplace/homepage-megacommerce/imagery.ts')
const {projectLivingHomepageExperience}=require('../../angelcare-marketplace/homepage-flagship/public-home-payload.ts')
const {buildCardView}=require('../../angelcare-marketplace/approved-cards/model.ts')
const source=fs.readFileSync(path.join(root,'angelcare-marketplace/homepage-megacommerce/MegaCommerceHomepage.tsx'),'utf8')
const manifest=require('../../angelcare-marketplace/category-native/registry.manifest.json')
const item=(id,patch={})=>({id,slug:id,item_key:id,name:id,status:'published',kind:'service',short_description:null,territory_id:null,currency_label:'MAD',price_mode:'fixed',price_amount:20,featured:false,availability_status:'available',category_key:null,media_url:null,trust_labels:[],metadata:{},experience_schema_key:'home-childcare-one-time',experience_configuration:{},...patch})
const experience=(items)=>({locale:'fr',catalogItems:items,popularItems:[],bestPickItems:[],newArrivalItems:[],featuredItems:[],availableItems:[],familyItems:[],developmentItems:[],academyItems:[],organizationItems:[],collections:[],composition:[],selection:{saved:[],compare:[]},campaigns:[],categories:[],partnerPlans:[],academyCohorts:[],trustSignals:[],navigation:[],territory:null,generatedAt:''})
test('all 31 native families and all locales match the backend registry',()=>{assert.equal(NATIVE_FAMILIES.length,31);assert.deepEqual(NATIVE_FAMILIES.map(v=>v.key),manifest.schemas.map(v=>v.schema_key));NATIVE_FAMILIES.forEach(f=>{const schema=manifest.schemas.find(v=>v.schema_key===f.key);for(const locale of ['fr','en','ar'])assert.equal(f.label[locale],schema['name_'+locale]);assert.ok(source.includes("'"+f.key+"'")||NATIVE_FAMILIES.slice(0,6).includes(f),f.key)})})
test('15 B2B ranges dispatch by exact native SKU prefix, independent of translated names',()=>{assert.equal(BUSINESS_RANGES.length,15);for(const range of BUSINESS_RANGES){const offer=item(range.key,{experience_schema_key:'custom-managed-solution',experience_configuration:{sku:range.prefixes[0]+'-03'},name:'اسم traduit renamed'});assert.deepEqual(rangeItems([offer],range.key),[offer]);assert.equal(BUSINESS_RANGES.flatMap(r=>rangeItems([offer],r.key)).length,1);assert.ok(source.includes(`name="${range.key}"`));for(const locale of ['fr','en','ar'])assert.ok(range.label[locale])}})
test('a similar SKU or a similar title never creates a false range membership',()=>{const unknown=item('unknown',{experience_schema_key:'custom-managed-solution',name:'Mobilier pédagogique',experience_configuration:{sku:'MFK-020-01'}});assert.deepEqual(rangeItems([unknown],'furniture'),[]);assert.deepEqual(rangeItems([unknown],'missing'),[]);assert.deepEqual(rangeItems([item('wrong-schema',{experience_configuration:{sku:'MFK-02-01'}})],'furniture'),[])})
test('canonical inventory stays authoritative and empty inventory stays empty',()=>{const outside=item('outside'),data=experience([]);data.featuredItems=[outside];assert.deepEqual(homeInventory(data).items,[]);assert.deepEqual(homeInventory(data).picks,[]);const a=item('a'),draft=item('draft',{status:'draft'}),stock=item('unavailable',{availability_status:'unavailable'});const result=homeInventory({...experience([a,a,draft,stock]),bestPickItems:[outside,a]});assert.deepEqual(result.items,[a,stock]);assert.equal(result.picks.includes(outside),false);assert.equal(result.picks[0],a)})
test('baby support is not mislabelled as ordinary childcare',()=>{const baby=item('baby',{metadata:{family_service_capability:'home-care-postpartum'}}),care=item('care');const result=homeInventory(experience([baby,care]));assert.deepEqual(result.baby,[baby]);assert.deepEqual(result.care,[care]);const native=item('native-baby',{metadata:{provider_capability:'home-care-postpartum'}});assert.deepEqual(homeInventory(experience([native,care])).baby,[native]);assert.equal(homeInventory(projectLivingHomepageExperience(experience([native,care]))).baby.length,1)})
test('opening picks stay B2C while professional offers retain dedicated shelves',()=>{const a=item('care'),b=item('pro',{experience_schema_key:'custom-managed-solution',experience_configuration:{sku:'MFK-02-01'}}),c=item('course',{kind:'training',experience_schema_key:'academy-course'});const pool=homeInventory({...experience([a,b,c]),bestPickItems:[b,c,a]});assert.deepEqual(pool.picks,[a]);assert.deepEqual(rangeItems(pool.items,'furniture'),[b])})
test('rail bounds retain unique canonical objects and never manufacture extra offers',()=>{assert.equal(RAIL_LIMIT,20);const rows=Array.from({length:25},(_,i)=>item(String(i)));const selected=unique([...rows,...rows]).slice(0,RAIL_LIMIT);assert.equal(selected.length,20);selected.forEach((row,i)=>assert.equal(row,rows[i]));assert.deepEqual(unique([]),[])})
test('opt-in lightweight payload retains native B2B SKU range routing',()=>{for(const range of BUSINESS_RANGES){const offer=item(range.key,{experience_schema_key:'custom-managed-solution',experience_configuration:{sku:range.prefixes[0]+'-01'}}),lite=projectLivingHomepageExperience(experience([offer]));assert.equal(rangeItems(lite.catalogItems,range.key).length,1)}})
test('B2B historical numbers remain quote-only through the unmodified native card',()=>{for(const locale of ['fr','en','ar']){const view=buildCardView(item('pro',{experience_schema_key:'custom-managed-solution',price_mode:'quote_only',price_amount:3490}),locale);assert.equal(view.domain,'b2b');assert.ok(!view.price.includes('3490'));assert.ok(!view.price.includes('3 490'))}})
test('every new commercial image has an exact editable Studio descriptor and existing assets',()=>{for(const [key,banner] of Object.entries(BANNERS)){const id='home.'+(LEGACY_HOME_SLOTS[key]||'commerce.r1.'+key),slot=resolveSlot('home',id);assert.equal(slot?.source,banner.image,id);assert.equal(slot?.owner,'editable');assert.ok(fs.existsSync(path.join(root,'public',banner.image)),banner.image);for(const locale of ['fr','en','ar'])assert.ok(banner.title[locale]&&banner.lead[locale])}assert.equal(resolveSlot('families','home.commerce.r1.heroKits'),undefined);assert.equal(new Set(pageSlots('home').map(v=>v.id)).size,pageSlots('home').length)})
test('every interface phrase has FR, EN and AR text',()=>{Object.values(COPY).forEach(copy=>['fr','en','ar'].forEach(locale=>assert.ok(copy[locale]?.trim())));assert.ok(source.includes('OfferCard item={item}'));assert.ok(!source.includes('<header'));assert.ok(!source.includes('<footer'))})

test('compact campaign labels remain localized while unknown published campaigns keep their real title',()=>{
 assert.equal(campaignAccessLabel('flagship-family','Long published title','fr'),'Marketplace');
 assert.equal(campaignAccessLabel('flagship-academy','Long published title','en'),'Academy');
 assert.equal(campaignAccessLabel('flagship-academy','Long published title','ar'),'الأكاديمية');
 assert.equal(campaignAccessLabel('flagship-partner-os','Long published title','fr'),'Partner OS');
 assert.equal(campaignAccessLabel('new-campaign','Real new campaign','en'),'Real new campaign');
 assert.equal(campaignAccessLabel('__proto__','Real title','fr'),'Real title');
});

test('twelve original storefronts stay in one row with doubled thumbnails at every width',()=>{
 const css=fs.readFileSync(path.join(root,'angelcare-marketplace/homepage-megacommerce/megacommerce.module.css'),'utf8')
 assert.match(css,/grid-template-columns: repeat\(12, minmax\(126px, 1fr\)\)/)
 assert.match(css,/\.worlds \.worldLinks a > div \{ width: 38px; height: 38px; flex: 0 0 38px;/)
 assert.doesNotMatch(css,/grid-template-rows: repeat\(2, 29px\)/)
 assert.doesNotMatch(css,/\.worlds \.worldLinks a > div \{ display: none;/)
 const world=source.slice(source.indexOf('function WorldAccess'),source.indexOf('type HomeScope'))
 assert.match(world,/worlds\.map\(/)
 assert.equal((world.match(/data-storefront-gateway=/g)||[]).length,1)
 assert.match(world,/offset -= dt \* \.008/)
 assert.match(world,/node\.scrollWidth - node\.clientWidth/)
 assert.doesNotMatch(world,/mobile\.matches|<button|<Arrow/)
 assert.match(world,/prefers-reduced-motion/)
})
test('retired legacy homepage shortcuts cannot return through campaign publication',()=>{
 assert.match(source,/new Set\(\['flagship-family', 'flagship-academy', 'flagship-partner-os'\]\)/)
 assert.match(source,/experience\.campaigns\.filter\(campaign => !RETIRED_HOME_SHORTCUTS\.has\(campaign\.campaign_key\)\)/)
 assert.match(source,/\{campaigns\.length \? <section className=\{s\.campaigns\}/)
 assert.doesNotMatch(source,/experience\.campaigns\.map\(/)
 assert.match(source,/<PromoSlot anchor="after-worlds"\/>/)
})
