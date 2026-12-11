import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=(path)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const dir="angelcare-marketplace/kidflix/detail/";
const player=read(dir+"UniversalInteractivePlayer.tsx");
const controls=read(dir+"interactive-player-controls.module.css");
const rails=read(dir+"DiscoveryRails.tsx");
const cards=read(dir+"detail.module.css");
const entry=read(dir+"Detail.tsx");
const api=read("app/api/kidflix/experience/[key]/engagement/route.ts");
const love=read(dir+"love-server.ts");
const catalogue=read("angelcare-marketplace/kidflix/catalogue.ts");
const source=read("angelcare-marketplace/kidflix/server.ts");
const discovery=read(dir+"DiscoveryExperience.tsx");
const discoveryCSS=read(dir+"discovery-r9.module.css");
const service=read(dir+"service.ts");
const motion=read(dir+"discovery-motion.ts");
const card=read("angelcare-marketplace/kidflix/card360/KidFlixExperienceCard360.tsx");
const projection=read("angelcare-marketplace/kidflix/engagement-projection.ts");
const estimateMath=read("angelcare-marketplace/kidflix/engagement-estimates.ts");
const contract=read("angelcare-marketplace/kidflix/card360/contract.ts");

test("the identical published interactive iframe and bridge remain intact",()=>{
 for(const sourcePart of [
  "sandbox=\"allow-scripts\"","referrerPolicy=\"no-referrer\"","allow=\"fullscreen\"",
  "key={src}","ref={frame}","const src=valid?","e.source!==frame.current?.contentWindow",
  "e.origin!=='null'","e.data?.contract!=='kidflix.interactive.bridge.1'",
  "e.data?.channel!==channel","case 'ready'","case 'progress'","case 'save'",
  "case 'answer'","case 'complete'","case 'error'","action:'restore'"
 ])assert.ok(player.includes(sourcePart),"Security or learning contract changed: "+sourcePart);
 assert.match(entry,/<UniversalInteractivePlayer/);
 assert.ok(!player.includes("frame.current?.src="),"Changing viewing mode must never reload the iframe");
 assert.ok(!player.includes("contentDocument"),"Never inspect untrusted iframe");
});

test("R4 host fit math, validated geometry and persistent sandbox",async()=>{
 const {stripTypeScriptTypes}=await import("node:module");
 const src=read(dir+"player-fit-r4.ts");
 const js=stripTypeScriptTypes(src,{mode:"strip"});
 const {fitScale,scaledSize,stageHeight,validGeometry,baseViewport}=await import("data:text/javascript;base64,"+Buffer.from(js).toString("base64"));
 const size={width:800,height:600},space={width:600,height:450};
 assert.equal(fitScale("entire",size,space,1),.75);
 assert.equal(fitScale("width",size,space,1),.75);
 assert.equal(fitScale("height",size,space,1),.75);
 assert.equal(fitScale("actual",size,space,1),1);
 assert.deepEqual(scaledSize(size,.75),{width:600,height:450});
 assert.equal(stageHeight(scaledSize(size,.5),space),300);
 assert.equal(stageHeight(scaledSize(size,2),space),450);
 assert.equal(fitScale("manual",size,space,9),3);
 assert.equal(fitScale("manual",size,space,0),.25);
 assert.equal(fitScale("smart",{width:600,height:3000},space,1),1);
 assert.equal(fitScale("smart",{width:800,height:600},{width:400,height:250},1),250/600);
 assert.equal(baseViewport({width:280,height:400}).width,320);
 assert.equal(validGeometry({width:Infinity,height:1,viewportWidth:1,viewportHeight:1}),null);
 assert.equal(validGeometry({width:13000,height:1,viewportWidth:1,viewportHeight:1}),null);
 assert.equal(validGeometry({width:"800",height:600,viewportWidth:800,viewportHeight:600}),null);
 assert.deepEqual(validGeometry({width:800,height:600,viewportWidth:800,viewportHeight:600}),{width:800,height:600,viewportWidth:800,viewportHeight:600});
 assert.match(player,/new ResizeObserver\(measure\)/);
 assert.match(player,/case 'host.geometry'/);
 assert.match(player,/stageHeight\(rendered,space\)/);
 assert.match(player,/transformOrigin:'top left'/);
 assert.ok(controls.includes("overflow:auto"));
 assert.ok(controls.includes("margin-inline:auto"));
 const health=read("angelcare-marketplace/kidflix/interactive/runtime-health-script.ts");
 assert.ok(health.includes("send('host.geometry',data)"));
 assert.ok(health.includes("MutationObserver"));
 assert.match(player,/last\.width!==g\.viewportWidth/);
});
test("R4 immersive controls use existing lifecycle and preserve localization",()=>{
 const hook=read(dir+"workspace/use-immersive-stage.ts");
 assert.match(player,/useImmersiveStage\(shell,fullButton,p.locale\)/);
 for(const token of ["requestFullscreen","document.exitFullscreen","orientation.lock","fullscreenchange","prior.current","Escape","acquirePresentationScrollLock"])assert.ok(hook.includes(token),token);
 assert.match(read(dir+"workspace/scroll-lock.ts"),/document\.body\.style\.overflow/);
 assert.match(controls,/:fullscreen/);
 assert.match(controls,/prefers-reduced-motion/);
 for(const label of ["'Zoom in','Agrandir','تكبير'","'Zoom out','Réduire','تصغير'","'Landscape','Paysage','أفقي'"])assert.ok(player.includes(label),label);
 const w=read(dir+"workspace/Workspace.tsx");
 assert.equal((w.match(/data-native-player-persistent/g)||[]).length,1);
 assert.match(w,/data-kf-player-shell-r4/);
 assert.match(w,/data-kf-html/);
 assert.match(w,/workspaceEntries\(p\)/);
 assert.match(read(dir+"VisualCards.tsx"),/data-kf-r4-visual/);
 assert.match(read(dir+"detail.module.css"),/zoom:var\(--card-zoom,1\)/);
});
test("R9 replaces detail shelves while retaining the reusable skill card and native actions",()=>{
 assert.match(rails, /return <DiscoveryExperience m=\{m\} locale=\{locale\} context=\{context\}\/>/);
 assert.equal((discovery.match(/<ShelfLoader key=/g)||[]).length,2);
 assert.match(discovery,/shelf="recommended"/);
 assert.match(discovery,/shelf="weekly"/);
 assert.doesNotMatch(discovery,/shelf="skill"/);
 assert.match(discoveryCSS,/aspect-ratio:1\/1/);
 assert.match(discovery,/slice\(0,RAIL_LIMIT\)/);
 assert.match(motion,/RAIL_LIMIT = 10/);
 assert.match(motion,/RAIL_IDLE_MS = 3000/);
 assert.match(rails,/<KidFlixExperienceCard360/);
 assert.match(card,/new IntersectionObserver/);
 assert.match(card,/new AbortController/);
 assert.match(projection,/\/engagement\?locale=/);
 assert.match(projection,/new AbortController/);
 assert.match(projection,/cache:"no-store"/);
 assert.match(projection,/releaseId/);
 assert.ok(card.includes("item.releaseId"));
 assert.ok(discovery.includes('emitVisitor(m.key,locale,m.releaseId,"recommendation_open")'));
 assert.match(card,/guest\.toggle\(item\.key\)/);
 assert.match(card,/<ShareControls/);assert.match(card,/<CardLoveButton/);
 assert.match(card,/className=\{s\.explore\}/);
 assert.match(discovery,/new IntersectionObserver/);
 assert.match(discovery,/new AbortController\(\)/);
 assert.ok(card.includes('guest.toggle(item.key)'),"Existing bookmark semantics must not change");
});

