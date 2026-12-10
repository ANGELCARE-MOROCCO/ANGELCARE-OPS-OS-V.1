"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),ts=require("typescript");
for(const ext of [".ts",".tsx"])require.extensions[ext]=(mod,file)=>{
  const result=ts.transpileModule(fs.readFileSync(file,"utf8"),{fileName:file,reportDiagnostics:true,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}});
  assert.equal((result.diagnostics||[]).filter(d=>d.category===ts.DiagnosticCategory.Error).length,0,file);
  mod._compile(result.outputText,file);
};
const root=path.resolve(__dirname,"../angelcare-marketplace/kidflix/detail");
const {RAIL_LIMIT,RAIL_IDLE_MS,RAIL_SPEED,wrap,railX,railMayMove}=require(root+"/discovery-motion.ts");
assert.equal(RAIL_LIMIT,10);assert.equal(RAIL_IDLE_MS,3000);assert.equal(RAIL_SPEED,22);
assert.equal(wrap(-1,100),99);assert.equal(wrap(100,100),0);
for(const count of [2,3,7,10])for(const step of [150,220,300])for(let x=-2*count*step;x<2*count*step;x+=17){
  const coords=Array.from({length:count},(_,i)=>railX(i,step,count,x,true)).sort((a,b)=>a-b);
  assert.ok(coords[0]>=-step&&coords.at(-1)<count*step-step);
  for(let i=1;i<count;i++)assert.ok(Math.abs(coords[i]-coords[i-1]-step)<0.001);
  assert.deepEqual(coords,Array.from({length:count},(_,i)=>railX(i,step,count,x+count*step,true)).sort((a,b)=>a-b));
}
assert.equal(railX(2,200,3,900,false),400);
assert.equal(railMayMove(true,false,false,false,2999,0),false);
assert.equal(railMayMove(true,false,false,false,3000,0),true);
for(const [visible,reduced,interacting,paused] of [[false,false,false,false],[true,true,false,false],[true,false,true,false],[true,false,false,true]])assert.equal(railMayMove(visible,reduced,interacting,paused,10000,0),false);
const ui=fs.readFileSync(root+"/DiscoveryExperience.tsx","utf8"),css=fs.readFileSync(root+"/discovery-r9.module.css","utf8");
const {discoveryFacts}=require(root+"/discovery-facts.ts");
const cardFacts=discoveryFacts({family:"visual-cards",definition:{cards:[{id:"a"},{id:"b"}],privateReceiverId:"SECRET"}}, "fr");
assert.deepEqual(cardFacts,[{icon:"Layers",label:"2 cartes"}]);
assert.deepEqual(discoveryFacts({family:"forms",definition:{fields:[{type:"email"},{type:"file"},{type:"text"}]}}, "en"),[{icon:"ListChecks",label:"1 fields"}]);
assert.deepEqual(discoveryFacts({family:"commerce",definition:{offers:[{privateReceiverId:"SECRET"}]}}, "en"),[]);
assert.equal((ui.match(/<ShelfLoader key=/g)||[]).length,2);
assert.match(ui,/slice\(0,RAIL_LIMIT\)/);
assert.match(ui,/onPointerDown=\{down\}/);assert.match(ui,/onPointerMove=\{move\}/);
const card=fs.readFileSync(path.resolve(root,"../card360/KidFlixExperienceCard360.tsx"),"utf8");
assert.match(ui,/<KidFlixExperienceCard360/);assert.match(card,/<ShareControls/);assert.match(card,/guest.toggle\(item.key\)/);assert.match(card,/<CardLoveButton/);
assert.match(ui,/prefers-reduced-motion: reduce/);assert.match(css,/aspect-ratio:1\/1/);
assert.doesNotMatch(ui,/>KIDFLIX</i);
console.log("KIDFLIX_R9_MOTION_AND_STRUCTURE=PASS");

