const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { createDatabase, id } = require('./local-database.cjs');

test('R30 publishes once and exposes the same canonical decision anonymously', async t => {
 const { db, execute } = await createDatabase();
 t.after(() => db.close());
 const migration = readFileSync(join(__dirname,'../../angelcare-marketplace/jobkix/migrations/101_commercial_publication_r30.sql'), 'utf8');
 await db.exec(migration);
 const actor = id(900);
 const service = (name, args) => execute('service_role', null, name, args);
 const anonymous = (name, args) => execute('anon', null, name, args);
 const source = async (mode, config = {}) => {
  const sourceId = randomUUID();
  await db.query(`insert into jobkix_supply_sources(id,name,kind,country,endpoint,approved,enabled,publication_mode,config)
   values ($1,'R30 fixture','api','MA','https://fixture.edu/feed',true,true,$2,$3)`, [sourceId, mode, config]);
  return sourceId;
 };
 const vacancy = async (sourceId, normalized = {}, title = 'R30 Montessori guide') => {
  const vacancyId = randomUUID();
  await db.query(`insert into jobkix_supply_vacancies(id,source_id,fingerprint,title,company,country,city,canonical_url,
   description,salary_text,normalized,state,quality_score)
   values ($1,$2,$1::uuid::text,$3,'R30 fixture school','MA','Rabat','https://fixture.edu/jobs/1',
    'PRIVATE SOURCE COPY','PRIVATE SALARY',$4,'new',25)`, [vacancyId, sourceId, title, {countryEvidence:'source',...normalized}]);
  return vacancyId;
 };
 const direct = (vacancyId, version = 1, key = randomUUID(), extra = {}) => service('jobkix_robot_approve_publish',{
  p_id:vacancyId,p_version:version,p_actor:actor,p_key:key,...extra,
 });
 const legacy = (vacancyId, action, version = 1) => service('jobkix_supply_r4_decide',{
  p_id:vacancyId,p_version:version,p_action:action,p_actor:actor,p_key:randomUUID(),p_automatic:false,
 });
 const detail = vacancyId => anonymous('jobkix_r3_external_public_vacancy',{p_vacancy:vacancyId});
 const search = q => anonymous('jobkix_search',{p_filters:{q,page:1,pageSize:24}});

 const metadata = await source('metadata');
 const item = await vacancy(metadata,{applicationUrl:'https://jobs.lever.co/school/one',region:'PRIVATE REGION',overseasApplicants:'yes'});
 const key = randomUUID();
 assert.equal(await detail(item),null);
 const result = await direct(item,0,key);
 assert.equal(result.state,'published');
 assert.equal(result.refreshedVersion,true);
 assert.equal((await direct(item,0,key)).replayed,true);
 const publicItem = await detail(item);
 assert.equal(publicItem.description,'');
 assert.equal(publicItem.salaryText,'');
 assert.equal(publicItem.region,null);
 assert.equal(publicItem.externalApplyUrl,null);
 assert.equal(publicItem.originalSourceUrl,'https://fixture.edu/jobs/1');
 assert.ok((await search('Montessori')).items.some(row=>row.id===item));
 assert.ok(!(await search('PRIVATE SOURCE COPY')).items.some(row=>row.id===item));
 assert.ok((await anonymous('jobkix_public_geography',{})).countries.some(row=>row.code==='MA'&&row.opportunityCount===1));
 assert.ok((await anonymous('jobkix_sitemap_page',{p_page:1})).items.some(row=>row.path==='/jobkix/fr/jobs/'+item));
 assert.ok((await service('jobkix_r30_external_list',{p_country:'MA',p_limit:10})).some(row=>row.id===item));
 await assert.rejects(anonymous('jobkix_robot_approve_publish',{p_id:item,p_version:1,p_actor:actor,p_key:key}),/permission denied/);

 const full = await source('full');
 const api = await vacancy(full,{applicationUrl:'https://jobs.lever.co/school/one'});
 assert.equal((await legacy(api,'published')).state,'published');
 assert.equal((await detail(api)).externalApplyUrl,'https://jobs.lever.co/school/one');
 const bogusApply = await vacancy(full,{applicationUrl:'https://jobs.lever.co.evil.edu/school/one'});
 assert.equal((await direct(bogusApply)).state,'published');
 assert.equal((await detail(bogusApply)).externalApplyUrl,null);
 const unrelated = await vacancy(full,{},'Senior Petroleum Engineer');
 assert.ok((await direct(unrelated)).assessment.reasons.includes('CHILD_SECTOR_EVIDENCE_REQUIRED'));
 const expired = await vacancy(full,{expiresAt:'2000-01-01T00:00:00.000Z'});
 assert.ok((await direct(expired)).assessment.reasons.includes('EXPIRED_VACANCY'));
 const privateSource = await source('none');
 const privateVacancy = await vacancy(privateSource);
 assert.ok((await direct(privateVacancy)).assessment.reasons.includes('PUBLICATION_RIGHTS_REQUIRED'));

 const bulk = await vacancy(full);
 const job = await service('jobkix_commercial_job_start_r24',{
  p_actor:actor,p_key:randomUUID(),p_action:'publish',p_payload:{confirmed:true},p_filter:{},
  p_items:[{id:bulk,version:1}],
 });
 await db.query('update jobkix_supply_vacancies set version=2 where id=$1',[bulk]);
 const [{claim_token}] = (await db.query('select * from jobkix_commercial_job_claim_r24(8)')).rows;
 const finished = await service('jobkix_commercial_job_finish_r24',{
  p_job:job.id,p_vacancy:bulk,p_token:claim_token,
 });
 assert.equal(finished.state,'done');
 assert.equal(finished.result.refreshedVersion,true);
 assert.ok(await detail(bulk));

 const proposal = randomUUID(), candidate = (await db.query('select * from jobkix_supply_vacancies where id=$1',[api])).rows[0];
 await db.query(`insert into jobkix_robot_proposals(id,vacancy_id,content_hash,payload) values($1,$2,'proposal-r30',$3)`,
  [proposal,api,{...candidate,title:'Senior Petroleum Engineer'}]);
 const proposed = await direct(api,candidate.version,randomUUID(),{p_proposal:proposal,p_proposal_version:1});
 assert.ok(proposed.assessment.reasons.includes('CHILD_SECTOR_EVIDENCE_REQUIRED'));
 assert.equal((await detail(api)).title,candidate.title);
 assert.equal((await legacy(api,'withdrawn',candidate.version)).state,'withdrawn');
 assert.equal(await detail(api),null);

 const confirmed = await vacancy(full,{countryEvidence:'source_default'});
 await service('jobkix_commercial_confirm_r24',{
  p_id:confirmed,p_version:1,p_actor:actor,p_field:'country',p_value:'FR',
  p_evidence:'https://fixture.edu/jobs/1',p_remember:false,
 });
 await db.query(`update jobkix_supply_vacancies set last_seen=last_seen+interval '1 minute',country='MA',
  normalized='{"countryEvidence":"source_default"}' where id=$1`,[confirmed]);
 assert.equal((await direct(confirmed)).state,'published');
 assert.equal((await detail(confirmed)).country,'FR');

 const stale = await vacancy(full);
 await db.query("update jobkix_supply_vacancies set last_seen=now()-interval '90 days' where id=$1",[stale]);
 assert.ok((await direct(stale)).assessment.reasons.includes('SOURCE_OBSERVATION_STALE'));
 await db.query("update jobkix_supply_sources set config=config||jsonb_build_object('publicationFreshnessDays',120) where id=$1",[full]);
 assert.equal((await direct(stale)).state,'published');
 await db.query("update jobkix_supply_sources set publication_mode='none' where id=$1",[metadata]);
 assert.equal(await detail(item),null);
 assert.ok(!(await search('Montessori')).items.some(row=>row.id===item));
});
