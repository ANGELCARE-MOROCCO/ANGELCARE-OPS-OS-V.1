"use strict";
// Execute canonical SQL in PostgreSQL (PGlite), not a mocked query builder.
const fs = require("fs"),
  path = require("path"),
  Module = require("module");
const original = path.resolve(
  __dirname,
  "../jobkix-opportunity-r8/verify-sql.cjs",
);
let source = fs.readFileSync(original, "utf8");
source = source
  .slice(0, source.indexOf(" for(const n of [1,2,3])"))
  .replace("Number(name.slice(0,3))<=36", "Number(name.slice(0,3))<=37")
  .replace("assert.equal(files.length,36)", "assert.equal(files.length,37)")
  .replace("),36);", "),37);");
source += `
 await test('robot migration can be reapplied without losing data',async()=>{await db.exec(fs.readFileSync(path.join(root,'037_supply_robot_r1.sql'),'utf8'));});
 const actor=id(100),sourceId=id(101),key=id(102);
 const scalar=async(sql,args=[])=>Object.values((await db.query(sql,args)).rows[0])[0];
 const command=(action,body,k=crypto.randomUUID())=>scalar('select jobkix_robot_command($1,$2,$3,$4)',[action,body,actor,k]);
 const definition={schema:'jobkix.robot.recipe/1',key:'fixture.collect',rows:[{id:'recipe',type:'recipe',parent:null,position:0,data:{name:'Fixture',startUrls:['https://jobs.fixture.test/jobs'],allowedDomains:['jobs.fixture.test'],exampleOnly:false}}]};
 const recipe=await command('recipe.save',{name:'Fixture',definition,hash:'a'.repeat(64)},key);
 await test('atomic recipe save replays a lost response without another revision',async()=>{const replay=await command('recipe.save',{name:'Fixture',definition,hash:'a'.repeat(64)},key);assert(replay.replayed);assert.equal(replay.id,recipe.id);assert.equal(await scalar('select count(*) from jobkix_robot_recipe_versions'),1);});
 await test('idempotency key cannot install another payload',async()=>{await assert.rejects(command('recipe.save',{name:'Changed',definition,hash:'b'.repeat(64)},key),/IDEMPOTENCY_CONFLICT/);});
 await test('stale recipe version cannot overwrite current revision',async()=>{await assert.rejects(command('recipe.save',{id:recipe.id,version:0,name:'Fixture',definition,hash:'a'.repeat(64)}),/VERSION_CONFLICT/);});
 await test('recipe promotion needs real worker verification',async()=>{await assert.rejects(command('recipe.promote',{id:recipe.id,version:1,revision:1}),/VERIFICATION_REQUIRED/);});
 await command('source.save',{source:{id:null,name:'Fixture source',kind:'browser',country:'',endpoint:'https://jobs.fixture.test',config:{},approved:true,enabled:true,publicationMode:'full'}}).then(r=>globalThis.fixtureSource=r.id);
 const src=globalThis.fixtureSource;
 await command('controls.save',{version:1,settings:{globalPause:false,browserSlots:2,perDomainSlots:1,leaseSeconds:90}});
 const mission=await command('mission.launch',{sourceId:src,recipeId:recipe.id,revision:1,test:true,controls:{},variables:{},priority:50});
 await test('worker claims the plan and creates an owned browser session',async()=>{const r=(await db.query('select * from jobkix_robot_claim($1)',['robot-fixture'])).rows[0];assert.equal(r.id,mission.id);globalThis.claimed=r;assert.equal(await scalar('select actor from jobkix_robot_sessions where id=$1',[mission.id]),actor);});
 const worker=(action,body={})=>scalar('select jobkix_robot_worker($1,$2,$3)',[action,{missionId:mission.id,fence:globalThis.claimed.robot_fence,...body},'robot-fixture']);
 await test('expired ownership fences stale result commits',async()=>{await assert.rejects(worker('checkpoint',{fence:0,checkpoint:{}}),/LEASE_LOST/);});
 await test('lease heartbeat remains independent of result batches',async()=>{const r=await worker('heartbeat',{progress:{step:'waiting'}});assert.equal(r.state,'running');});
 await test('test runs collect counts without publishing or inserting offers',async()=>{const item={fingerprint:'1'.repeat(64),title:'Fixture nurse',company:'Fixture',canonical_url:'https://jobs.fixture.test/1',country:null,normalized:{countryEvidence:'source_default'},quality_score:50};const k=crypto.randomUUID();const result=await worker('batch',{items:[item],key:k});assert.equal(result.accepted,1);const replay=await worker('batch',{items:[item],key:k});assert(replay.replayed);const again=await worker('batch',{items:[item],key:crypto.randomUUID()});assert.equal(again.duplicates,1);assert.equal(await scalar('select count(*) from jobkix_supply_vacancies'),0);});
 await test('completed verified test produces a real activation receipt',async()=>{await worker('finish',{state:'completed',assertionsPassed:true,checkpoint:{},progress:{records:1}});assert(await scalar('select verified_at is not null from jobkix_robot_recipe_versions where recipe_id=$1',[recipe.id]));await command('recipe.promote',{id:recipe.id,version:1,revision:1});});
 await test('legacy workers cannot claim browser missions',async()=>{const m=await command('mission.launch',{sourceId:src,recipeId:recipe.id,revision:1,test:false,controls:{},variables:{}});assert.equal((await db.query('select * from jobkix_supply_claim($1)',['legacy-worker'])).rows.length,0);});
 await test('automatic publication is rejected at the database boundary',async()=>{const r=await scalar('select jobkix_supply_r4_decide($1,1,$2,$3,$4,true)',[id(999),'published',actor,crypto.randomUUID()]);assert.equal(r.code,'EDITORIAL_APPROVAL_REQUIRED');});
 await test('unprivileged users cannot invoke robot commands',async()=>{assert.equal(await scalar("select has_function_privilege('anon','public.jobkix_robot_command(text,jsonb,uuid,uuid)','execute')"),false);assert.equal(await scalar("select has_table_privilege('authenticated','public.jobkix_robot_profiles','select')"),false);});
 await test('combined robot installer reapplies as one complete transaction',async()=>{await db.exec(require('../jobkix-supply-robot-r1/build-installer.cjs').output);});
 await require('../jobkix-supply-robot-r1/sql-cases.cjs')({db,test,actor,src,recipe,command,scalar});
 await require('../jobkix-supply-robot-r1/sql-cases-r3.cjs')({db,test,actor,src,recipe,command,scalar});
 console.log('ROBOT_SQL_ACCEPTANCE='+checks);
 }finally{await db.close();}})().catch(e=>{console.error(e);process.exitCode=1;});`;
const m = new Module(original);
m.filename = original;
m.paths = Module._nodeModulePaths(path.dirname(original));
m._compile(source, original);