const contract=require(path.resolve(root,"../card360/contract.ts"));
assert.equal(contract.CARD_FAMILIES.length,16);assert.equal(new Set(contract.CARD_FAMILIES).size,16);
for(const family of contract.CARD_FAMILIES)for(const locale of ["en","fr","ar"]){const item={family,key:"fixture",title:"Fixture",ageMin:null,ageMax:null,duration:null,difficulty:"",subject:"",skills:[],formats:[],audience:"",loveCount:undefined};const p=contract.projectCard(item,locale);assert.ok(p.category);assert.equal(p.primary.length,0);assert.equal(p.likes,null);assert.equal(p.rating,null);assert.ok(contract.categoryPosition(family));}
const p=contract.projectCard({family:"visual-cards",ageMin:1,ageMax:6,duration:null,difficulty:"",subject:"Animals",skills:["Animals"],formats:["PNG","MP3"],audience:"family",discoveryFacts:[{icon:"Layers",label:"24 cartes"}],loveCount:0}, "fr");assert.deepEqual(p.formats,["PNG"]);assert.equal(p.primary.filter(f=>f.label==="Animals").length,1);assert.equal(p.details.filter(f=>f.label==="Animals").length,0);assert.equal(p.likes,0);
// The approved magazine homepage keeps the stable public/Studio entry point as a re-export.
const homeEntry=fs.readFileSync(path.resolve(root,"../home-reference/Homepage.tsx"),"utf8");
assert.match(homeEntry,/export\s*\{\s*MagazineHome\s+as\s+ReferenceHome\s*\}\s*from\s*"\.\.\/home-merchandising\/Homepage"/);
const magazine=fs.readFileSync(path.resolve(root,"../home-merchandising/Homepage.tsx"),"utf8");
assert.match(magazine,/export function MagazineHome\(/);
assert.match(magazine,/<DiscoveryRail\b/);
for(const file of ["home-merchandising/Homepage.tsx","ReferenceCards.tsx","storefront-reference/ReferenceStorefront.tsx","documents/DocumentsStorefront.tsx","detail/DiscoveryExperience.tsx","personal/PersonalLibrary.tsx","storefronts/elements.tsx","detail/DiscoveryRails.tsx"])assert.match(fs.readFileSync(path.resolve(root,"..",file),"utf8"),/<KidFlixExperienceCard360/);
console.log("KIDFLIX_CARD_360_CONTRACT=PASS; FAMILIES=16; LOCALES=3; ADAPTERS=8");

// R2: all native families have a distinct accessible CTA color.
const ctaColors=contract.CARD_FAMILIES.map(f=>contract.exploreColor(f));
assert.equal(ctaColors.length,16);assert.equal(new Set(ctaColors).size,16);
for(const color of ctaColors){const rgb=color.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);const lum=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;assert(1.05/(lum+.05)>=4.5,color+' insufficient contrast')}
console.log('KIDFLIX_CARD_R2_CTA_CONTRAST=PASS');


/* KidFlix header R3: signed gesture velocity, damping, idle ramp, wrap continuity. */
const {recordSwipe,releaseVelocity,advanceMomentum,autoDelta,HEADER_DRAG_THRESHOLD}=require(path.resolve(root,"../world/header-motion.ts"));
assert.equal(HEADER_DRAG_THRESHOLD,3);
function swipe(sign){
 const samples=[];for(let i=0;i<=6;i++)recordSwipe(samples,200-sign*i*12,i*12);
 return samples;
}
const positive=releaseVelocity(swipe(1),72),negative=releaseVelocity(swipe(-1),72);
assert.ok(positive>.5&&negative<-.5);assert.equal(positive,-negative);
assert.equal(releaseVelocity(swipe(1),200),0,"No fling after a finger pause");
assert.equal(releaseVelocity([{x:0,t:1}],2),0);
const fast=[{x:0,t:0},{x:-1000,t:20}];assert.equal(releaseVelocity(fast,20),2.4);
const samples=swipe(1);recordSwipe(samples,99,500);assert.equal(samples.length,1);assert.equal(releaseVelocity(samples,500),0);
for(const sign of [-1,1]){
 let v=sign*1.5,total=0,lastSpeed=Math.abs(v);
 for(let i=0;i<100;i++){
  const next=advanceMomentum(v,1000/60);assert.ok(Math.abs(next.velocity)<=lastSpeed);assert.ok(next.delta*sign>=0);
  total+=next.delta;v=next.velocity;lastSpeed=Math.abs(v);
 }
 assert.equal(v,0);assert.ok(Math.abs(total)>280&&Math.abs(total)<340);
}
function simulate(hz){let velocity=1.5,distance=0;for(let i=0;i<hz*2;i++){const next=advanceMomentum(velocity,1000/hz);distance+=next.delta;velocity=next.velocity;}return distance;}
assert.ok(Math.abs(simulate(60)-simulate(120))<1,"Momentum distance is refresh-rate independent");
assert.equal(autoDelta(16,0),0);assert.ok(autoDelta(16,175)>0);assert.ok(autoDelta(16,175)<autoDelta(16,350));assert.equal(autoDelta(16,350),14*16/1000);
for(const offset of [-2000,-10,0,10,975,976,977,2000]){const a=Array.from({length:16},(_,i)=>railX(i,61,16,offset,true)).sort((a,b)=>a-b);assert.deepEqual(a,Array.from({length:16},(_,i)=>railX(i,61,16,offset+976,true)).sort((a,b)=>a-b));}
const headerR3=fs.readFileSync(path.resolve(root,"../world/WorldHeader.tsx"),"utf8");
assert.match(headerR3,/if\(dirty\.current\)paint\(\)/);assert.match(headerR3,/getCoalescedEvents/);assert.match(headerR3,/p\.axis="vertical"/);assert.match(headerR3,/releaseVelocity\(p\.samples,t\)/);assert.match(headerR3,/e\.detail>0&&suppress\.current/);
console.log("KIDFLIX_HEADER_R3_PHYSICS=PASS; BIDIRECTIONAL; STALE_RELEASE; DECAY; 60_120HZ; RAMP; WRAP; GESTURE_GUARDS");

