"use strict";
const assert=require("node:assert/strict"),crypto=require("node:crypto"),fs=require("node:fs"),path=require("node:path");
module.exports=async({db,test,actor,recipe,command,scalar})=>{
 const migration=fs.readFileSync(path.resolve(__dirname,"../../angelcare-marketplace/jobkix/migrations/038_robot_operations_r3.sql"),"utf8");
 await test("R3 migration applies and reapplies",async()=>{await db.exec(migration);await db.exec(migration)});
 const src=(await command("source.save",{source:{name:"R3 fixture",kind:"browser",country:"",endpoint:"https://careers.example.edu",config:{officialApplyHosts:["careers.example.edu"]},approved:true,enabled:true,publicationMode:"full"}})).id;
 // Only temporary fixture jobs are cancelled; this script never touches production.
 await db.exec("update jobkix_supply_missions set state='cancelled',worker_id=null,lease_until=null where state in('queued','running','pausing','cancelling');update jobkix_robot_sessions set state='closed' where state in('opening','active','paused');");
 const mission=await command("mission.launch",{sourceId:src,recipeId:recipe.id,revision:1,test:true,controls:{},variables:{}});
 const claimed=(await db.query("select * from jobkix_robot_claim($1)",["robot-r3-fixture"])).rows[0];assert.equal(claimed.id,mission.id);
 const worker=(action,body={})=>scalar("select jobkix_robot_worker($1,$2,$3)",[action,{missionId:mission.id,fence:claimed.robot_fence,...body},"robot-r3-fixture"]);
 const item={fingerprint:"8".repeat(64),title:"Early childhood educator",company:"Fixture Nursery",country:"MA",city:"Rabat",canonical_url:"https://careers.example.edu/detail/r3",description:"Source description of child development and nursery care. ".repeat(5),normalized:{countryEvidence:"source",settingId:"nurseries",occupationId:"early-childhood-educator",applicationUrl:"https://careers.example.edu/apply/r3",duties:["Support children daily"]},quality_score:95,raw:{title:"Early childhood educator"}};
 await test("R3 verification retains complete private payload and replays without duplication",async()=>{
 const key=crypto.randomUUID();assert.equal((await worker("batch",{key,items:[item]})).accepted,1);
 assert((await worker("batch",{key,items:[item]})).replayed);
 assert.equal(Number(await scalar("select count(*) from jobkix_robot_results_r3 where mission_id=$1",[mission.id])),1);
 assert.equal(await scalar("select payload->>'title' from jobkix_robot_results_r3 where mission_id=$1",[mission.id]),item.title);
 assert.equal(Number(await scalar("select count(*) from jobkix_supply_vacancies where fingerprint=$1",[item.fingerprint])),0);
 await worker("finish",{state:"completed",assertionsPassed:true,checkpoint:{},progress:{records:1}});
 });
 const rr=(await db.query("select * from jobkix_robot_results_r3 where mission_id=$1",[mission.id])).rows[0];
 let vacancy;
 await test("R3 private promotion creates one canonical vacancy and retains observation",async()=>{
 const r=await scalar("select jobkix_robot_promote_r3($1,$2,$3)",[rr.id,rr.version,actor]);vacancy=r.id;
 const replay=await scalar("select jobkix_robot_promote_r3($1,$2,$3)",[rr.id,rr.version,actor]);assert.equal(replay.id,vacancy);
 assert.equal(await scalar("select state from jobkix_supply_vacancies where id=$1",[vacancy]),"needs_review");
 assert.equal(Number(await scalar("select count(*) from jobkix_robot_inventory_r3 where vacancy_id=$1",[vacancy])),1);
 });
 await test("R3 robot inventory excludes other acquisition records",async()=>{
 const count=await scalar("select count(*) from jobkix_robot_inventory_r3 where vacancy_id is not null and not exists(select 1 from jobkix_robot_results_r3 r where r.vacancy_id=jobkix_robot_inventory_r3.vacancy_id)");
 assert.equal(Number(count),0);
 assert.equal(await scalar("select has_table_privilege('anon','public.jobkix_robot_results_r3','select')"),false);
 });
 await test("R3 native publication remains an explicit exact-version decision",async()=>{
 const version=await scalar("select version from jobkix_supply_vacancies where id=$1",[vacancy]);
 const r=await scalar("select jobkix_robot_approve_publish($1,$2,$3,$4,null,null)",[vacancy,version,actor,crypto.randomUUID()]);
 assert.equal(r.ok,true,JSON.stringify(r));
 assert.equal(await scalar("select state from jobkix_supply_vacancies where id=$1",[vacancy]),"published");
 assert.equal(await scalar("select state from jobkix_robot_inventory_r3 where vacancy_id=$1",[vacancy]),"published");
 });
};