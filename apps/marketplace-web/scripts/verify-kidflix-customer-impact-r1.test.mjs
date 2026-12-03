import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseDelimited,matrixToRows,inferMapping,mappedRows,AUDIENCE_FIELDS,csvText} from '../angelcare-marketplace/digital-customer-experience/impact/import.ts';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('CSV, TSV, quoting, mapping and formula-safe export',()=>{const rows=matrixToRows(parseDelimited('key;views;source\r\n"demo-key";981;"source;one"'));const m=inferMapping(Object.keys(rows[0]),AUDIENCE_FIELDS);const result=mappedRows(rows,m,{metric:'views'});assert.equal(result[0].experience_key,'demo-key');assert.equal(result[0].count,'981');assert.equal(result[0].source,'source;one');assert.equal(result[0].metric,'views');assert.match(csvText([{key:'=1+1'}],['key']),/'=1\+1/);assert.throws(()=>matrixToRows([['a','a'],['1','2']]));});
test('scope, transaction, immutable mapping and no native writes',()=>{const sql=read('angelcare-marketplace/digital-customer-experience/database/28_KIDFLIX_CUSTOMER_IMPACT_360_R1.sql');assert.match(sql,/begin;/);assert.match(sql,/commit;/);assert.match(sql,/tenant_id is not distinct from p_tenant/);assert.match(sql,/pg_advisory_xact_lock/);assert.match(sql,/KI_DUPLICATE_OR_OVERLAP/);assert.match(sql,/KI_TARGET_STALE/);assert.match(sql,/KI_STALE_DOSSIER/);assert.doesNotMatch(sql,/(insert into|update|delete from|truncate)\s+(public\.)?ac_dce_activity_v2/i);assert.doesNotMatch(sql,/(insert into|update|delete from|truncate)\s+(public\.)?ac_kidflix_love_totals/i);assert.match(sql,/revoke all on function/);});
test('registered workspace, protected direct API and labeled simulation',()=>{assert.match(read('angelcare-marketplace/digital-customer-experience/registry.ts'),/key:"customer-impact"/);assert.match(read('angelcare-marketplace/digital-customer-experience/components/Workspace.tsx'),/body = <CustomerImpact/);const api=read('app/api/angelcare-marketplace/admin/digital-customer-experience/customer-impact/route.ts');assert.match(api,/assertAdminLoginSameOrigin/);assert.match(api,/marketplace.digital_experience.manage/);assert.match(api,/p_tenant:c.tenantId/);const ui=read('angelcare-marketplace/digital-customer-experience/components/CustomerImpact.tsx');assert.match(ui,/Exécuter directement/);assert.match(ui,/DONNÉES FICTIVES/);assert.match(ui,/Retirer \/ inverser/);});


test('R2 date parsing and locale overlap preserve source identity and native metrics',()=>{
 const sql=read('angelcare-marketplace/digital-customer-experience/database/29_KIDFLIX_CUSTOMER_IMPACT_360_R2.sql');
 assert.equal(sql.split('^[0-9]{4}-[0-9]{2}-[0-9]{2}').length-1,2);
 assert.ok(sql.includes("h.language=lang or h.language='all' or lang='all'"));
 assert.ok(sql.includes("x->>'language'=lang or x->>'language'='all' or lang='all'"));
 assert.ok(sql.includes("h.language=row_data->>'language' or h.language='all' or row_data->>'language'='all'"));
 for(const marker of ['h.source_id=sid',"x->>'source_id'=sid","h.source_id=row_data->>'source_id'",'KI_SOURCE_ATTESTATION_REQUIRED','KI_TARGET_STALE','KI_STALE_DOSSIER','pg_advisory_xact_lock','KI_PERIOD_INVALID_ROW_','KI_DUPLICATE_OR_OVERLAP'])assert.ok(sql.includes(marker),marker);
 assert.doesNotMatch(sql,/(insert into|update|delete from|truncate)\s+(public\.)?ac_dce_activity_v2/i);
 assert.doesNotMatch(sql,/(insert into|update|delete from|truncate)\s+(public\.)?ac_kidflix_love_totals/i);
 const verification=read('angelcare-marketplace/digital-customer-experience/database/30_VERIFY_KIDFLIX_CUSTOMER_IMPACT_360_R2.sql');
 assert.ok(verification.trim().endsWith('rollback;'));
 assert.ok(verification.includes('KIDFLIX_IMPACT_R2_MULTILINGUAL_ROLLBACK_TEST=PASS'));
});

test('R3 historical source reference enforced by backend and audited atomically',()=>{
 const sql=read('angelcare-marketplace/digital-customer-experience/database/31_KIDFLIX_IMPACT_VERIFICATION_GATE_R3.sql');
 const ui=read('angelcare-marketplace/digital-customer-experience/components/CustomerImpact.tsx');
 assert.match(sql,/KI_VERIFICATION_REFERENCE_REQUIRED/);
 assert.match(sql,/source_attestation/);
 assert.match(sql,/nativeReconciliation','pending'/);
 assert.match(ui,/verificationRef:verificationRef.trim/);
 assert.match(ui,/Référence de vérification/);
 assert.doesNotMatch(sql,/create or replace function public\.ac_kidflix_(love\(|public_engagement_v1\()/i);
});

test('R4 source governance, retrospective recovery and non-additive comparisons',()=>{const sql=read('angelcare-marketplace/digital-customer-experience/database/33_KIDFLIX_IMPACT_SOURCE_GOVERNANCE_R4.sql');const ui=read('angelcare-marketplace/digital-customer-experience/components/CustomerImpact.tsx');const api=read('app/api/angelcare-marketplace/admin/digital-customer-experience/customer-impact/route.ts');for(const x of ['KI_ESTIMATE_CANNOT_BE_MEASURED','KI_REFERENCE_MISMATCH','source_recovery','native_count_match_not_additive','public_counter_addition','publicCountersUnchanged','KI_VERIFICATION_REFERENCE_REQUIRED'])assert.ok(sql.includes(x),x);assert.match(api,/register_source/);assert.match(ui,/Rapprocher le dossier existant/);assert.match(ui,/ESTIMATIONS · APERÇU PRIVÉ/);assert.doesNotMatch(sql,/(insert into|update|delete from|truncate)\s+(public\.)?ac_dce_activity_v2/i);assert.doesNotMatch(sql,/(insert into|update|delete from|truncate)\s+(public\.)?ac_kidflix_love_totals/i);assert.ok(read('angelcare-marketplace/digital-customer-experience/database/34_VERIFY_KIDFLIX_IMPACT_SOURCE_GOVERNANCE_R4.sql').trim().endsWith('rollback;'));});

test('R5 estimate publication preserves native measurement and has explicit disclosure',()=>{
 const sql=read('angelcare-marketplace/digital-customer-experience/database/35_KIDFLIX_IMPACT_ESTIMATE_PROJECTION_R5.sql');
 const api=read('app/api/angelcare-marketplace/admin/digital-customer-experience/customer-impact/route.ts');
 const card=read('angelcare-marketplace/kidflix/card360/KidFlixExperienceCard360.tsx');
 for(const marker of ['KI_VERIFICATION_REFERENCE_REQUIRED','KI_STALE_DOSSIER','KI_ESTIMATE_PERIOD_OVERLAP','KI_ESTIMATE_ALREADY_PUBLISHED','estimate_withdrawal','allocated_estimates_not_measured'])assert.ok(sql.includes(marker),marker);
 assert.match(api,/ac_kidflix_impact_command_r5/);
 assert.match(card,/Est\. allocation/);
 assert.match(card,/data-kidflix-estimate/);
 assert.doesNotMatch(sql,/(insert into|update|delete from|truncate)\s+(public\.)?ac_(dce_activity_v2|kidflix_love_totals|kidflix_love_members)/i);
 assert.doesNotMatch(sql,/create or replace function public\.ac_kidflix_(love\(|public_engagement_v1\()/i);
 assert.ok(read('angelcare-marketplace/digital-customer-experience/database/36_VERIFY_KIDFLIX_IMPACT_ESTIMATE_PROJECTION_R5.sql').trim().endsWith('rollback;'));
});
test('R5 estimate arithmetic preserves native threshold and requires allocated basis',async()=>{
 const {composeEstimatedTotal,readEngagement}=await import('../angelcare-marketplace/kidflix/engagement-estimates.ts');
 assert.deepEqual(composeEstimatedTotal(12,100),{total:112,estimated:true});
 assert.deepEqual(composeEstimatedTotal(8,30),{total:38,estimated:true});
 assert.deepEqual(composeEstimatedTotal(null,100,true),{total:100,estimated:true});
 assert.deepEqual(composeEstimatedTotal(null,30),{total:null,estimated:false});
 assert.deepEqual(composeEstimatedTotal(12,0),{total:12,estimated:false});
 assert.equal(readEngagement({available:true,threshold:5,views:12,estimates:{basis:'synthetic',estimatedViews:99,estimatedLikes:33}}).estimatedViews,0);
 assert.equal(readEngagement({available:true,threshold:5,views:12,estimates:{basis:'allocated_estimates_not_measured',estimatedViews:99,estimatedLikes:33}}).estimatedLikes,33);
});