/* R5: source-driven visual artwork and authorization, no fabricated outputs. */
const visual=require(root+"/visual-collection.ts"),zip=require(root+"/visual-zip.ts");
const ids=["a1000000-0000-4000-8000-000000000001","a1000000-0000-4000-8000-000000000002","a1000000-0000-4000-8000-000000000003"];
const visualFixture={family:"visual-cards",key:"qa-visual",releaseId:ids[2],definition:{downloadAllowed:true,printAllowed:true,cards:[{id:"c1",assetId:ids[0]},{id:"c2",assetId:ids[1]},{id:"c3",assetId:ids[0]}]},bindings:{media:{[ids[0]]:{mime:"image/png",url:"/api/angelcare-marketplace/media/"+ids[0]+"/one.png",title:"One"},[ids[1]]:{mime:"image/jpeg",url:"/api/angelcare-marketplace/media/"+ids[1]+"/two.jpg",title:"Deux"}}}};
assert.ok(visual.visualArtworkMode(visualFixture,visualFixture.definition));
const plan=visual.visualDownloadPlan(visualFixture);
assert.deepEqual(plan.files.map(f=>f.id),[ids[0]]);assert.equal(plan.complete,false);assert.equal(plan.print,false);
const pngFixture=structuredClone(visualFixture);pngFixture.bindings.media[ids[1]].mime="image/png";pngFixture.bindings.media[ids[1]].url="/api/angelcare-marketplace/media/"+ids[1]+"/two.png";
assert.equal(visual.visualDownloadPlan(pngFixture).complete,true);assert.equal(visual.visualDownloadPlan(pngFixture).print,true);
for(const permission of [false,undefined,"true"]){const m=structuredClone(visualFixture);m.definition.downloadAllowed=permission;assert.equal(visual.visualDownloadPlan(m).files.length,0);}
const denied=structuredClone(pngFixture);denied.definition.outputs=[{assetId:ids[0],enabled:false}];assert.equal(visual.visualDownloadPlan(denied).files.length,1);assert.equal(visual.visualDownloadPlan(denied).complete,false);
const missing=structuredClone(visualFixture);delete missing.bindings.media[ids[1]];assert.equal(visual.visualDownloadPlan(missing).complete,false);assert.equal(visual.visualArtworkMode(missing,missing.definition),false);
const noPrint=structuredClone(pngFixture);noPrint.definition.printAllowed=false;assert.equal(visual.visualDownloadPlan(noPrint).print,false);assert.equal(visual.visualDownloadPlan(noPrint).complete,true);
const authored=structuredClone(visualFixture);authored.definition.interactivePackage={id:"native"};assert.equal(visual.visualArtworkMode(authored,authored.definition),false);assert.equal(visual.visualDownloadPlan(authored).files.length,0);
const back=structuredClone(visualFixture);back.definition.cards[0].back="real answer";assert.equal(visual.visualArtworkMode(back,back.definition),false);
assert.equal(visual.visualDownloadPlan({...visualFixture,family:"documents"}).files.length,0);
assert.equal(visual.visualDownloadPlan({...visualFixture,releaseId:"invalid"}).files.length,0);
assert.match(visual.visualDownloadHref(visualFixture,"fr","image",ids[0]),/format=image&asset=/);
assert.equal(visual.visualFilename("a/b.jpg","image/jpeg",1),"002-a b.jpg");
assert.equal(zip.visualCrc32(new TextEncoder().encode("123456789")),0xcbf43926);
const packed=zip.visualZip([{name:"001-École.png",bytes:new Uint8Array([1,2,3])},{name:"002-Deux.jpg",bytes:new Uint8Array([4,5])}]);const view=new DataView(packed.buffer);
assert.equal(view.getUint32(0,true),0x04034b50);assert.equal(view.getUint32(packed.length-22,true),0x06054b50);assert.equal(view.getUint16(packed.length-12,true),2);
const centralStart=view.getUint32(packed.length-6,true);assert.equal(view.getUint32(centralStart,true),0x02014b50);
assert.throws(()=>zip.visualZip([{name:"../bad",bytes:new Uint8Array([1])}]));
assert.throws(()=>zip.visualZip([{name:"same",bytes:new Uint8Array([1])},{name:"same",bytes:new Uint8Array([2])}]));
const visualRoute=fs.readFileSync(path.resolve(root,"../../../app/api/kidflix/visual-collection/download/route.ts"),"utf8");
assert.match(visualRoute,/takeBudget/);assert.match(visualRoute,/fetchPublishedDocumentBinary/);assert.match(visualRoute,/current.releaseId!==release/);assert.match(visualRoute,/fresh.print/);
console.log("KIDFLIX_VISUAL_R5_CONTRACT=PASS; AUTHORIZATION; ORIGINAL_ORDER; DISABLED_OUTPUT; JPEG_PNG; ZIP32; STALE_RELEASE");

