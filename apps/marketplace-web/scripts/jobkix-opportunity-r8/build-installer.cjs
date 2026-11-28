'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const app=path.resolve(__dirname,'../..'),migrations=path.join(app,'angelcare-marketplace/jobkix/migrations'),target=path.join(app,'docs/jobkix/INSTALL_JOBKIX_OPPORTUNITY_R8.sql');
const files=['034_opportunity_experience_r8.sql','035_operational_read_models_r8.sql','036_account_pathway_alignment_r8.sql'];
const sections=files.map(name=>{const text=fs.readFileSync(path.join(migrations,name),'utf8'),sha=crypto.createHash('sha256').update(text).digest('hex');if((text.match(/^begin;$/gm)||[]).length!==1||(text.match(/^commit;$/gm)||[]).length!==1)throw Error('TRANSACTION_SHAPE '+name);return '-- SOURCE: '+name+'\n-- SHA256: '+sha+'\n'+text.replace(/^begin;\n/m,'').replace(/^commit;\n?/m,'');});
const output=`-- JOBKIX Opportunity R8: the two approved contracts, one reviewed installation.
-- Generated from canonical migrations 034–036; do not edit this generated file.
-- Requires installed JOBKIX 001–033. Never run 029_rollback_REVIEW_ONLY.sql.
-- Additive: no record deletion, bulk reclassification or account pathway backfill.
-- Visibility intentionally excludes external offers lacking approved child-sector classification.
-- Run after taking a verified database backup, before deploying the matching Marketplace image.
begin;
set local lock_timeout='5s';
set local statement_timeout='120s';
do $$ begin
 if to_regclass('public.jobkix_schema_versions') is null then raise exception 'JOBKIX_PREREQUISITES_MISSING';end if;
 -- Supply 030–033 historically did not insert numbered schema checkpoints. Verify actual R4 capabilities.
 if to_regclass('public.jobkix_supply_r4_receipts') is null or to_regprocedure('public.jobkix_supply_r4_assess(uuid)') is null then raise exception 'JOBKIX_REQUIRES_ATOMIC_SUPPLY_R4';end if;
 if to_regprocedure('public.jobkix_supply_r4_decide(uuid,integer,text,text,uuid,boolean)') is null then raise exception 'JOBKIX_ATOMIC_PUBLICATION_PREREQUISITE_MISSING';end if;
end $$;
${sections.join('\n\n')}
commit;
select 'JOBKIX_OPPORTUNITY_R8_INSTALLED' as status,version,installed_at from public.jobkix_schema_versions where version between 34 and 36 order by version;
`;
if(require.main===module){if(process.argv.includes('--check')){if(!fs.existsSync(target)||fs.readFileSync(target,'utf8')!==output)throw Error('INSTALLER_STALE');console.log('JOBKIX_R8_INSTALLER_PARITY=PASS');}else{fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,output);console.log('JOBKIX_R8_INSTALLER_WRITTEN');}}
module.exports={target,output};
