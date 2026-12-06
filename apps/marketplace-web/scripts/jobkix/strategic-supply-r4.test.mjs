import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {withManualEnrichment,mergeEnrichment,officialApplyUrl} from '../../angelcare-marketplace/jobkix/supply/native-gate.ts';
const source={approved:true,enabled:true,archived_at:null,publication_mode:'full',config:{officialApplyHosts:['careers.example.edu']}};
const vacancy={title:'Early Childhood Teacher',company:'Verified Education Organization',country:'US',canonical_url:'https://careers.example.edu/job/123',description:'A'.repeat(130),quality_score:85,last_seen:'2026-11-15T11:00:00Z',normalized:{settingId:'nurseries',occupationId:'early-childhood-educator',countryEvidence:'source',applicationUrl:'https://careers.example.edu/apply/123',duties:['Provide classroom instruction'],requirements:[],expiresAt:null}};
test('Official application host is exact, never a suffix match',()=>{assert.equal(officialApplyUrl('https://careers.example.edu/apply/123',source.config),'https://careers.example.edu/apply/123');assert.equal(officialApplyUrl('https://evil-careers.example.edu/apply/123',source.config),null)});
test('Evidence-backed editorial duties survive source refresh',()=>{const patched=withManualEnrichment({duties:[],requirements:[],settingId:null},{settingId:'schools',duties:'Documented instruction\nClassroom supervision',requirements:'Teaching qualification',evidenceUrl:vacancy.canonical_url,editorialVerified:true});assert.deepEqual(patched.duties,['Documented instruction','Classroom supervision']);const updated=mergeEnrichment({duties:[],requirements:[],settingId:'other'},patched,false,vacancy.canonical_url);assert.deepEqual(updated.duties,patched.duties);assert.equal(updated.settingId,'schools')});
test('SQL migration uses an atomic audit and visibility gate',()=>{const sql=readFileSync(fileURLToPath(new URL('../../angelcare-marketplace/jobkix/migrations/033_strategic_supply_r4_atomic_publication.sql',import.meta.url)),'utf8');assert.match(sql,/create or replace function public\.jobkix_supply_r4_decide/);assert.match(sql,/for update/);assert.match(sql,/create or replace function public\.jobkix_supply_r4_enrich/);assert.match(sql,/insert into public\.jobkix_supply_events/);assert.match(sql,/jobkix_r3_external_visible/);assert.doesNotMatch(sql,/truncate table|drop table|delete from public\.jobkix_vacancies/i)});

test('Manual editorial content cannot survive a changed source identity',()=>{
 const patched=withManualEnrichment({duties:[],requirements:[]},{duties:'Documented duty',requirements:'',evidenceUrl:vacancy.canonical_url,editorialVerified:true});
 const migrated=mergeEnrichment({duties:[],requirements:[]},patched,false,'https://careers.example.edu/job/another');
 assert.deepEqual(migrated.duties,[]);
});
