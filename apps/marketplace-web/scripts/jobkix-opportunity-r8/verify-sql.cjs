'use strict';
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../../angelcare-marketplace/jobkix/migrations'),id=n=>`80000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
(async()=>{
 const db=new PGlite();let checks=0;
 const test=async(name,fn)=>{await fn();console.log('PASS '+name);checks++;};
 try{
 await db.exec(`create schema auth;create role anon;create role authenticated;create role service_role bypassrls;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema public,auth to anon,authenticated,service_role;grant execute on function auth.uid() to anon,authenticated,service_role;
 create table public.angelcare_marketplace_media_assets(id uuid primary key,status text,mime_type text,rights_status text,rights_expires_at timestamptz,public_url text,file_name text,desktop_url text,width integer,height integer);
 create table public.angelcare_marketplace_media_usage(media_asset_id uuid not null references public.angelcare_marketplace_media_assets(id),object_type text not null,object_id uuid not null,slot_key text not null,locale text,unique(media_asset_id,object_type,object_id,slot_key,locale));
 -- PGlite lacks pgcrypto packaging; use PostgreSQL's built-in sha256 for its digest interface.
 -- All actual migration functions/transactions below execute unchanged. Hosted extension installation is a separate release gate.
 create function public.digest(text,text) returns bytea language sql immutable strict as $$select case when $2='sha256' then sha256(convert_to($1,'UTF8')) else null end$$;`);
 const files=fs.readdirSync(root).filter(name=>/^\d+_.*\.sql$/.test(name)&&!/rollback/i.test(name)&&Number(name.slice(0,3))<=36).sort();
 await test('all canonical migrations install; review-only rollback scripts are excluded',async()=>{for(const file of files){let sql=fs.readFileSync(path.join(root,file),'utf8');sql=sql.replace('create extension if not exists pgcrypto;','');try{await db.exec(sql);}catch(error){throw Error(file+': '+error.message);}}assert.equal(files.length,36);});
 await test('R8 additive migrations can be reapplied',async()=>{for(const file of files.filter(n=>/^03[456]_/.test(n)))await db.exec(fs.readFileSync(path.join(root,file),'utf8'));});
 await test('single-transaction installer exactly matches canonical R8 and can be reapplied',async()=>{const {output}=require('./build-installer.cjs');await db.exec(output);assert.equal(Number((await db.query('select max(version) as v from jobkix_schema_versions')).rows[0].v),36);});
 await test('installer transaction rolls every section back if the final operation fails',async()=>{const {output}=require('./build-installer.cjs'),failing=output.replace('\ncommit;\n',()=>"\ninsert into jobkix_schema_versions(version) values(9999);do $$begin raise exception 'FIXTURE_FINAL_INSTALL_FAILURE';end$$;\ncommit;\n");await assert.rejects(db.exec(failing),/FIXTURE_FINAL_INSTALL_FAILURE/);await db.exec('rollback');assert.equal((await db.query('select count(*) as n from jobkix_schema_versions where version=9999')).rows[0].n,0);});
 for(const n of [1,2,3]){await db.query('insert into auth.users values($1,$2,now())',[id(n),'fixture'+n+'@example.invalid']);await db.query("insert into jobkix_accounts(user_id,adult_confirmed_at,account_pathway) values($1,now(),$2)",[id(n),n===2?'hirer':'candidate']);}
 const base={settingId:'nurseries',occupationId:'early-childhood-educator',countryEvidence:'source',applicationUrl:'https://careers.example.edu/apply/123',duties:['Support child development'],requirements:['Early years qualification'],liveIn:'no'};
 await db.query("insert into jobkix_supply_sources(id,name,kind,country,endpoint,approved,enabled,publication_mode,config) values($1,'Fixture school source','api','MA','https://careers.example.edu/jobs',true,true,'full',$2)",[id(10),{officialApplyHosts:['careers.example.edu']}]);
 const add=async(n,normalized=base)=>db.query("insert into jobkix_supply_vacancies(id,source_id,fingerprint,title,company,country,city,canonical_url,description,normalized,quality_score,state,last_seen) values($1,$2,$3,'Early Years Educator','Fixture Nursery','MA','Rabat','https://careers.example.edu/job/123',$4,$5,95,'approved',now())",[id(n),id(10),crypto.createHash('sha256').update(String(n)).digest('hex'),'Sourced early years role supporting children in a nursery setting. '.repeat(4),normalized]);
 await add(20);await add(21,{...base,settingId:null,occupationId:null});await add(22,{...base,settingId:'school-operations',occupationId:'cook'});
 const scalar=async(query,args=[])=>Object.values((await db.query(query,args)).rows[0])[0];
 await test('rich unrelated unclassified offer is blocked despite completeness score95',async()=>{const r=await scalar('select jobkix_supply_r4_assess($1)',[id(21)]);assert.equal(r.eligible,false);assert(r.reasons.includes('CHILD_SECTOR_EVIDENCE_REQUIRED'));});
 await test('nursery educator and contextual school cook are eligible',async()=>{for(const n of [20,22])assert.equal((await scalar('select jobkix_supply_r4_assess($1)',[id(n)])).eligible,true);});
 await test('unpublished occupation cannot pass the SQL eligibility boundary',async()=>{await add(23,{...base,occupationId:'not-published'});assert.equal((await scalar('select jobkix_supply_r4_assess($1)',[id(23)])).eligible,false);});
 await test('unpublishing a canonical setting immediately blocks the SQL publication assessment',async()=>{await db.exec("update jobkix_taxonomy set status='draft' where kind='setting' and key='nurseries'");assert.equal((await scalar('select jobkix_supply_r4_assess($1)',[id(20)])).eligible,false);await db.exec("update jobkix_taxonomy set status='published' where kind='setting' and key='nurseries'");});
 await test('manual classification needs matching original-source review',async()=>{const n={...base,manualOverrides:{settingId:'nurseries',occupationId:'early-childhood-educator'}};assert.equal(await scalar('select jobkix_r8_child_sector($1,$2)',[n,'https://careers.example.edu/job/123']),false);n.nicheReview={settingId:n.settingId,occupationId:n.occupationId,evidenceUrl:'https://careers.example.edu/job/123'};assert.equal(await scalar('select jobkix_r8_child_sector($1,$2)',[n,'https://careers.example.edu/job/123']),true);assert.equal(await scalar('select jobkix_r8_child_sector($1,$2)',[n,'https://careers.example.edu/job/different']),false);});
 const decide=(n,key=crypto.randomUUID(),version=1)=>scalar("select jobkix_supply_r4_decide($1,$2,'published',$3,$4,false)",[id(n),version,id(2),key]);
 await test('publication, visibility, audit and idempotent receipt agree',async()=>{const key=crypto.randomUUID(),r=await decide(20,key);assert.equal(r.ok,true);assert.equal(await scalar('select jobkix_r3_external_visible($1)',[id(20)]),true);assert.equal((await decide(20,key)).replayed,true);assert.equal(Number(await scalar("select count(*) from jobkix_supply_events where vacancy_id=$1 and action='vacancy.published'",[id(20)])),1);});
 await test('invalid niche cannot publish through direct service RPC',async()=>{const r=await decide(21);assert.equal(r.ok,false);assert.equal(r.code,'PUBLICATION_NOT_ELIGIBLE');assert.equal(await scalar('select state from jobkix_supply_vacancies where id=$1',[id(21)]),'approved');});
 await test('source withdrawal immediately removes external public visibility',async()=>{await db.query('update jobkix_supply_sources set enabled=false where id=$1',[id(10)]);assert.equal(await scalar('select jobkix_r3_external_public_vacancy($1)',[id(20)]),null);await db.query('update jobkix_supply_sources set enabled=true where id=$1',[id(10)]);await db.exec("update jobkix_taxonomy set status='draft' where kind='setting' and key='nurseries'");assert.equal(await scalar('select jobkix_r3_external_public_vacancy($1)',[id(20)]),null);await db.exec("update jobkix_taxonomy set status='published' where kind='setting' and key='nurseries'");});
 await test('external projection preserves explicit no, unknown and source observation separately',async()=>{let row=await scalar('select jobkix_r3_external_public_vacancy($1)',[id(20)]);assert.equal(row.liveIn,false);assert(row.sourceObservedAt);await db.query("update jobkix_supply_vacancies set normalized=normalized-'liveIn' where id=$1",[id(20)]);row=await scalar('select jobkix_r3_external_public_vacancy($1)',[id(20)]);assert.equal(row.liveIn,null);});
 await test('audit failure rolls back the publication and its receipt',async()=>{await add(24);await db.exec("create function fail_r8_audit() returns trigger language plpgsql as $$begin raise exception 'SYNTHETIC_AUDIT_FAILURE';end$$;create trigger fail_r8 before insert on jobkix_supply_events for each row execute function fail_r8_audit();");await assert.rejects(decide(24),/SYNTHETIC_AUDIT_FAILURE/);assert.equal(await scalar('select state from jobkix_supply_vacancies where id=$1',[id(24)]),'approved');assert.equal(Number(await scalar('select count(*) from jobkix_supply_r4_receipts where vacancy_id=$1',[id(24)])),0);await db.exec('drop trigger fail_r8 on jobkix_supply_events;drop function fail_r8_audit();');});
 await test('aggregate source rejects arbitrary table/domain input',async()=>{await assert.rejects(scalar('select jobkix_r8_operator_metrics($1,$2,$3)',[id(2),'auth.users','Authorized fixture aggregate verification']),/INVALID_INPUT/);});
 await test('service-only aggregates expose counts, not private records',async()=>{await db.exec('set role service_role');let r;try{r=await scalar('select jobkix_r8_operator_metrics($1,$2,$3)',[id(2),'accounts','Authorized fixture aggregate verification']);}finally{await db.exec('reset role');}assert.equal(r.total,3);assert.equal(r.states.active,3);const encoded=JSON.stringify(r);assert(!encoded.includes('fixture1@'));assert(!encoded.includes('user_id'));});
 await test('public and authenticated roles cannot execute operator metric RPC',async()=>{for(const role of ['anon','authenticated']){await db.exec('set role '+role);try{await assert.rejects(scalar('select jobkix_r8_operator_metrics($1,$2,$3)',[id(2),'accounts','Authorized fixture aggregate verification']),/permission denied/);}finally{await db.exec('reset role');}}});
 await test('candidate summary authenticates and rejects employer pathway',async()=>{await db.exec('set role authenticated');try{await assert.rejects(scalar('select jobkix_r8_candidate_summary()'),/AUTHENTICATION_REQUIRED/);await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id(2)]);await assert.rejects(scalar('select jobkix_r8_candidate_summary()'),/FORBIDDEN/);await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id(1)]);const result=await scalar('select jobkix_r8_candidate_summary()');assert.equal(result.total,0);assert.deepEqual(result.applicationStates,{});}finally{await db.exec('reset role');}});

 await test('candidate summary counts beyond one page and saved card reads only its owner application',async()=>{
  await db.query("insert into jobkix_organizations(id,kind,public_name,country,created_by) values($1,'institution','Fixture Nursery','MA',$2)",[id(100),id(2)]);
  for(let n=0;n<35;n++){
   await db.query("insert into jobkix_vacancies(id,organization_id,title,setting_id,occupation_id,original_locale,country,city,description,work_schedule,contract_type,work_location,created_by) values($1,$2,'Fixture educator','nurseries','early-childhood-educator','en','MA','Rabat','Fixture description','full_time','permanent','on_site',$3)",[id(200+n),id(100),id(2)]);
   await db.query("insert into jobkix_applications(id,vacancy_id,candidate_user_id,organization_id,snapshot,receipt,state) values($1,$2,$3,$4,'{}',$5,$6)",[id(300+n),id(200+n),id(1),id(100),'R8-NATIVE-'+n,n<30?'submitted':'interview']);
  }
  await db.query("insert into jobkix_applications(id,vacancy_id,candidate_user_id,organization_id,snapshot,receipt) values($1,$2,$3,$4,'{}','R8-OTHER-PRIVATE')",[id(400),id(200),id(3),id(100)]);
  await db.query("insert into jobkix_saved_jobs(user_id,vacancy_id,saved) values($1,$2,true)",[id(1),id(200)]);
  await db.query("insert into jobkix_r3_external_saved(user_id,vacancy_id,saved,title_snapshot) values($1,$2,true,'External fixture')",[id(1),id(20)]);
  await db.exec('set role authenticated');try{
   await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id(1)]);
   const r=await scalar('select jobkix_r8_candidate_summary()');assert.equal(r.total,35);assert.deepEqual(r.applicationStates,{submitted:30,interview:5});
   const saved=await scalar("select jobkix_saved_collection('en')"),native=saved.items.find(row=>row.sourceOrigin==='native'),external=saved.items.find(row=>row.sourceOrigin==='external');
   assert.deepEqual(native.application,{id:id(300),state:'submitted'});assert.equal(external.application,null);assert(!JSON.stringify(saved).includes(id(400)));
  }finally{await db.exec('reset role');}
 });
 await test('new onboarding records intent atomically and cannot switch the existing pathway',async()=>{
  await db.exec('begin');try{
   await db.exec("create or replace function jobkix_account_terms(p_locale text) returns jsonb language sql stable security definer as $$select jsonb_build_object('revision','fixture-r8','terms','{}'::jsonb,'privacy','{}'::jsonb)$$;");
   await db.query('insert into auth.users values($1,$2,now())',[id(4),'new-fixture@example.invalid']);await db.query("select set_config('request.jwt.claim.sub',$1,true)",[id(4)]);
   const payload={adultConfirmed:true,accepted:true,locale:'en',timezone:'Africa/Casablanca',consentRevision:'fixture-r8',intent:'candidate',displayName:'Fixture Candidate',country:'MA'},key=crypto.randomUUID();
   const r=await scalar("select jobkix_command('account.initialize',$1,0,$2)",[payload,key]);assert(r);assert.equal(await scalar('select account_pathway from jobkix_accounts where user_id=$1',[id(4)]),'candidate');
   assert.equal((await scalar("select jobkix_command('account.initialize',$1,0,$2)",[payload,key])).replayed,true);
   await db.exec('savepoint before_switch');await assert.rejects(scalar("select jobkix_command('account.initialize',$1,0,$2)",[{...payload,intent:'hirer'},crypto.randomUUID()]),/FORBIDDEN/);await db.exec('rollback to savepoint before_switch');
   assert.equal(await scalar('select account_pathway from jobkix_accounts where user_id=$1',[id(4)]),'candidate');
  }finally{await db.exec('rollback');}
 });
 await test('legacy unassigned accounts are preserved and cannot self-assign a new pathway',async()=>{
  await db.exec('begin');try{
   await db.exec("create or replace function jobkix_account_terms(p_locale text) returns jsonb language sql stable security definer as $$select jsonb_build_object('revision','fixture-r8','terms','{}'::jsonb,'privacy','{}'::jsonb)$$;");
   await db.query('insert into auth.users values($1,$2,now())',[id(4),'legacy-fixture@example.invalid']);await db.query('insert into jobkix_accounts(user_id,adult_confirmed_at) values($1,now())',[id(4)]);await db.query("select set_config('request.jwt.claim.sub',$1,true)",[id(4)]);
   await db.exec('savepoint before_assign');await assert.rejects(scalar("select jobkix_command('account.initialize',$1,0,$2)",[{adultConfirmed:true,accepted:true,locale:'en',timezone:'Africa/Casablanca',consentRevision:'fixture-r8',intent:'hirer',displayName:'Legacy fixture'},crypto.randomUUID()]),/FORBIDDEN/);await db.exec('rollback to savepoint before_assign');
   assert.equal(await scalar('select account_pathway from jobkix_accounts where user_id=$1',[id(4)]),null);
  }finally{await db.exec('rollback');}
 });
 console.log('JOBKIX_R8_SQL_CHECKS='+checks);
 }finally{await db.close();}
})().catch(error=>{console.error(error.stack||error);process.exitCode=1;});
