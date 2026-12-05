"use strict";
// Real PostgreSQL/PGlite fixtures. Never connects to production.
const fs=require("node:fs"),path=require("node:path"),Module=require("node:module");
const original=path.resolve(__dirname,"../jobkix-opportunity-r8/verify-sql.cjs");
let source=fs.readFileSync(original,"utf8");
const cut=source.indexOf(" const files=");
if(cut<0)throw Error("Fixture bootstrap changed");
source=source.slice(0,cut);
source+=String.raw`
 const files=fs.readdirSync(root).filter(name=>/^\d+_.*\.sql$/.test(name)&&!/rollback/i.test(name)&&(Number(name.slice(0,3))<=38||Number(name.slice(0,3))>=90&&Number(name.slice(0,3))<=100)).sort();
 // String.raw in this outer generator is deliberate: the compiled inner script is real JS.
 const scalar=async(sql,args=[])=>Object.values((await db.query(sql,args)).rows[0])[0];
 await test("canonical and R24 SQL install",async()=>{for(const file of files){try{await db.exec(fs.readFileSync(path.join(root,file),"utf8").replace("create extension if not exists pgcrypto;",""))}catch(e){throw Error(file+": "+e.message)}}});
 await test("R24 migrations reapply",async()=>{for(const file of files.filter(n=>Number(n.slice(0,3))>=90))await db.exec(fs.readFileSync(path.join(root,file),"utf8"))});
 const actor=id(901);
 const cmd=(action,body,key=crypto.randomUUID())=>scalar("select jobkix_robot_command($1,$2,$3,$4)",[action,body,actor,key]);
 const sourceId=(await cmd("source.save",{source:{name:"R24 nursery",kind:"browser",country:"MA",endpoint:"https://careers.example.edu/jobs",config:{rightsReference:"FIXTURE ONLY",officialApplyHosts:["careers.example.edu"]},approved:true,enabled:true,publicationMode:"full"}})).id;
 const definition={schema:"jobkix.robot.recipe/1",key:"fixture.r24",rows:[{id:"recipe",type:"recipe",parent:null,position:0,data:{name:"Fixture",startUrls:["https://careers.example.edu/jobs"],allowedDomains:["careers.example.edu"],exampleOnly:false,mode:"browser"}}]};
 const recipe=(await cmd("recipe.save",{name:"R24 fixture",definition,hash:"a".repeat(64)})).id;
 await test("automatic persistent source binding",async()=>{
  assert.equal(await scalar("select source_id from jobkix_robot_bindings_r24 where recipe_id=$1",[recipe]),sourceId);
  await cmd("source.save",{source:{name:"Second source same host",kind:"browser",country:"MA",endpoint:"https://careers.example.edu/other",config:{},approved:true,enabled:true,publicationMode:"none"}});
  assert.equal(await scalar("select source_id from jobkix_robot_pair_candidates_r18 where recipe_id=$1",[recipe]),sourceId);
 });
 await db.exec("update jobkix_robot_control set settings=settings||'{\"globalPause\":false,\"browserSlots\":2}'::jsonb where id=1");
 const mission=await scalar("select jobkix_robot_launch_once_r24($1,$2,$3)",[{sourceId,recipeId:recipe,revision:1,test:true,controls:{},variables:{}},actor,crypto.randomUUID()]);
 const claimed=(await db.query("select * from jobkix_robot_claim($1)",["r24-fixture-worker"])).rows[0];
 assert.equal(claimed.id,mission.id);
 const worker=(action,body)=>scalar("select jobkix_robot_worker($1,$2,$3)",[action,{missionId:mission.id,fence:claimed.robot_fence,...body},"r24-fixture-worker"]);
 const item={fingerprint:"d".repeat(64),title:"Early Years Educator",company:"Fixture Nursery",country:"MA",city:"Rabat",canonical_url:"https://careers.example.edu/job/24",description:"Real fixture content for nursery care. ".repeat(5),normalized:{countryEvidence:"source",settingId:"nurseries",occupationId:"early-childhood-educator",applicationUrl:"https://careers.example.edu/apply/24",duties:["Support children"]},raw:{},quality_score:95};
 await test("one successful qualification retains observations with no duplicate crawl",async()=>{
  await worker("batch",{items:[item],key:crypto.randomUUID()});
  assert.equal(Number(await scalar("select count(*) from jobkix_supply_vacancies")),0);
  await worker("finish",{state:"completed",assertionsPassed:true,progress:{records:1}});
  assert.equal(await scalar("select active_revision from jobkix_robot_recipes where id=$1",[recipe]),1);
  assert.equal(Number(await scalar("select count(*) from jobkix_supply_vacancies where fingerprint=$1",[item.fingerprint])),1);
  assert.equal(Number(await scalar("select count(*) from jobkix_supply_missions where robot_recipe_id=$1",[recipe])),1);
  assert.equal(await scalar("select lifecycle from jobkix_robot_pair_candidates_r18 where recipe_id=$1",[recipe]),"production_ready");
 });
 await test("nonmaterial edit retains verification; endpoint change requires qualification",async()=>{
  await db.query("update jobkix_supply_sources set name='Renamed source',version=version+1 where id=$1",[sourceId]);
  assert.equal(await scalar("select lifecycle from jobkix_robot_pair_candidates_r18 where recipe_id=$1",[recipe]),"production_ready");
  await db.query("update jobkix_supply_sources set endpoint='https://careers.example.edu/new',version=version+1 where id=$1",[sourceId]);
  assert.equal(await scalar("select lifecycle from jobkix_robot_pair_candidates_r18 where recipe_id=$1",[recipe]),"reverification_required");
  await db.query("update jobkix_supply_sources set endpoint='https://careers.example.edu/jobs',version=version+1 where id=$1",[sourceId]);
  assert.equal(await scalar("select lifecycle from jobkix_robot_pair_candidates_r18 where recipe_id=$1",[recipe]),"production_ready");
 });
 const api=id(902),vacancy=id(903);
 await db.query("insert into jobkix_supply_sources(id,name,kind,country,endpoint,approved,enabled,publication_mode,config) values($1,'API fixture','api','MA','https://api.example.edu/jobs',true,true,'none','{}')",[api]);
 await db.query("insert into jobkix_supply_vacancies(id,source_id,fingerprint,title,company,country,city,canonical_url,description,normalized,raw,state,quality_score) values($1,$2,$3,'Early Years Educator','Fixture',null,'','https://api.example.edu/job/24',$4,$5,'{}','needs_review',40)",[vacancy,api,"e".repeat(64),"Early years vacancy. ".repeat(10),{countryEvidence:"source_default"}]);
 await test("cross-channel reconciliation preserves absent country evidence and rights",async()=>{
  const r=await scalar("select jobkix_commercial_reconcile_r24($1,1,$2,$3,'MA')",[vacancy,actor,{settingId:"nurseries",occupationId:"early-childhood-educator"}]);
  assert.equal(r.version,2);
  assert.equal(await scalar("select country from jobkix_supply_vacancies where id=$1",[vacancy]),null);
  assert.equal(await scalar("select normalized->>'countryEvidence' from jobkix_supply_vacancies where id=$1",[vacancy]),"source_default");
  assert(r.assessment.reasons.includes("FULL_REPUBLICATION_RIGHTS_REQUIRED"));
 });
 await test("confirmed grouped country, exact-version undo",async()=>{
  const r=await scalar("select jobkix_commercial_confirm_r24($1,2,$2,'country','MA','https://api.example.edu/job/24',false)",[vacancy,actor]);
  assert.equal(r.version,3);
  assert.equal(await scalar("select country from jobkix_supply_vacancies where id=$1",[vacancy]),"MA");
  await scalar("select jobkix_commercial_undo_r24($1,3,$2)",[vacancy,actor]);
  assert.equal(await scalar("select country from jobkix_supply_vacancies where id=$1",[vacancy]),null);
 });
 await test("durable preview snapshot and per-item atomic receipt",async()=>{
  const preview=await scalar("select jobkix_commercial_job_start_r24($1,$2,'preview','{}','{}',$3)",[actor,crypto.randomUUID(),[{id:vacancy,version:4}]]);
  const p=(await db.query("select * from jobkix_commercial_job_claim_r24(8)")).rows[0];
  assert.equal(p.job_id,preview.id);
  await scalar("select jobkix_commercial_job_finish_r24($1,$2,$3,$4)",[preview.id,vacancy,p.claim_token,{duties:["Support children"]}]);
  assert.equal(await scalar("select state from jobkix_commercial_jobs_r24 where id=$1",[preview.id]),"completed");
  const apply=await scalar("select jobkix_commercial_job_start_r24($1,$2,'reconcile','{}',$3,null)",[actor,crypto.randomUUID(),{previewJobId:preview.id,allMatching:true}]);
  assert.equal(apply.total,1);
  const c=(await db.query("select * from jobkix_commercial_job_claim_r24(8)")).rows[0];
  await scalar("select jobkix_commercial_job_finish_r24($1,$2,$3,$4)",[apply.id,vacancy,c.claim_token,{duties:["Support children"]}]);
  assert.equal(await scalar("select version from jobkix_supply_vacancies where id=$1",[vacancy]),5);
  assert.equal(await scalar("select state from jobkix_commercial_jobs_r24 where id=$1",[apply.id]),"completed");
  await assert.rejects(scalar("select jobkix_commercial_job_finish_r24($1,$2,$3)",[apply.id,vacancy,c.claim_token]),/LEASE_LOST/);
  assert.equal(await scalar("select version from jobkix_supply_vacancies where id=$1",[vacancy]),5);
 });
 await test("R25 public geographic projection preserves the canonical result and source withdrawal",async()=>{
  const old=fs.readFileSync(path.join(root,"032_external_native_bridge_r3.sql"),"utf8");
  const original=old.match(/create or replace function public\.jobkix_public_geography\([\s\S]*?\nend \$\$;/)[0].replace("public.jobkix_public_geography(","public.jobkix_public_geography_legacy_fixture(");
  await db.exec(original);
  const ext=await scalar("select id from jobkix_supply_vacancies where fingerprint=$1",[item.fingerprint]);
  const v=await scalar("select version from jobkix_supply_vacancies where id=$1",[ext]);
  const published=await scalar("select jobkix_robot_approve_publish($1,$2,$3,$4,null,null)",[ext,v,actor,crypto.randomUUID()]);
  assert.equal(published.ok,true,JSON.stringify(published));
  for(const args of [[null,null,"",1,null,false],["MA",null,"",1,null,false],[null,null,"Rabat",1,null,false],[null,null,"",1,"FR",true]]){
   const newResult=await scalar("select jobkix_public_geography($1,$2,$3,$4,$5,$6)",args);
   const oldResult=await scalar("select jobkix_public_geography_legacy_fixture($1,$2,$3,$4,$5,$6)",args);
   assert.deepEqual(newResult,oldResult);
  }
  const search=await scalar("select jobkix_search($1)",[{destination:"MA",sort:"newest",page:1}]);
  assert(search.items.some(x=>x.id===ext));
  await db.query("update jobkix_supply_sources set enabled=false,version=version+1 where id=$1",[sourceId]);
  const hidden=await scalar("select jobkix_search($1)",[{destination:"MA",sort:"newest",page:1}]);
  assert(!hidden.items.some(x=>x.id===ext));
  assert.deepEqual(await scalar("select jobkix_public_geography()"),await scalar("select jobkix_public_geography_legacy_fixture()"));
  await db.query("update jobkix_supply_sources set enabled=true,version=version+1 where id=$1",[sourceId]);
 });
 await test("R28 native recovery queues exact existing vacancy and never creates duplicate inventory",async()=>{
  const ext=await scalar("select id from jobkix_supply_vacancies where fingerprint=$1",[item.fingerprint]);
  await db.query("update jobkix_supply_vacancies set state='needs_review',normalized=normalized-'applicationUrl',version=version+1 where id=$1",[ext]);
  const version=await scalar("select version from jobkix_supply_vacancies where id=$1",[ext]);
  const initialCount=Number(await scalar("select count(*) from jobkix_supply_vacancies"));
  const launch=await scalar("select jobkix_robot_recovery_launch_r28($1,$2,'{}',$3)",[actor,crypto.randomUUID(),[{id:ext,version}]]);
  assert.equal(launch.queued,1,JSON.stringify(launch));
  const rid=launch.missions[0].id;
  const claimed=(await db.query("select * from jobkix_robot_claim($1)",["r28-recovery-fixture"])).rows[0];
  assert.equal(claimed.id,rid);
  const sourceRecord={title:item.title,canonical_url:item.canonical_url,normalized:{applicationUrl:item.normalized.applicationUrl},raw:{_provenance:{applyUrl:{observed:true,url:item.canonical_url}}}};
  const result=await scalar("select jobkix_robot_recovery_item_r28($1,$2,$3,$4,$5,null)",["r28-recovery-fixture",rid,claimed.robot_fence,ext,sourceRecord]);
  assert.equal(result.status,"recovered",JSON.stringify(result));
  assert.equal(await scalar("select normalized->>'applicationUrl' from jobkix_supply_vacancies where id=$1",[ext]),item.normalized.applicationUrl);
  const replay=await scalar("select jobkix_robot_recovery_item_r28($1,$2,$3,$4,$5,null)",["r28-recovery-fixture",rid,claimed.robot_fence,ext,sourceRecord]);
  assert.equal(replay.replayed,true);
  assert.equal(Number(await scalar("select count(*) from jobkix_supply_vacancies")),initialCount);
  assert.equal(await scalar("select state from jobkix_supply_vacancies where id=$1",[ext]),"needs_review");
  await scalar("select jobkix_robot_worker_r28('finish',$1,$2)",[{missionId:rid,fence:claimed.robot_fence,state:"completed",assertionsPassed:false},"r28-recovery-fixture"]);
  const assessed=await scalar("select jobkix_commercial_assess_page_r28($1::uuid[])",[[ext]]);
  assert.equal(assessed[ext].eligible,true,JSON.stringify(assessed));
 });
 await test("R28 streaming qualification retains real observations and recognizes a deliberate result budget",async()=>{
  const another=(await cmd("recipe.save",{name:"R28 fixture",definition:{...definition,key:"fixture.r28"},hash:"b".repeat(64)})).id;
  // Same source host is deliberately ambiguous in the registry fixture; this launch uses the exact source.
  const mission2=await scalar("select jobkix_robot_launch_once_r24($1,$2,$3)",[{sourceId,recipeId:another,revision:1,test:true,controls:{},variables:{}},actor,crypto.randomUUID()]);
  const claimed=(await db.query("select * from jobkix_robot_claim($1)",["r28-stream-fixture"])).rows[0];
  assert.equal(claimed.id,mission2.id);
  const record={...item,fingerprint:"f".repeat(64),canonical_url:"https://careers.example.edu/job/28",raw:{_provenance:{title:{observed:true,url:"https://careers.example.edu/job/28"}}}};
  const batch=await scalar("select jobkix_robot_worker_r28('batch',$1,$2)",[{missionId:mission2.id,fence:claimed.robot_fence,key:crypto.randomUUID(),items:[record],r28Streaming:true},"r28-stream-fixture"]);
  assert.equal(batch.admitted,1,JSON.stringify(batch));
  assert.equal(Number(await scalar("select count(*) from jobkix_supply_vacancies where fingerprint=$1",[record.fingerprint])),1);
  const state=await scalar("select jobkix_robot_worker_r28('finish',$1,$2)",[{missionId:mission2.id,fence:claimed.robot_fence,state:"partial",error:"RESULT_BUDGET_REACHED",assertionsPassed:true,r28BoundedSuccess:true},"r28-stream-fixture"]);
  assert.equal(state.state,"partial");
  assert.equal(await scalar("select active_revision from jobkix_robot_recipes where id=$1",[another]),1);
 });
 await test("R29 durable portfolio survives modal close, idempotency, claim, retry and cancellation",async()=>{
  const id=crypto.randomUUID();
  const start=await scalar("select jobkix_robot_portfolio_start_r29($1,$2,$3,$4::uuid[],$5,$6)",[id,actor,"auto",[sourceId],null,1440]);
  assert.equal(start.total,1);
  const replay=await scalar("select jobkix_robot_portfolio_start_r29($1,$2,$3,$4::uuid[],$5,$6)",[id,actor,"auto",[sourceId],null,1440]);
  assert.equal(replay.replayed,true);
  const row=(await db.query("select * from jobkix_robot_portfolio_claim_r29(4)")).rows[0];
  assert.equal(row.portfolio_id,id);
  assert.equal(row.state,"running");
  assert.equal((await db.query("select * from jobkix_robot_portfolio_claim_r29(4)")).rows.length,0);
  await assert.rejects(()=>scalar("select jobkix_robot_portfolio_finish_r29($1,$2,$3,$4,$5)",[id,row.position,crypto.randomUUID(),true,{}]));
  await scalar("select jobkix_robot_portfolio_finish_r29($1,$2,$3,$4,$5)",[id,row.position,row.claim_token,false,{code:"FIXTURE"}]);
  assert.equal(await scalar("select failed from jobkix_robot_portfolios_r29 where id=$1",[id]),1);
  await scalar("select jobkix_robot_portfolio_control_r29($1,$2,'retry')",[id,actor]);
  assert.equal(await scalar("select queued from jobkix_robot_portfolios_r29 where id=$1",[id]),1);
  await scalar("select jobkix_robot_portfolio_control_r29($1,$2,'cancel')",[id,actor]);
  assert.equal(await scalar("select cancelled from jobkix_robot_portfolios_r29 where id=$1",[id]),1);
  assert.equal(await scalar("select has_table_privilege('anon','public.jobkix_robot_portfolio_items_r29','select')"),false);
 });
 await test("new private tables and RPCs are not public",async()=>{
  assert.equal(await scalar("select has_table_privilege('anon','public.jobkix_commercial_job_items_r24','select')"),false);
  assert.equal(await scalar("select has_function_privilege('authenticated','public.jobkix_commercial_confirm_r24(uuid,integer,uuid,text,text,text,boolean)','execute')"),false);
 });
 console.log("JOBKIX_R24_SQL_ACCEPTANCE="+checks);
 }finally{await db.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
`;
const m=new Module(original);
m.filename=original;
m.paths=Module._nodeModulePaths(path.dirname(original));
m._compile(source,original);
