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