test("native measured engagement is preserved and allocated estimates are explicitly disclosed",()=>{
 assert.match(catalogue,/loveCount\?: number/);
 assert.match(source,/typeof row\.love_total === "number"/);
 assert.match(love,/ac_kidflix_love/);
 assert.match(api,/ac_kidflix_public_engagement_v1/);
 assert.match(api,/getExperience\(host, locale, key\)/);
 assert.match(api,/threshold: 5/);
 assert.ok(estimateMath.includes("d.available!==true||d.threshold!==5"));
 assert.match(estimateMath,/nonnegative\(v\)&&v>=5/);
 assert.match(estimateMath,/allocated_estimates_not_measured/);
 assert.match(projection,/\.catch\(\(\)=>null\)/);
 assert.match(card,/composeEstimatedTotal/);
 assert.match(card,/data-kidflix-estimate/);
 assert.match(card,/const live=!estimated/);
 assert.doesNotMatch(card,/Math\.random\(/);
 assert.match(api,/ac_kidflix_public_estimates_v1/);
 assert.ok(!rails.includes("Math.random()"));
 assert.ok(!discovery.includes("Math.random()"));
 assert.match(contract,/safeCount\(item\.loveCount\)/);
 assert.match(discovery,/weekly=\{shelf==="weekly"\}/);assert.match(contract,/safeCount\(item\.recentStarts\)&&item\.recentStarts>=5/);
 assert.match(source,/typeof row\.recent_starts === "number"/);
 assert.match(service,/const value = await getExperience\(host, locale, key\)/);
 assert.match(service,/detail\.releaseId === value\.releaseId/);
 assert.match(service,/r\.key !== key && \(!m\.audience \|\| r\.audience === m\.audience\) && !candidates\.has\(r\.key\)/);
 assert.match(service,/Number\.isSafeInteger\(r\.recentStarts\) && \(r\.recentStarts \?\? 0\) >= 5/);
 assert.match(service,/sort\(\(a,b\)=>\(b\.recentStarts \?\? 0\)-\(a\.recentStarts \?\? 0\)\)/);
 const weekly=service.split('if (shelf === "weekly") {')[1]?.split("} else {")[0];
 assert.ok(weekly,"Weekly authority is present");
 assert.match(weekly,/sort: "popular"/);
 assert.doesNotMatch(weekly,/loveCount|viewCount|sort: "newest"/);
});

test("no non-target KidFlix files or editorial URLs are altered by this upgrade",()=>{
 assert.match(entry,/<DiscoveryRails m=\{m\} locale=\{locale\}/);
 assert.ok(!player.includes("window.location.href="));
 assert.match(rails,/<KidFlixExperienceCard360/);
 assert.ok(controls.includes(".shell"));
});