/* KidFlix BD R1: independent registry, native sidebar and exact badge placement. */
const kfbd=require(root+"/../bd-network/contract.ts");
const bdIds=["b1000000-0000-4000-8000-000000000001","b1000000-0000-4000-8000-000000000002"];
assert.deepEqual(kfbd.sequentialKFBD(bdIds,"0009","2").map(x=>x.reference),["0009","0011"]);
assert.throws(()=>kfbd.validateKFBDChanges([{id:bdIds[0],reference:"fake"}]));
assert.throws(()=>kfbd.validateKFBDChanges([{id:bdIds[0],reference:"1"},{id:bdIds[0],reference:"2"}]));
assert.deepEqual(kfbd.parseKFBD(kfbd.csvKFBD([{id:bdIds[0],key:"demo",title:'A, "B"',family:"visual-cards",locales:["en"],reference:"001"}])),[{id:bdIds[0],reference:"001"}]);
assert.equal(kfbd.normalizeKFBD(kfbd.defaultKFBD()).visible,true);
const bdAdmin=fs.readFileSync(path.resolve(root,"../../digital-customer-experience/components/Workspace.tsx"),"utf8");
const bdRegistry=fs.readFileSync(path.resolve(root,"../../digital-customer-experience/registry.ts"),"utf8");
assert.match(bdAdmin,/module === "bd-network-kidflix".*KidFlixBD/);
assert.match(bdRegistry,/key:"bd-network-kidflix",label:\["BD NETWORK KIDFLIX"/);
const bdCard=fs.readFileSync(path.resolve(root,"../card360/KidFlixExperienceCard360.tsx"),"utf8");
assert.match(bdCard,/data-card360-cover[^\n]+<KidFlixBDBadge[^\n]+ card enabled=\{near\}/);
const bdDetail=fs.readFileSync(root+"/workspace/Workspace.tsx","utf8");
assert.match(bdDetail,/!p.preview&&m.releaseId\?<KidFlixBDBadge/);
console.log("KIDFLIX_BD_NETWORK_R1_SOURCE_CONTRACT=PASS");

/* Mobile R12: resource acquisition above the stable player; desktop layout retained. */
const mobileResourceCSS=fs.readFileSync(root+"/workspace/workspace.module.css","utf8");
assert.ok(mobileResourceCSS.includes("  /* Resource acquisition first on single-column screens; desktop grid unchanged. */\n  .workspace[data-kidflix-navigation=\"r6\"] > .sideColumn { order: 0; }\n  .workspace[data-kidflix-navigation=\"r6\"] > .mainColumn { order: 1; }\n  .workspace[data-kidflix-navigation=\"r6\"] > .detailNavigator { order: 2; }\n  .workspace[data-kidflix-navigation=\"r6\"] > .vmRelated { order: 3; }"));
assert.match(mobileResourceCSS,/@media \(max-width: 900px\) \{\s*\/\* Resource acquisition first/);
console.log("KIDFLIX_RESOURCE_FIRST_MOBILE_R12=PASS");

/* R6 universal experience integrity: original semantic engines stay authoritative. */
const authority=require(root+"/experience-authority.ts");
const familyRegistry=require(path.resolve(root,"../../digital-customer-experience/registry.ts"));
let integrityCases=0;
for(const family of familyRegistry.FAMILIES)for(const mode of family.modesContract)for(const locale of ["en","fr","ar"]){
 const d={mode:mode.key,defaultLocale:locale};
 const m={family:family.key,definition:d,bindings:{media:{}}};
 assert.equal(authority.experienceSource(m,d,mode.engine).mode,"native");
 assert.equal(authority.experienceActions(m,[]).classroom,true);
 assert.equal(authority.experienceActions({...m,definition:{...d,kidflixClassroom:false}},[]).classroom,false);
 integrityCases++;
}
assert.equal(integrityCases,192);
const sourceFixture={family:"audio",definition:{units:[{id:"a",assetId:ids[0]},{id:"b",assetId:ids[1]}]},bindings:{media:{[ids[0]]:{mime:"audio/mpeg",url:"/api/angelcare-marketplace/media/"+ids[0]+"/one.mp3"},[ids[1]]:{mime:"video/mp4",url:"/api/angelcare-marketplace/media/"+ids[1]+"/two.mp4"}}}};
const mixed=authority.experienceSource(sourceFixture,sourceFixture.definition,"playlist");
assert.equal(mixed.mode,"mixed");assert.deepEqual(mixed.kinds,["audio","video"]);assert.equal(authority.sourcePosition(mixed.units,{readerUnitId:"b",index:0}),1);
assert.equal(authority.experienceSource({...sourceFixture,family:"learning"},sourceFixture.definition,"course").mode,"native");
assert.equal(authority.experienceSource(sourceFixture,{...sourceFixture.definition,delivery:{kind:"html"}}).mode,"html");
assert.equal(authority.experienceSource(sourceFixture,{...sourceFixture.definition,delivery:{kind:"native"},interactivePackage:{id:"stale"}}).mode,"mixed");
assert.equal(authority.experienceActions(visualFixture,[{assetId:ids[0],mime:"image/png"}]).downloadCount,1);
assert.equal(authority.experienceActions({...visualFixture,definition:{...visualFixture.definition,downloadAllowed:false}},[]).download,false);
const integrityUI=fs.readFileSync(root+"/Detail.tsx","utf8"),integrityTools=fs.readFileSync(path.resolve(root,"../journey/Tools.tsx"),"utf8");
assert.match(integrityUI,/delivery.mode === "mixed"/);assert.match(integrityTools,/props.classroomRequest/);
assert.match(visualRoute,/VISUAL_PIXEL_BUDGET/);assert.match(visualRoute,/finally\{if\(aggregate\)packRequests--/);
assert.match(fs.readFileSync(path.resolve(root,"../../digital-customer-experience/components/Workspace.tsx"),"utf8"),/module === "experience-integrity"/);
console.log("KIDFLIX_INTEGRITY_R6_MODE_LANGUAGE_CASES="+integrityCases);

/* Source-format authority regression: real MIME, all file families, missing slots, permission guards. */
const formats=require(root+"/published-media.ts");
for(const [mime,kind,allowed] of [["application/pdf","pdf",true],["image/png","image",true],["image/jpeg","image",false],["video/mp4","video",false],["audio/mpeg","audio",false],["text/html",null,false],["application/zip",null,false]]){
 assert.equal(formats.sourceKind(mime),kind);assert.equal(formats.downloadMimeAllowed(mime),allowed);
 for(const family of ["documents","printables","stories","visual-cards","presentations","audio","video","learning","activities","assessments","tools","planners","forms","community","commerce","bundles"]){
  const key=family==="visual-cards"?"cards":family==="presentations"?"frames":"units";
  const d={[key]:[{id:"item",assetId:ids[0]}]},m={family,definition:d,bindings:{media:{[ids[0]]:{mime,url:"https://example.test/file"}}}};
  const selected=authority.experienceSource(m,d);
  assert.equal(selected.units[0].kind,kind||"unavailable");
  assert.equal(selected.units[0].unit.assetId,ids[0]);
  if(kind&&!["learning"].includes(family)&&!(["documents","printables","stories","visual-cards","presentations"].includes(family)&&["image","pdf"].includes(kind))&&kind!==family)assert.equal(selected.mode,"mixed",family+" "+mime);
  assert.equal(authority.experienceActions({...m,definition:{...d,downloadAllowed:true}},[{assetId:ids[0],mime}]).download,allowed);
 }
}
const alias={family:"printables",definition:{units:[{id:"alias",contentAssetId:ids[0]},{id:"missing",assetId:ids[2]}]},bindings:{media:{[ids[0]]:{mime:"video/mp4",url:"https://example.test/video.mp4"}}}};
const aliasPlan=authority.experienceSource(alias,alias.definition);
assert.equal(aliasPlan.mode,"mixed");assert.equal(aliasPlan.units.length,2);assert.equal(aliasPlan.units[0].unit.assetId,ids[0]);assert.equal(aliasPlan.units[1].kind,"unavailable");assert.equal(aliasPlan.missing,1);assert.equal(authority.sourcePosition(aliasPlan.units,{readerUnitId:"missing"}),1);
assert.equal(formats.publishedMediaMimeAllowed({definition:{units:[{assetId:ids[0],kind:"pdf"}]}},ids[0],"video/mp4"),true);
assert.equal(formats.publishedMediaMimeAllowed({definition:{coverAssetId:ids[0]}},ids[0],"video/mp4"),false);
assert.equal(formats.publishedMediaMimeAllowed({definition:{outputs:[{assetId:ids[0],mime:"application/pdf"}]}},ids[0],"video/mp4"),false);
assert.equal(formats.publishedMediaMimeAllowed({definition:{units:[{assetId:ids[0],kind:"pdf"}]}},ids[0],"text/html"),false);
assert.doesNotMatch(visualRoute,/\["image","zip","pdf","print"\]/);
assert.doesNotMatch(fs.readFileSync(root+"/VisualCollectionActions.tsx","utf8"),/void run\("zip"\)/);
console.log("KIDFLIX_SOURCE_FORMAT_AUTHORITY_R7_CONTRACT=PASS");

// An unavailable or legacy course attachment must not bypass original progression.
const course={family:"learning",definition:{units:[{id:"locked",contentAssetId:ids[0],required:true},{id:"next",assetId:ids[1],required:true}]},bindings:{media:{[ids[0]]:{mime:"application/pdf",url:"https://example.test/lesson.pdf"}}}};
const projected=authority.presentationDefinition("learning",course.definition);
assert.equal(projected.units[0].assetId,ids[0]);assert.equal(course.definition.units[0].assetId,undefined);
assert.equal(authority.experienceSource(course,projected,"course").mode,"native");
assert.equal(authority.experienceSource(course,projected,"course").missing,1);
const staleOutput={family:"printables",definition:{units:[{assetId:ids[0],kind:"pdf"}],outputs:[{assetId:ids[0],mime:"application/pdf"}]}};
assert.equal(formats.publishedMediaMimeAllowed(staleOutput,ids[0],"video/mp4"),true);
assert.equal(formats.publishedMediaMimeAllowed({family:"printables",definition:{outputs:staleOutput.definition.outputs}},ids[0],"video/mp4"),false);
assert.equal(formats.htmlDeliverySelected({delivery:{kind:"native"},interactivePackage:{id:"historical"}}),false);
assert.equal(formats.htmlDeliverySelected({delivery:{kind:"html"}}),true);
assert.equal(authority.experienceSource({family:"video",bindings:{media:{[ids[0]]:{mime:"application/pdf",url:"https://example.test/file.pdf"}}}},{assetId:ids[0]}).mode,"mixed");
assert.equal(authority.experienceSource({family:"video",bindings:{media:{[ids[0]]:{mime:"image/png",url:"https://example.test/cover.png"}}}},{coverAssetId:ids[0]}).units.length,0);
assert.match(integrityUI,/presentationDefinition\(manifest.family/);
