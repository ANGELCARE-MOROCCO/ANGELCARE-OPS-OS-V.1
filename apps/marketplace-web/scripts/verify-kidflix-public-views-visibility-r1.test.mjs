import {readFileSync} from "node:fs";
import {test} from "node:test";
import assert from "node:assert/strict";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const k="angelcare-marketplace/kidflix/",d="angelcare-marketplace/digital-customer-experience/";
test("all shared card and detail view counts, including estimates, are conditional",()=>{
 const card=read(k+"card360/KidFlixExperienceCard360.tsx"),detail=read(k+"detail/workspace/Workspace.tsx");
 assert.match(card,/showViews\?<span[^>]+data-card360-views/);
 assert.match(card,/showViews&&views\.estimated\?<span[^>]+data-kidflix-estimated-views/);
 assert.match(detail,/showViews\?<span data-kidflix-public-detail-views/);
 assert.match(detail,/showViews&&displayViews\.estimated\?<span data-kidflix-estimated-views/);
 assert.match(card,/emitVisitor\(item\.key/);
 assert.match(card,/data-card360-clicks/);assert.match(card,/data-card360-likes/);
 assert.match(detail,/engagementClicks/);
});
test("single direct switch, no approval or revision workflow",()=>{
 const ui=read(d+"components/PublicViewsSwitch.tsx"),workspace=read(d+"components/CustomerImpact.tsx");
 assert.equal((ui.match(/role="switch"/g)||[]).length,1);
 assert.match(ui,/action:"set_public_views_visibility",visible:!current/);
 assert.doesNotMatch(ui,/confirm\(|revision|approval|verificationRef/);
 assert.match(workspace,/<PublicViewsSwitch canManage=\{manage\} locale=\{locale\}/);
 const admin=read("app/api/angelcare-marketplace/admin/digital-customer-experience/customer-impact/route.ts");
 assert.match(admin,/assertAdminLoginSameOrigin/);assert.match(admin,/marketplace\.digital_experience\.manage/);
});
test("display setting is independent of recording and fails closed",()=>{
 const store=read(k+"public-views-visibility.ts"),route=read("app/api/kidflix/public-views-visibility/route.ts"),sql=read(d+"database/37_KIDFLIX_PUBLIC_VIEWS_VISIBILITY_R1.sql");
 assert.match(store,/useSyncExternalStore/);assert.match(store,/serverSnapshot=\(\)=>false/);assert.match(store,/3000/);
 assert.match(route,/no-store/);assert.match(route,/visible:false/);
 assert.match(sql,/check\(singleton\)/);assert.match(sql,/on conflict\(singleton\) do update set visible=excluded\.visible/);
 assert.doesNotMatch(sql,/(?:update|insert into|delete from) public\.ac_dce_records/i);
});
