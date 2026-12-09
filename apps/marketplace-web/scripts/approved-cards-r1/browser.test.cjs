const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),out=process.env.CARD_QA_DIR||'/tmp/angelcare-card-qa';
// Fail closed on an unresolved Chromium/CDP operation, even if Playwright cannot interrupt it.
let checkpoint='startup';
const mark=(label)=>{checkpoint=label;console.log('CARD_QA_CHECKPOINT='+label)};
const deadline=setTimeout(()=>{console.error('CARD_QA_DEADLINE_EXCEEDED='+checkpoint);process.exit(124)},18*60*1000);
function bounded(promise,label,ms=45000){let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('CARD_QA_TIMEOUT '+label+' @ '+checkpoint)),ms)})]).finally(()=>clearTimeout(timer))}
async function decodeImages(locator,{allowFailure=false}={}){
 return bounded(locator.evaluateAll(async (images,allowFailure)=>{
  // Lazy images outside the initial viewport can otherwise leave decode() pending forever.
  for(const img of images)img.loading='eager';
  const results=await Promise.all(images.map(async img=>{
   let timer;try{await Promise.race([img.decode(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('image decode timeout: '+img.getAttribute('src'))),15000)})]);return {src:img.getAttribute('src'),loaded:img.naturalWidth>0}}
   catch(e){if(!allowFailure)throw e;return {src:img.getAttribute('src'),loaded:false}}finally{clearTimeout(timer)}
  }));return results
 },allowFailure),'image decode',35000)
}
(async()=>{const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname;const f=path.join(out,name==='/'?'index.html':name.slice(1));if(!f.startsWith(out+path.sep)){res.writeHead(403).end();return}if(!fs.existsSync(f)){res.writeHead(404).end();return}res.setHeader('content-type',f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':f.endsWith('.jpg')?'image/jpeg':f.endsWith('.png')?'image/png':f.endsWith('.webp')?'image/webp':'text/html');res.end(fs.readFileSync(f))});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CARD_CHROME||await require('@sparticuz/chromium').default.executablePath(),headless:true,args:['--no-sandbox']});
 try{const page=await browser.newPage();page.setDefaultTimeout(20000);page.setDefaultNavigationTimeout(30000);const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 for(const locale of ['fr','en','ar'])for(const width of [1440,768,390,320]){mark('card geometry '+locale+' '+width);await page.setViewportSize({width,height:1100});await page.goto(origin+'/?locale='+locale);await page.locator('[data-approved-card]').first().waitFor();const geometry=await page.locator('[data-approved-card]').evaluateAll(nodes=>nodes.map(n=>{const image=n.querySelector('img')||n.querySelector('a[aria-label]');const b=image.getBoundingClientRect(),a=n.getBoundingClientRect();return{width:b.width,height:b.height,cardHeight:a.height,cardWidth:a.width,dir:n.dir}}));assert.equal(geometry.length,4);assert(await page.locator('[data-approved-card]').evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n,'::before').height==='3px'&&getComputedStyle(n,'::before').backgroundImage.includes('linear-gradient'))),'Four-color rim missing');for(const g of geometry){assert(Math.abs(g.width-g.height)<=1.1,JSON.stringify(g));assert(g.cardHeight>g.cardWidth);assert.equal(g.dir,locale==='ar'?'rtl':'ltr')}assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Overflow '+locale+' '+width)}
 for(const rail of ['home','storefront'])for(const width of [1440,390]){await page.setViewportSize({width,height:1100});await page.goto(origin+'/?rail='+rail);await page.locator('[data-approved-card]').first().waitFor();const sizes=await page.locator('[data-approved-frame]').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().width));assert(sizes.every(w=>w>=249&&w<=301),'Native rail sizing drift '+rail+' '+sizes);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Rail page overflow')}
 // Require real rendered stacking rather than accepting a natural fallback.
 async function assertStack(label){
  await page.waitForFunction(()=>document.querySelector('[data-commercial-dispatch=stacked]'),{},{timeout:10000});
  const geom=await page.locator('[data-approved-frame]').evaluateAll(nodes=>nodes.map(n=>{const a=n.querySelector('[data-approved-card]'),r=n.getBoundingClientRect(),m=n.querySelector('[data-card-media]').getBoundingClientRect();return{id:a.dataset.cardId,compact:n.dataset.commercialCompact==='true',density:n.dataset.cardDensity,x:r.x,y:r.y,w:r.width,h:r.height,b:r.bottom,mediaW:m.width,mediaH:m.height,clipped:a.scrollHeight>a.clientHeight+3||a.scrollWidth>a.clientWidth+3,critical:[...a.querySelectorAll('[data-card-critical],[data-card-commercial],footer')].every(e=>e.getBoundingClientRect().bottom<=r.bottom+2)}}));
  assert.equal(geom.length,6,label);assert.deepEqual(geom.map(g=>g.id),['service','compact-a','compact-b','product','compact-c','compact-d'],label+' rank');
  const compact=geom.filter(g=>g.compact);assert(compact.length>=2,label+' missing actual pair');
  for(const g of geom){assert(!g.clipped&&g.critical,label+' clipping '+g.id);if(!g.compact)assert(Math.abs(g.mediaW-g.mediaH)<=1.5,label+' square image lost '+g.id);for(const b of geom)if(g!==b)assert(g.x+g.w<=b.x+1||b.x+b.w<=g.x+1||g.b<=b.y+1||b.b<=g.y+1,label+' overlapping offers '+g.id+' '+b.id)}
  let paired=0;for(const a of compact)for(const b of compact)if(a!==b&&Math.abs(a.x-b.x)<=1&&Math.abs(a.b+8-b.y)<=2){paired++;assert(geom.some(g=>g.density==='tall'&&Math.abs(g.y-a.y)<=2&&Math.abs(g.b-b.b)<=25),label+' no balanced tall anchor')}
  assert(paired>0,label+' no vertical stack geometry');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),label+' document overflow');
 }
 for(const locale of ['fr','en','ar']){
  await page.setViewportSize({width:1280,height:1100});await page.goto(origin+'/?mixed=1&locale='+locale);await assertStack(locale);
  await page.screenshot({path:path.join(out,'r3-'+locale+'-desktop.png'),fullPage:true,timeout:30000,animations:'disabled'});
  await page.locator('[data-filter]').click();await page.waitForFunction(()=>document.querySelectorAll('[data-approved-frame]').length===2&&!document.querySelector('[data-commercial-compact=true]'));
  await page.locator('[data-filter]').click();await assertStack(locale+' restored');
  await page.locator('[data-sort]').click();await page.waitForFunction(()=>document.querySelector('[data-card-id]')?.dataset.cardId==='compact-d');
  await page.locator('[data-sort]').click();await assertStack(locale+' resorted');
  await page.setViewportSize({width:390,height:1100});await page.waitForFunction(()=>!document.querySelector('[data-commercial-compact=true]'));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Mobile dispatcher overflow');
  await page.setViewportSize({width:1280,height:1100});await assertStack(locale+' resized');
 }
 for(const host of ['home','storefront','homeGallery','storefrontGrid','flagship','flagshipGrid','catalog','family','services','specialist','category','studio','canonical','canonicalRail','hospitality','business','related']){
  await page.setViewportSize({width:1280,height:1100});await page.goto(origin+'/?mixed=1&host='+host);await assertStack(host);
 }
 await page.goto(origin+'/?native=1');await page.locator('[data-commercial-frame=native]').first().waitFor();assert.equal(await page.locator('[data-commercial-frame=native]').count(),6);assert(await page.locator('[data-commercial-frame=native]').evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n,'::before').height==='3px')));await page.getByRole('button',{name:'Sélectionner',exact:true}).first().click();await page.getByRole('button',{name:'Choisir',exact:true}).first().click();assert.deepEqual(await page.evaluate(()=>window.__cardCalls),['native:1','plan:1']);
 console.log('COMMERCIAL_DISPATCH_R3=PASS; HOSTS=17; LOCALES=3; REAL_STACKS=YES; FILTER_SORT_RESIZE=PASS; NATIVE_PLAN_ACTIONS=PASS; PURE_INVARIANTS='+await page.evaluate(()=>window.__plannerChecks));
 await page.setViewportSize({width:1024,height:1100});for(const id of ['product','service','academy','b2b']){mark('card screenshot '+id);await page.goto(origin+'/?card='+id);await page.locator('[data-approved-card]').waitFor();await decodeImages(page.locator('img'),{allowFailure:true});assert.equal(await page.locator('[data-approved-card] header').count(),0);assert.equal(await page.locator('[data-approved-card] h3+p').count(),0);assert(await page.locator('[data-elastic-feed]').count()>0);await page.screenshot({path:path.join(out,id+'-desktop.png'),fullPage:true,timeout:30000,animations:'disabled'})}
 mark('card motion and accessibility');await page.setViewportSize({width:320,height:1100});await page.goto(origin+'/?card=academy');await page.waitForFunction(()=>document.querySelector('[data-elastic-feed][data-overflow=true]'));const motion=page.locator('[data-approved-card]');const before=await motion.boundingBox();await page.getByRole('button',{name:'Mettre le défilement en pause'}).click();assert.equal(await motion.getAttribute('data-motion-paused'),'true');const after=await motion.boundingBox();assert(Math.abs(before.height-after.height)<=1,'Motion pause altered card height');await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.locator('[data-elastic-feed][data-overflow=true]').first().evaluate(e=>getComputedStyle(e.firstElementChild).animationName),'none');await page.emulateMedia({reducedMotion:'no-preference'});await page.setViewportSize({width:1024,height:1100});await page.goto(origin+'/?card=product');const save=page.getByRole('button',{name:/Enregistrer/});await save.click();assert.equal(await page.getByRole('button',{name:/Retirer des favoris/}).getAttribute('aria-pressed'),'true');await page.getByRole('button',{name:'Comparer',exact:true}).click();assert.equal(await page.getByRole('button',{name:'Comparer',exact:true}).getAttribute('aria-pressed'),'true');await page.getByRole('button',{name:'Aperçu',exact:true}).click();await page.getByRole('dialog').waitFor({state:'visible'});await page.keyboard.press('Escape');assert.equal(await page.getByRole('dialog').isVisible(),false);assert(await page.getByRole('button',{name:'Aperçu',exact:true}).evaluate(e=>e===document.activeElement));assert.deepEqual(await page.evaluate(()=>window.__cardCalls),['save:product','compare:product']);

 mark('native engagement API');const requests=[];await page.route('**/api/angelcare-marketplace/homepage/engagement',async route=>{const request=route.request();requests.push({method:request.method(),body:request.postDataJSON()});await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({data:[]})})});
 await page.goto(origin+'/?unmanaged=1');await page.locator('[data-approved-card]').first().waitFor();await page.waitForFunction(()=>document.querySelectorAll('[data-approved-card]').length===4);await page.locator('[data-approved-card]').first().getByRole('button',{name:/Enregistrer/}).click();await page.locator('[data-approved-card]').first().getByRole('button',{name:/Retirer des favoris/}).waitFor();assert.equal(requests.filter(r=>r.method==='GET').length,1,'Engagement load must be shared across cards');const post=requests.find(r=>r.method==='POST');assert.equal(post.body.catalog_item_id,'product');assert.equal(post.body.selection_type,'saved');assert.equal(post.body.active,true);
 await page.unroute('**/api/angelcare-marketplace/homepage/engagement');await page.route('**/api/angelcare-marketplace/homepage/engagement',route=>route.fulfill({status:503,body:'unavailable'}));const second=page.locator('[data-approved-card]').nth(1);await second.getByRole('button',{name:/Enregistrer/}).click();await second.getByRole('status').waitFor();assert.equal(await second.getByRole('button',{name:/Enregistrer/}).getAttribute('aria-pressed'),'false','Failed API request must not mark offer saved');
 const emails=['supports','ops','rh','commercial','academy','montessori','flashcartes','it.support','homeservice','events','excursions','b2b'].map(s=>s+'@angelcarehub.ma');
 const social={youtube:'https://youtube.com/@angelcareofficial6086?si=KiQk0-GcS2eeGZCv',facebook:'https://www.facebook.com/share/1CTt13CZ44/?mibextid=wwXIfr',instagram:'https://www.instagram.com/angelcarel.morocco?hvrq=dXd0YzlhdHlveGwy',linkedin:'https://www.linkedin.com/company/angelcarehub'};
 for(const locale of ['fr','en','ar'])for(const width of [1440,1024,768,390,320]){
  mark('corporate footer '+locale+' '+width);await page.setViewportSize({width,height:1000});await page.goto(origin+'/?footer=1&locale='+locale);const footer=page.locator('[data-corporate-footer]');await footer.waitFor();
  assert.equal(await footer.getAttribute('dir'),locale==='ar'?'rtl':'ltr');assert.equal(await footer.getAttribute('data-footer-authority'),'code');
  assert.equal(await footer.locator('[data-footer-world]').count(),12);assert.deepEqual(await footer.locator('[data-footer-contacts] a').evaluateAll(a=>a.map(e=>e.getAttribute('href').slice(7))),emails);
  assert.equal(await footer.locator('[data-footer-contacts] h2,[data-footer-directories] h2').count(),0);assert.equal(await footer.locator('[data-copyright-year]').innerText(),String(new Date().getUTCFullYear()));
  assert.equal(await footer.locator('[data-ecosystem=kidflix]').getAttribute('href'),'/kidflix/'+locale);assert.equal(await footer.locator('[data-ecosystem=jobkix]').getAttribute('href'),'/jobkix/'+locale);assert.equal(await footer.locator('[data-ecosystem=sanila]').getAttribute('href'),'/angelcare-marketplace/fr/sanila');assert.deepEqual(await footer.locator('[data-ecosystem]').evaluateAll(nodes=>nodes.map(n=>n.dataset.ecosystem)),['kidflix','jobkix','sanila']);
  const ecosystemStyle=await footer.locator('[data-ecosystem=kidflix]').evaluate(a=>{const s=getComputedStyle(a.parentElement);return {border:[s.borderTopWidth,s.borderRightWidth,s.borderBottomWidth,s.borderLeftWidth],radius:s.borderRadius,background:s.backgroundColor}});assert.deepEqual(ecosystemStyle,{border:['0px','0px','0px','0px'],radius:'0px',background:'rgba(0, 0, 0, 0)'},'Ecosystem outer container must be native and unboxed '+locale+' '+width);
  const ecosystemRows=await footer.locator('[data-ecosystem]').evaluateAll(nodes=>nodes.map(n=>{const row=getComputedStyle(n),arrow=getComputedStyle(n.lastElementChild);return {rowBorder:row.borderTopWidth,arrowBackground:arrow.backgroundColor,arrowColor:arrow.color}}));for(const row of ecosystemRows)assert.deepEqual(row,{rowBorder:'1px',arrowBackground:'rgb(16, 35, 68)',arrowColor:'rgb(255, 255, 255)'},'Ecosystem row and navy arrow appearance '+locale+' '+width);
  const tiles=await footer.locator('[data-ecosystem]').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height,overflow:n.scrollWidth>n.clientWidth+2}}));for(const tile of tiles){assert(!tile.overflow,'Ecosystem tile overflow '+locale+' '+width);assert(tile.h>=44,'Ecosystem touch target too small')}
  for(let i=1;i<tiles.length;i++){const a=tiles[i-1],b=tiles[i];const sameRow=Math.abs(a.y-b.y)<=1;const gap=sameRow?Math.max(a.x,b.x)-Math.min(a.x+a.w,b.x+b.w):b.y-a.y-a.h;assert(gap>=-1&&gap<=4,'Ecosystem excessive gap '+locale+' '+width+' '+gap);assert(Math.abs(a.w-b.w)<=1,'Ecosystem unequal tile widths');if(sameRow)assert(Math.abs(a.h-b.h)<=1,'Ecosystem uneven horizontal alignment')}
  const logos=await decodeImages(footer.locator('img'));
  assert.deepEqual(logos.map(x=>x.src),['/brand/angelcare-pearl-rim-colour-r1.png','/kidflix/kidflix-official-optimized.webp','/jobkix/brand/jobkix-logo-color.png','/sanila/sanila-operating-system-logo.png']);assert(logos.every(x=>x.loaded),'Official logo missing');
  for(const [key,url] of Object.entries(social)){const a=footer.locator('[data-social='+key+']');assert.equal(await a.getAttribute('href'),url);assert.equal(await a.getAttribute('target'),'_blank');assert.equal(await a.getAttribute('rel'),'noopener noreferrer')}
  assert(await footer.evaluate(e=>e.scrollWidth<=e.clientWidth+2),'Footer overflow '+locale+' '+width);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Footer page overflow');
  assert.equal(await footer.evaluate(e=>getComputedStyle(e,'::before').height),'3px');
  if(width===1440){assert((await footer.boundingBox()).height<380,'Desktop footer too tall');await page.screenshot({path:path.join(out,'footer-'+locale+'-desktop.png'),fullPage:true,timeout:30000,animations:'disabled'})}
 }
 // SANILA public batch: real interactive DOM, original brand only, new projection imagery.
 const sanilaRoutes=['accueil','produit','fonctionnalites','direction','administration','admissions','presences','pedagogie','finance','paie',"transport","communication","bibliotheque","inventaire","reclamations","rapports","solutions","solutions/creches-maternelles","solutions/ecoles-privees","solutions/groupes-scolaires"];
 const rootSanila='/angelcare-marketplace/fr/sanila';
 for(const route of sanilaRoutes)for(const width of [1440,768,390]){
  mark('SANILA '+route+' '+width);await page.setViewportSize({width,height:1000});await page.goto(origin+'/?sanila='+route);
  const body=page.locator('[data-sanila-enterprise-page="'+route+'"]');await body.waitFor();assert.equal(await body.locator('h1').count(),1);
  assert.equal(await page.locator('[data-sanila-enterprise-header=r1]').count(),1);assert.equal(await page.locator('[data-sanila-enterprise-footer=r1]').count(),1);
  assert(await body.locator('a[href="'+rootSanila+'/demonstration"]').count()>=2,'Missing demo CTA '+route);
  const screen=body.locator('[data-sanila-screen]').first();assert((await screen.innerText()).includes('Exemple fictif'));
  const tab=screen.locator('button[aria-pressed]').nth(1);await tab.click();assert.equal(await tab.getAttribute('aria-pressed'),'true');
  const more=screen.locator('button[aria-expanded]');await more.click();assert.equal(await more.getAttribute('aria-expanded'),'true');
  const validImages=(await decodeImages(page.locator('img'))).every(i=>i.loaded&&(/^\/sanila\/sanila-operating-system-logo(-white)?\.png$/.test(i.src)||i.src.startsWith('/sanila-enterprise/r1/')));
  assert(validImages,'Unexpected or broken visual asset '+route);
  const hasRoles=await body.locator('a[href="/angelcare-360-teacher/login"]').count()>0;
  if(hasRoles){const portrait=body.locator('[style*="background-position"]').first();assert(await portrait.count()>0,'Missing new role artwork');assert(await bounded(page.evaluate(async()=>{const image=new Image();image.src='/sanila-enterprise/r1/roles.webp';await image.decode();return image.naturalWidth>0}),'role artwork decode',25000))}
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'SANILA overflow '+route+' '+width);
  const header=page.locator('[data-sanila-enterprise-header=r1]');
  if(width===1440){const product=header.getByRole('button',{name:'Produit ▾',exact:true});await product.click();const menu=header.locator('#sanila-product-menu');await menu.waitFor();for(const domain of ['direction','administration','admissions','presences','pedagogie','finance','paie','transport','communication','bibliotheque','inventaire','reclamations','rapports'])assert.equal(await menu.locator('a[href="'+rootSanila+'/'+domain+'"]').count(),1,'Missing mega-menu domain '+domain);await page.keyboard.press('Escape');assert.equal(await product.getAttribute('aria-expanded'),'false');await page.screenshot({path:path.join(out,'sanila-'+route.replaceAll('/','-')+'-desktop.png'),fullPage:true,timeout:30000,animations:'disabled'})}
  else {const mobile=header.getByRole('button',{name:'Menu',exact:true});await mobile.click();await header.locator('#sanila-mobile-menu').waitFor();assert.equal(await header.locator('#sanila-mobile-menu a[href="'+rootSanila+'/paie"]').count(),1);await page.keyboard.press('Escape')}
  if(["transport","communication","bibliotheque","inventaire","reclamations","rapports","solutions","solutions/creches-maternelles","solutions/ecoles-privees","solutions/groupes-scolaires"].includes(route)){const sample=body.locator('[data-sanila-example]').first();await sample.click();assert.equal(await sample.getAttribute('aria-expanded'),'true');assert.equal(await body.locator('[data-sanila-b2-workflow]').count(),1);assert.equal(await body.locator('[data-sanila-b2-metrics]').count(),1);assert(await body.locator('[data-sanila-b2-capabilities] a,[data-sanila-b2-capabilities] article').count()>=3);}
  const footer=page.locator('[data-sanila-enterprise-footer=r1]');for(const role of ['access','portal','teacher','staff','parent','student'])assert.equal(await footer.locator('a[href="/angelcare-360-'+role+'/login"]').count(),1);
 }
 console.log('SANILA_GLOBAL_ENTERPRISE_R1_R2_BROWSER=PASS; PAGES=20; WIDTHS=3; MEGA_MENU=13; ORIGINAL_BRAND=PASS; NEW_ARTWORK=PASS; INTERACTIVE_SCREENS=PASS; GATEWAYS=6');

 // Final batch: exercise actual native forms with a mock transport, never real customer submissions.
 const lastRoutes=["securite","mise-en-service","tarifs","ressources","faq","demonstration","contact","creer-mon-etablissement","connexion"];
 for(const route of lastRoutes)for(const width of [1440,768,390]){
  mark('SANILA '+route+' '+width);await page.setViewportSize({width,height:1000});await page.goto(origin+'/?sanila='+route);
  const body=page.locator('[data-sanila-final-batch="'+route+'"]');await body.waitFor();
  assert.equal(await body.locator('h1').count(),1);
  assert.equal(await page.locator('[data-sanila-enterprise-header=r1]').count(),1);
  assert.equal(await page.locator('[data-sanila-enterprise-footer=r1]').count(),1);
  assert(await body.locator('[data-sanila-screen]').first().innerText().then(x=>x.includes('Exemple fictif')));
  assert((await decodeImages(page.locator('img'))).every(i=>i.loaded),'Final batch image '+route);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Final batch overflow '+route+' '+width);
  if(route==='faq'){await body.getByRole('searchbox').fill('permissions');assert(await body.locator('[data-sanila-faq-results] details').count()>0);await body.locator('details summary').first().click();assert.equal(await body.locator('details[open]').count(),1)}
  if(route==='ressources'){await body.getByRole('searchbox').fill('gouvernance');assert.equal(await body.locator('[data-sanila-resource-results] a').count(),1);await body.getByRole('searchbox').fill('zzzinexistant');assert.equal(await body.locator('[data-sanila-resource-results] a').count(),0)}
  if(route==='tarifs'){const f=body.locator('[data-sanila-qualifier]');await f.locator('select').nth(0).selectOption({label:'École privée'});await f.locator('select').nth(1).selectOption({label:'100–300'});await f.locator('select').nth(2).selectOption({label:'2'});await f.locator('button[type=submit]').click();assert((await f.getByRole('status').innerText()).includes('École privée'));const target=await f.getByRole('link',{name:'Demander une proposition'}).getAttribute('href');const u=new URL(target,origin);assert.equal(u.searchParams.get('schoolType'),'École privée');assert.equal(u.searchParams.get('size'),'100–300 élèves');assert.equal(u.searchParams.get('campuses'),'2')}
  if(route==='connexion'){assert.equal(await body.locator('[data-sanila-role]').count(),6);for(const role of ['access','portal','teacher','staff','parent','student'])assert.equal(await body.locator('[data-sanila-role][href="/angelcare-360-'+role+'/login"]').count(),1)}
  if(['contact','demonstration','creer-mon-etablissement'].includes(route))assert.equal(await body.locator('[data-sanila-native-form] form').count(),1);
  if(width===1440)await page.screenshot({path:path.join(out,'sanila-'+route+'-desktop.png'),fullPage:true,timeout:30000,animations:'disabled'});
 }
 mark('SANILA qualification handoff');await page.goto(origin+'/?sanila=demonstration&schoolType='+encodeURIComponent('École privée')+'&size='+encodeURIComponent('100–300 élèves')+'&campuses=2');
 const qualified=page.locator('[data-sanila-native-form] form');await page.waitForFunction(()=>document.querySelector('[name=schoolType]')?.value==='École privée');assert.equal(await qualified.locator('[name=size]').inputValue(),'100–300 élèves');assert.equal(await qualified.locator('[name=campuses]').inputValue(),'2');
 let received=[];
 await page.route('**/api/angelcare-marketplace/public/inquiries',async r=>{received.push(r.request().postDataJSON());await r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({data:{publicReference:'QA-SANILA'}})})});
 for(const route of ['demonstration','contact','creer-mon-etablissement']){
  mark('SANILA inquiry mock '+route);await page.goto(origin+'/?sanila='+route);const form=page.locator('[data-sanila-native-form] form');await form.waitFor();
  await form.locator('[name=organization]').fill('Établissement QA');await form.locator('[name=city]').fill('Ville QA');
  if(route==='contact'){await form.locator('[name=intent-choice][value="Partenariat"]').check();await form.locator('[name=message]').fill('Question de test');}
  else{await form.locator('[name=schoolType]').selectOption({index:1});if(route==='demonstration')await form.locator('[name=role]').selectOption({index:1});for(let step=1;step<6;step++)await form.getByRole('button',{name:'Continuer',exact:true}).click();}
  await form.locator('[name=fullName]').fill('Test QA');await form.locator('[name=email]').fill('qa@example.test');await form.locator('[name=phone]').fill('+000123456789');await form.locator('[name=consent]').check();
  await form.locator('button[type=submit]').click();await form.getByText(/QA-SANILA/).waitFor();
  const payload=received.at(-1);assert.equal(payload.sourceRoute,rootSanila+'/'+route);assert.equal(payload.organization,'Établissement QA');assert.equal(payload.consent,true);assert.equal(payload.email,'qa@example.test');
  if(route==='creer-mon-etablissement')assert(payload.message.includes('AUCUNE CRÉATION AUTOMATIQUE'));
  if(route==='contact')assert(payload.message.includes('Partenariat'));
 }
 assert.equal(received.length,3);await page.unroute('**/api/angelcare-marketplace/public/inquiries');
 console.log('SANILA_FINAL_BATCH=PASS; PAGES=9; WIDTHS=3; FORMS_MOCK_TRANSPORT=3; GATEWAYS=6; SEARCH_FILTERS=PASS; QUALIFICATION=PASS; TOTAL_PAGES=29');

 // Universal experience cards: all sixteen real native category keys, isolated QA fixtures.
 mark('KidFlix 360 geometry and actions');
 const loveState=new Map();
 // Isolated static browser fixture must explicitly model the public setting; production stays fail-closed.
 let publicViewsVisible=true,publicViewsStatus=200,publicViewsReads=0;
 const visibilityRoute='**/api/kidflix/public-views-visibility';
 await page.route(visibilityRoute,r=>{publicViewsReads++;return r.fulfill({status:publicViewsStatus,contentType:'application/json',body:JSON.stringify({visible:publicViewsVisible})})});
 // Match the public R2 API response; page requests, consented subjects and card clicks are distinct.
 const engagementFixture={available:true,threshold:5,views:12,clicks:6,basis:'consented_unique_visitors',viewAction:'discover',clickAction:'start',scope:'experience_lifetime',nativeAvailable:true,estimates:null,traffic:{basis:'origin_page_requests',pageRequests:19,cardClicks:7,clickBasis:'consented_card_open_events',clickThreshold:5}};
 await page.route('**/api/kidflix/experience/*/love*',async r=>{const key=new URL(r.request().url()).pathname.split('/').at(-2);let liked=loveState.get(key)||false;if(r.request().method()==='PUT'){liked=r.request().postDataJSON().liked===true;loveState.set(key,liked)}await r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({liked,count:liked?9:8})})});
 await page.route('**/api/kidflix/experience/*/engagement*',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(engagementFixture)}));
 await page.route('**/api/kidflix/preview?*',r=>r.fulfill({status:404,contentType:'application/json',body:'{}'}));
 for(const locale of ['fr','en','ar'])for(const width of [1440,768,390]){
  mark('KidFlix 360 '+locale+' '+width);await page.setViewportSize({width,height:1050});await page.goto(origin+'/?kidflix360=1&locale='+locale);
  const cards=page.locator('[data-kidflix-card-360]');await cards.first().waitFor();assert.equal(await cards.count(),16);
  assert.equal(await cards.locator('[data-card360-live]').count(),16);
  await cards.first().locator('[data-card360-live][data-live=true]').waitFor();
  const expectedNumber=n=>new Intl.NumberFormat(locale,{notation:'compact',maximumFractionDigits:1}).format(n);
  await page.waitForFunction(expected=>document.querySelector('[data-kidflix-card-360] [data-card360-views] b')?.textContent===expected,expectedNumber(19));
  assert.equal(await cards.locator('[data-card360-views]').count(),16);
  assert.equal(await cards.first().locator('[data-card360-views] b').textContent(),expectedNumber(19));
   assert.equal(await cards.first().locator('[data-card360-clicks] b').textContent(),expectedNumber(7));
  assert.equal(await cards.first().locator('[data-card360-likes] b').textContent(),expectedNumber(loveState.get('qa-documents')?9:8));
  const shapes=await cards.evaluateAll(nodes=>nodes.map(n=>{const b=n.querySelector('[data-card360-cover]').getBoundingClientRect();return{w:b.width,h:b.height,dir:n.dir,overflow:n.scrollWidth>n.clientWidth+2,category:!!n.querySelector('[data-card360-category]'),href:n.querySelector('[data-card360-explore]').getAttribute('href')}}));
  assert(shapes.every(x=>Math.abs(x.w-x.h)<2&&x.dir===(locale==='ar'?'rtl':'ltr')&&!x.overflow&&x.category&&x.href.startsWith('/kidflix/'+locale+'/experience/')),'KidFlix 360 card geometry');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'KidFlix 360 viewport overflow');
  const compact=await cards.evaluateAll(nodes=>nodes.map(n=>{const a=n.querySelector('[data-card360-actions]'),cta=n.querySelector('[data-card360-explore]'),h=n.querySelector('[data-card360-category]').parentElement;const prev=[...n.children].filter(e=>e!==a&&e.getBoundingClientRect().height>2&&getComputedStyle(e).position!=='absolute'&&e.getBoundingClientRect().bottom<=a.getBoundingClientRect().top+1).at(-1);return {width:n.getBoundingClientRect().width,gap:prev?a.getBoundingClientRect().top-prev.getBoundingClientRect().bottom:0,bottom:n.getBoundingClientRect().bottom-a.getBoundingClientRect().bottom,color:getComputedStyle(cta).backgroundColor,logo:h.querySelector('img')!==null,feeds:n.querySelectorAll('[data-card360-feed]').length}}));
  assert.equal(new Set(compact.map(x=>x.color)).size,16,'Sixteen distinct CTA colors');
  assert(compact.every(x=>x.width<=201&&x.gap<=8&&x.bottom<=9&&!x.logo&&x.feeds>=4),'R6 max 200px card spacing, native category header and motion feeds: '+JSON.stringify(compact));
  assert(compact.every(x=>x.width>=160),'Card geometry remains readable at supported fixture sizes');
  if(width===390){const firstRow=await cards.evaluateAll(ns=>ns.filter(n=>Math.abs(n.getBoundingClientRect().top-ns[0].getBoundingClientRect().top)<1).length);assert(firstRow>=2,'Two compact cards fit the 390px fixture');}
  await page.waitForFunction(()=>document.querySelector('[data-kidflix-card-360] [data-card360-feed][data-overflow=true]'));
  if(locale==='fr'&&width===1440){await page.emulateMedia({reducedMotion:'reduce'});assert(await cards.locator('[data-card360-feed][data-overflow=true]').first().evaluate(e=>getComputedStyle(e.firstElementChild).animationName==='none'));await page.emulateMedia({reducedMotion:'no-preference'});}
  if(locale==='fr'&&width===1440){
   const card=cards.first(),heart=card.locator('button[aria-busy]').first(),bookmark=card.locator('[data-card360-bookmark]');
   await heart.waitFor();await page.waitForFunction(()=>document.querySelector('[data-kidflix-card-360] button[aria-busy]')?.disabled===false);
   await heart.click();await page.waitForFunction(()=>document.querySelector('[data-kidflix-card-360] button[aria-busy]')?.getAttribute('aria-pressed')==='true');
   assert.equal(await card.locator('[data-card360-likes] b').textContent(),expectedNumber(9));assert.equal(await bookmark.getAttribute('aria-pressed'),'false');await bookmark.click();assert.equal(await bookmark.getAttribute('aria-pressed'),'true');
   await card.getByRole('button',{name:/Aperçu/}).click();await page.getByRole('dialog').waitFor();await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'});
   await card.getByRole('button',{name:/Partager/}).click();await page.getByRole('dialog').waitFor();await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'});
   await decodeImages(cards.locator('img'));await page.screenshot({path:path.join(out,'kidflix-card360-fr-desktop.png'),fullPage:true,timeout:30000,animations:'disabled'});
  }
 }
 mark('KidFlix disclosed estimate projection');await page.unroute('**/api/kidflix/experience/*/engagement*');await page.route('**/api/kidflix/experience/*/engagement*',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({...engagementFixture,estimates:{basis:'allocated_estimates_not_measured',estimatedViews:100,estimatedLikes:30}})}));await page.setViewportSize({width:390,height:1050});await page.goto(origin+'/?kidflix360=1&locale=fr');const estimateCard=page.locator('[data-kidflix-card-360]').first();await estimateCard.locator('[data-card360-live][data-estimated=true]').waitFor();await page.waitForFunction(()=>document.querySelector('[data-kidflix-card-360] [data-card360-views] b')?.textContent==='19'&&document.querySelector('[data-kidflix-card-360] [data-kidflix-estimated-views] [data-kidflix-estimate]')?.textContent==='Est. 112');assert.equal(await estimateCard.locator('[data-card360-live]').getAttribute('data-live'),'false');assert.equal(await estimateCard.locator('[data-card360-views] b').textContent(),'19');assert.equal(await estimateCard.locator('[data-card360-clicks] b').textContent(),'7');assert.equal(await estimateCard.locator('[data-card360-views] [data-kidflix-estimate]').count(),0);assert.equal(await estimateCard.locator('[data-card360-live] [data-kidflix-estimate]').filter({hasText:/^Est\. 112$/}).count(),1,'Historical allocation must remain separately disclosed, not added to page requests');await page.waitForFunction(()=>document.querySelector('[data-kidflix-card-360] [data-card360-likes] [data-kidflix-estimate]'));assert.equal(await estimateCard.locator('[data-card360-likes] b').textContent(),String(loveState.get('qa-documents')?39:38));assert.equal(await estimateCard.locator('[data-card360-likes] [data-kidflix-estimate]').textContent(),'Est.');assert(await estimateCard.evaluate(n=>n.scrollWidth<=n.clientWidth+2));console.log('KIDFLIX_R5_ESTIMATE_DISCLOSURE=PASS');
 // Exercise the same mounted cards through OFF, ON and unavailable API states.
 mark('KidFlix public eye-counter visibility live switch');
 const allCards=page.locator('[data-kidflix-card-360]');
 const retainedLikes=String(loveState.get('qa-documents')?39:38);
 async function assertHidden(){
  await page.waitForFunction(()=>!document.querySelector('[data-card360-views], [data-kidflix-estimated-views]'));
  assert.equal(await allCards.count(),16);
  assert.equal(await allCards.locator('[data-card360-clicks]').count(),16);
  assert.equal(await allCards.locator('[data-card360-likes]').count(),16);
  assert.equal(await estimateCard.locator('[data-card360-clicks] b').textContent(),'7');
  assert.equal(await estimateCard.locator('[data-card360-likes] b').textContent(),retainedLikes);
  assert.equal(await estimateCard.locator('[data-card360-likes] [data-kidflix-estimate]').textContent(),'Est.');
 }
 async function changeVisibility(visible,status=200){
  publicViewsVisible=visible;publicViewsStatus=status;
  const before=publicViewsReads;
  // Same invalidation event used by the admin switch; the API remains authoritative.
  const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/kidflix/public-views-visibility'&&r.status()===status,{timeout:10000});
  await page.evaluate(()=>window.dispatchEvent(new Event('kidflix.public-views.changed')));
  await response;
  assert(publicViewsReads>before,'Public visibility was not refreshed');
 }
 async function assertVisible(){
  await page.waitForFunction(()=>document.querySelectorAll('[data-card360-views]').length===16&&document.querySelector('[data-kidflix-card-360] [data-card360-views] b')?.textContent==='19'&&document.querySelector('[data-kidflix-card-360] [data-kidflix-estimated-views] [data-kidflix-estimate]')?.textContent==='Est. 112');
  assert.equal(await estimateCard.locator('[data-card360-clicks] b').textContent(),'7');
  assert.equal(await estimateCard.locator('[data-card360-likes] b').textContent(),retainedLikes);
 }
 await changeVisibility(false);await assertHidden();
 await changeVisibility(true);await assertVisible();
 await changeVisibility(true,503);await assertHidden();
 await changeVisibility(true);await assertVisible();
 console.log('KIDFLIX_PUBLIC_VIEWS_BROWSER=PASS; LIVE_OFF_ON=PASS; ESTIMATES_HIDDEN=PASS; OTHER_COUNTERS_RETAINED=PASS; FAIL_CLOSED=PASS');
 await page.unroute(visibilityRoute);
 await page.unroute('**/api/kidflix/experience/*/love*');await page.unroute('**/api/kidflix/experience/*/engagement*');await page.unroute('**/api/kidflix/preview?*');
 console.log('KIDFLIX_CARD_360_BROWSER=PASS; FAMILIES=16; LOCALES=3; WIDTHS=3; LOVE_BOOKMARK_INDEPENDENT=PASS; PREVIEW_SHARE=PASS');
 mark('KidFlix shared header R2');
 for(const locale of ['en','fr','ar'])for(const width of [1440,1024,768,390,320]){
  await page.setViewportSize({width,height:900});await page.goto(origin+'/?kidflixHeader=1&locale='+locale+'&family=visual-cards');
  const header=page.locator('[data-kidflix-header-r2]'),rail=header.locator('[data-kf-header-rail]'),links=rail.locator('[data-kf-header-category]');
  await header.waitFor();assert.equal(await links.count(),16);
  assert.equal(await links.filter({has:page.locator('svg')}).count(),16);
  assert.equal(await rail.locator('[aria-current=page]').getAttribute('href'),'/kidflix/'+locale+'/explore/visual-cards');
  const expected=await links.evaluateAll(ns=>ns.map(n=>n.getAttribute('href')));assert.equal(new Set(expected).size,16);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Header overflow '+locale+' '+width);
  assert.equal(await header.locator('img[src*="global-learning-corner-r2"]').count(),0,'Removed corner artwork must not render');
  assert.equal(await header.locator('img[alt="KidFlix"]').count(),1,'Official KidFlix logo retained');
  assert(await header.locator('img[alt="KidFlix"]').evaluate(async n=>{await n.decode();return n.naturalWidth>0}),'Official logo missing');
  assert(await header.evaluate(n=>getComputedStyle(n).backgroundImage.includes('data:image/svg+xml')),'Header motifs missing');
  assert(await header.locator('img[alt="KidFlix"]').evaluate(n=>{const a=n.closest('a');return getComputedStyle(a).gridColumnStart==='1'&&a.parentElement.firstElementChild===a}),'Logo must lead the header grid');
  if(width===1440){assert(await links.evaluateAll(ns=>ns.every(n=>{const r=n.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1})));assert(await header.locator('form[role=search]').isVisible());}
  if(width<=1000){
   await page.waitForFunction(()=>document.querySelector('[data-kf-header-rail]')?.getAttribute('data-loop')==='true');
   const rect=await header.boundingBox();assert(rect&&rect.height<=125,'Mobile header too tall '+JSON.stringify(rect));
   assert(await links.evaluateAll(ns=>ns.every(n=>{const label=n.lastElementChild;return getComputedStyle(label).whiteSpace==='nowrap'&&label.clientHeight<=14&&label.clientWidth===53})));
   assert.equal(await rail.locator('button').count(),0,'Extra mobile arrows or buttons');
  }
  if(locale==='en'&&width===390){
   const pos=()=>links.first().evaluate(n=>n.getBoundingClientRect().left);
   const box=await rail.boundingBox();assert(box);
   await page.mouse.move(box.x+100,box.y+20);await page.mouse.down();const a=await pos();await page.mouse.move(box.x+65,box.y+20,{steps:5});await page.waitForFunction(a=>Math.abs(document.querySelector('[data-kf-header-category]').getBoundingClientRect().left-a)>25,a);const b=await pos();assert(Math.abs(b-a)>15,'Drag did not move rail');await page.mouse.up();await page.mouse.move(5,400);await page.waitForFunction(()=>document.querySelector('[data-kf-header-rail]')?.dataset.kfRailMotion==='idle');
   const before=await pos();await page.waitForTimeout(700);assert(Math.abs(await pos()-before)<1,'Motion resumed too early');
   await page.waitForFunction(()=>document.querySelector('[data-kf-header-rail]')?.getAttribute('data-hold')==='false',null,{timeout:5000});await page.waitForTimeout(350);assert(Math.abs(await pos()-before)>1,'Automatic motion did not resume');
   await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>document.querySelector('[data-kf-header-rail]')?.getAttribute('data-hold')==='true');const stopped=await pos();await page.waitForTimeout(300);assert(Math.abs(await pos()-stopped)<1);
   await page.emulateMedia({reducedMotion:'no-preference'});
   await header.getByRole('button',{name:'Search KidFlix',exact:true}).click();await header.locator('form[role=search] input').fill('animals');await page.keyboard.press('Escape');assert(!(await header.locator('form[role=search]').isVisible()));
   await header.getByRole('button',{name:'Browse categories',exact:true}).first().click();await header.getByRole('dialog').waitFor();await page.keyboard.press('Escape');await header.getByRole('dialog').waitFor({state:'hidden'});
   await page.screenshot({path:path.join(out,'kidflix-header-r2-mobile.png'),fullPage:false,animations:'disabled'});
  }
  if(locale==='en'&&width===1440)await page.screenshot({path:path.join(out,'kidflix-header-r2-desktop.png'),fullPage:false,animations:'disabled'});
 }
 console.log('KIDFLIX_HEADER_R2_BROWSER=PASS; 16_NATIVE_CATEGORIES; 3_LOCALES; 5_WIDTHS; DRAG; RESUME; REDUCED_MOTION');

 // Real Chromium touch input, not a synthetic mouse drag. Preserve native vertical scrolling.
 mark('KidFlix header R3 touch gesture physics');
 const touch=await browser.newPage({viewport:{width:390,height:900},isMobile:true,hasTouch:true});
 try{
  touch.setDefaultTimeout(10000);
  const cdp=await touch.context().newCDPSession(touch);
  const signedDelta=(from,to,cycle)=>((to-from+cycle*1.5)%cycle)-cycle/2;
  for(const locale of ['en','ar']){
   await touch.goto(origin+'/?kidflixHeader=1&locale='+locale+'&family=visual-cards');
   const touchRail=touch.locator('[data-kf-header-rail]'),touchLinks=touchRail.locator('[data-kf-header-category]');
   await touch.waitForFunction(()=>document.querySelector('[data-kf-header-rail]')?.dataset.loop==='true');
   assert.equal(await touchLinks.count(),16);
   const initialUrl=touch.url(),cycle=await touchLinks.first().evaluate(n=>n.offsetWidth*16);
   const position=()=>touchLinks.first().evaluate(n=>n.getBoundingClientRect().left);
   async function swipe(direction,momentum){
    const box=await touchRail.boundingBox();assert(box);
    const x=Math.round(box.x+box.width/2),y=Math.round(box.y+box.height/2),before=await position();
    const send=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
    await send('touchStart',[{x,y,id:1}]);
    for(let i=1;i<=5;i++){
     await send('touchMove',[{x:x+direction*14*i,y,id:1}]);
     if(i<5)await touch.waitForTimeout(18);
    }
    // Release immediately while the velocity sample is fresh.
    await send('touchEnd',[]);
    if(momentum){
     await touch.waitForFunction(()=>document.querySelector('[data-kf-header-rail]')?.dataset.kfRailMotion==='momentum');
     await touch.waitForFunction(({from,sign,cycle})=>{const x=document.querySelector('[data-kf-header-category]').getBoundingClientRect().left;const delta=((x-from+cycle*1.5)%cycle)-cycle/2;return delta*sign>80;},{from:before,sign:direction,cycle});
     await touch.waitForFunction(()=>document.querySelector('[data-kf-header-rail]')?.dataset.kfRailMotion==='idle');
    }else{
     await touch.waitForFunction(()=>document.querySelector('[data-kf-header-rail]')?.dataset.kfRailMotion==='idle');
    }
    const stopped=await position(),distance=signedDelta(before,stopped,cycle)*direction;
    assert(distance>(momentum?80:55),'Touch movement in requested direction '+locale+' '+distance);
    if(!momentum)assert(distance<85,'Reduced motion must not fling '+distance);
    await touch.waitForTimeout(120);
    assert(Math.abs(signedDelta(stopped,await position(),cycle))<1,'Menu must settle before automatic resume');
    assert.equal(touch.url(),initialUrl,'A swipe must never activate a category link');
   }
   await swipe(-1,true);await swipe(1,true);
   await touch.emulateMedia({reducedMotion:'reduce'});
   await swipe(-1,false);
   const verticalBox=await touchRail.boundingBox();assert(verticalBox);
   const x=Math.round(verticalBox.x+verticalBox.width/2),y=Math.round(verticalBox.y+verticalBox.height/2),before=await position(),scrollBefore=await touch.evaluate(()=>window.scrollY);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
   for(let i=1;i<=4;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-i*12,id:1}]});await touch.waitForTimeout(18);}
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await touch.waitForFunction(start=>window.scrollY>start+5,scrollBefore);
   assert(Math.abs(signedDelta(before,await position(),cycle))<1,'Vertical page gesture must not move the category rail');
   assert.equal(touch.url(),initialUrl);
   await touch.emulateMedia({reducedMotion:'no-preference'});
  }
  await cdp.detach();
 }finally{await touch.close();}
 console.log('KIDFLIX_HEADER_R3_TOUCH=PASS; EN_AR; BOTH_DIRECTIONS; MOMENTUM; REDUCED_MOTION; VERTICAL_SCROLL; NO_ACCIDENTAL_NAVIGATION');
 mark('KidFlix sharp discovery rails');
 for(const locale of ['en','fr','ar'])for(const width of [1440,390,320]){
  await page.setViewportSize({width,height:900});await page.goto(origin+'/?kidflixDiscoveryRails=1&locale='+locale);
  const focus=page.locator('[data-kf-discovery-rail=focus]'),needs=page.locator('[data-kf-discovery-rail=needs]');
  const track=focus.locator('[data-kf-discovery-track]'),needsTrack=needs.locator('[data-kf-discovery-track]');
  await track.waitFor();
  assert.equal(await track.locator(':scope > button').count(),12);assert.equal(await needsTrack.locator(':scope > button').count(),6);
  const slots=await page.locator('[data-kf-discovery-track] [data-imagery-slot]').evaluateAll(ns=>ns.map(n=>n.getAttribute('data-imagery-slot')));
  assert.equal(slots.length,24);assert.equal(new Set(slots).size,24,'No duplicated Imagery Studio slots');
  const categoryTrack=page.locator('[data-kf-discovery-rail=categories] [data-kf-discovery-track]');
  assert.equal(await categoryTrack.locator(':scope > button').count(),6);
  await categoryTrack.evaluate(el=>el.scrollLeft=0);
  assert(await categoryTrack.evaluate(el=>{const r=el.getBoundingClientRect(),a=el.firstElementChild.getBoundingClientRect();return a.width>=110&&a.left>=r.left-1&&a.right<=r.right+1&&a.height>=100}),'First native category must be fully visible');
  await categoryTrack.evaluate(el=>el.scrollLeft=el.scrollWidth);
  assert(await categoryTrack.evaluate(el=>{const r=el.getBoundingClientRect(),b=el.lastElementChild.getBoundingClientRect();return b.left>=r.left-1&&b.right<=r.right+1}),'Last native category must be reachable');
  await categoryTrack.evaluate(el=>el.scrollLeft=0);
  assert(await track.locator(':scope > button').evaluateAll(ns=>ns.every(n=>Math.abs(n.getBoundingClientRect().top-ns[0].getBoundingClientRect().top)<1&&n.getBoundingClientRect().width<=133&&parseFloat(getComputedStyle(n).borderRadius)<=2)));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Discovery rail page overflow');
  if(width===1440){await needs.locator('[data-overflow=false]').count();assert.equal(await needs.getAttribute('data-overflow'),'false');assert(await needsTrack.evaluate(el=>{const a=el.firstElementChild.getBoundingClientRect(),b=el.lastElementChild.getBoundingClientRect(),r=el.getBoundingClientRect();return Math.abs((a.left+b.right)/2-(r.left+r.right)/2)<2}),'Needs must be centered');}
  if(locale==='en'&&width===390){
   await page.waitForFunction(()=>document.querySelector('[data-kf-discovery-rail=focus] [data-kf-discovery-track]').scrollLeft>4,null,{timeout:7000});
   const box=await track.boundingBox();assert(box);
   await page.mouse.move(box.x+85,box.y+30);await page.mouse.down();const before=await track.evaluate(n=>n.scrollLeft);
   await page.mouse.move(box.x+22,box.y+30,{steps:8});await page.mouse.up();assert(await track.evaluate(n=>n.scrollLeft)>before+15,'Mouse drag must move rail');
   await page.mouse.move(5,800);const stopped=await track.evaluate(n=>n.scrollLeft);await page.waitForTimeout(650);assert(Math.abs(await track.evaluate(n=>n.scrollLeft)-stopped)<2,'Three-second idle hold');
   await page.waitForFunction(p=>document.querySelector('[data-kf-discovery-rail=focus] [data-kf-discovery-track]').scrollLeft>p+2,stopped,{timeout:6000});
   await page.emulateMedia({reducedMotion:'reduce'});await page.waitForTimeout(120);const stable=await track.evaluate(n=>n.scrollLeft);await page.waitForTimeout(400);assert(Math.abs(await track.evaluate(n=>n.scrollLeft)-stable)<2);
   await track.evaluate(n=>n.scrollLeft=0);await track.locator(':scope > button').first().click();assert(await page.evaluate(()=>window.__cardCalls.some(x=>x.startsWith('focus:'))));
   await page.emulateMedia({reducedMotion:'no-preference'});
  }
  if(locale==='en'&&width===1440)await page.screenshot({path:path.join(out,'kidflix-discovery-rails-desktop.png'),animations:'disabled'});
 }
 for(const family of ['documents','printables','stories','learning','video','audio','visual-cards','presentations','assessments','activities','tools','planners','forms','community','commerce','bundles']){
  await page.setViewportSize({width:1440,height:900});await page.goto(origin+'/?kidflixDiscoveryRails=1&locale=en&family='+family);
  const rails=page.locator('[data-kf-discovery-track]');await rails.first().waitFor();assert.equal(await rails.count(),3);
  assert.equal(await rails.first().locator(':scope > button').count(),6,family+' categories');
  assert.equal(await rails.nth(1).locator(':scope > button').count(),12,family+' focus');
  assert.equal(await rails.last().locator(':scope > button').count(),6,family+' needs');
  assert.equal(await rails.locator('[data-imagery-slot]').count(),24,family+' imagery');
  assert(await rails.first().evaluate(el=>{const r=el.getBoundingClientRect();return Array.from(el.children).every(c=>{const b=c.getBoundingClientRect();return b.width>=110&&b.height>=100&&b.left>=r.left-1&&b.right<=r.right+1})}),family+' all six desktop categories visible');
  if(family==='documents'){assert.equal(await rails.last().locator(':scope > button > p').count(),6,'Document need copy preserved');}
 }
 await page.setViewportSize({width:390,height:900});await page.goto(origin+'/?kidflixDiscoveryRails=1&locale=ar&family=documents&imageryEditing=1');
 const editingTrack=page.locator('[data-kf-discovery-track]').first();await editingTrack.waitFor();await page.waitForTimeout(3300);
 assert.equal(await editingTrack.evaluate(n=>n.scrollLeft),0,'Imagery Studio editing must stop motion');
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 console.log('KIDFLIX_DISCOVERY_RAILS=PASS; FAMILIES=16; 6+12+6; NATIVE_CATEGORIES_VISIBLE; SINGLE_ROW; UNIQUE_IMAGERY_SLOTS; NEEDS_CENTERED; MOTION; DRAG; REDUCED_MOTION; STUDIO_PAUSE; LOCALES=3; WIDTHS=3');
 mark('UTC copyright rollover');await page.clock.install({time:new Date('2026-12-31T23:59:50Z')});await page.goto(origin+'/?footer=1');await page.waitForFunction(()=>document.querySelector('[data-copyright-year]')?.textContent==='2026');await page.clock.fastForward(31000);await page.waitForFunction(()=>document.querySelector('[data-copyright-year]')?.textContent==='2027');console.log('CORPORATE_FOOTER_R1=PASS; LOCALES=3; WIDTHS=5; CONTACTS=12; WORLDS=12; OFFICIAL_LOGOS=4; ECOSYSTEM_TILES=3; ECOSYSTEM_GAP_MAX_4PX=PASS; SOCIAL_LINKS=4; UTC_ROLLOVER=PASS');
 assert.equal(errors.length,0,errors.join('\n'));console.log('APPROVED_CARDS_BROWSER=PASS; DOMAINS=4; LOCALES=3; WIDTHS=4; SQUARE_IMAGES=48/48; SAVE_COMPARE_PREVIEW_FOCUS=PASS; SHARED_ENGAGEMENT_API_AND_FAILED_SAVE=PASS');
 }finally{try{await bounded(browser.close(),'browser shutdown',15000)}finally{server.closeAllConnections();await bounded(new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve())),'HTTP server shutdown',10000)}}
})().then(()=>{clearTimeout(deadline)}).catch(e=>{clearTimeout(deadline);console.error('CARD_QA_FAILED_AT='+checkpoint,e);process.exit(1)});
