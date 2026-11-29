-- JobKix Supply Robot R1 · apply as postgres / supabase_admin
-- Single transaction; existing data is preserved. Requires canonical JobKix through R4.
begin;
do $$begin if to_regprocedure('public.jobkix_supply_r4_decide(uuid,integer,text,text,uuid,boolean)') is null then raise exception 'JOBKIX_SUPPLY_R4_PREREQUISITE_REQUIRED';end if;end$$;

-- CANONICAL: 034_opportunity_experience_r8.sql
-- JOBKIX R8: approved opportunity experience; additive publication correctness.
-- Prerequisites: canonical 001–033 (never execute *_rollback_* files).
-- Does not rewrite offers, source configuration, applications or employer identities.
-- Public external offers with missing/invalid niche classification become unavailable until reviewed.
-- Existing R4 row locks, idempotency receipts and audit transactions remain authoritative.

do $$ begin
 if to_regprocedure('public.jobkix_supply_r4_assess(uuid)') is null or to_regprocedure('public.jobkix_r3_external_visible(uuid)') is null then
  raise exception 'JOBKIX_R8_PREREQUISITES_MISSING';end if;
end $$;

create or replace function public.jobkix_r8_child_sector(p_normalized jsonb,p_canonical text)
returns boolean language sql stable security definer set search_path=pg_catalog,public as $$
 select coalesce(
  exists(select 1 from public.jobkix_taxonomy t where t.kind='setting' and t.key=p_normalized->>'settingId' and t.status='published'
   and t.key=any(array['households','nurseries','preschool','primary-schools','secondary-colleges','international-schools','public-education','pediatrics','maternity-neonatal','therapy-development','hospitality','camps-sports','ngo-child-welfare','school-operations','digital-learning','public-specialist']))
  and exists(select 1 from public.jobkix_taxonomy t where t.kind='occupation' and t.key=p_normalized->>'occupationId' and t.status='published')
  and (not(coalesce(p_normalized->'manualOverrides','{}'::jsonb)?'settingId' or coalesce(p_normalized->'manualOverrides','{}'::jsonb)?'occupationId')
   or (p_normalized->'nicheReview'->>'settingId'=p_normalized->>'settingId'
    and p_normalized->'nicheReview'->>'occupationId'=p_normalized->>'occupationId'
    and p_normalized->'nicheReview'->>'evidenceUrl'=p_canonical
    and public.jobkix_r3_https_url(p_canonical))),false)
$$;
revoke all on function public.jobkix_r8_child_sector(jsonb,text) from public,anon,authenticated;
grant execute on function public.jobkix_r8_child_sector(jsonb,text) to service_role;

create or replace function public.jobkix_r3_external_visible(p_vacancy uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,public as $$
 select exists(
  select 1 from public.jobkix_supply_vacancies v
  join public.jobkix_supply_sources s on s.id=v.source_id
  where v.id=p_vacancy and public.jobkix_r8_child_sector(v.normalized,v.canonical_url) and v.state='published' and s.enabled and s.approved
   and s.archived_at is null and s.publication_mode='full'
   and v.quality_score>=80 and v.published_at is not null
   and v.last_seen >= now()-interval '60 days' and v.last_seen<=now()+interval '5 minutes'
   and length(trim(v.title))>=3 and length(trim(v.company))>=2
   and v.country ~ '^[A-Z]{2}$'
   and v.normalized->>'countryEvidence'='source'
   and public.jobkix_r3_https_url(v.canonical_url)
   and public.jobkix_r3_verified_apply_url(v.normalized->>'applicationUrl',s.config->'officialApplyHosts')
   and not exists(select 1 from public.jobkix_vacancies native where native.id=v.id)
   and length(trim(v.description))>=120
   and (jsonb_array_length(case when jsonb_typeof(v.normalized->'duties')='array' then v.normalized->'duties' else '[]'::jsonb end)>0
      or jsonb_array_length(case when jsonb_typeof(v.normalized->'requirements')='array' then v.normalized->'requirements' else '[]'::jsonb end)>0)
   -- Normalized expiration dates are validated UTC timestamps. Bad dates are not admitted.
   and (case when nullif(v.normalized->>'expiresAt','') is null then true
        when v.normalized->>'expiresAt' ~ '^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]\.[0-9]{3}Z$'
        then v.normalized->>'expiresAt' > to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
        else false end)
 )
$$;
create or replace function public.jobkix_supply_r4_assess(p_id uuid)
returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,public as $$
declare
 v public.jobkix_supply_vacancies;
 s public.jobkix_supply_sources;
 n jsonb;
 reasons text[] := array[]::text[];
 duties jsonb;
 requirements jsonb;
begin
 select * into v from public.jobkix_supply_vacancies where id=p_id;
 if not found then return jsonb_build_object('id',p_id,'eligible',false,'reasons',jsonb_build_array('VACANCY_NOT_FOUND')); end if;
 select * into s from public.jobkix_supply_sources where id=v.source_id;
 n:=coalesce(v.normalized,'{}'::jsonb);
 if not public.jobkix_r8_child_sector(n,v.canonical_url) then reasons:=array_append(reasons,'CHILD_SECTOR_EVIDENCE_REQUIRED');end if;
 if not found or s.approved is distinct from true or s.enabled is distinct from true or s.archived_at is not null then
  reasons:=array_append(reasons,'SOURCE_DISABLED_OR_UNAPPROVED');
 end if;
 if s.publication_mode is distinct from 'full' then
  reasons:=array_append(reasons,'FULL_REPUBLICATION_RIGHTS_REQUIRED');
 end if;
 if length(btrim(coalesce(v.title,'')))<3 or length(btrim(coalesce(v.company,'')))<2 then
  reasons:=array_append(reasons,'IDENTITY_INCOMPLETE');
 end if;
 if v.country !~ '^[A-Z]{2}$' or n->>'countryEvidence' is distinct from 'source' then
  reasons:=array_append(reasons,'SOURCE_COUNTRY_REQUIRED');
 end if;
 if not public.jobkix_r3_https_url(v.canonical_url) then
  reasons:=array_append(reasons,'ORIGINAL_URL_INVALID');
 end if;
 if not public.jobkix_r3_verified_apply_url(n->>'applicationUrl',s.config->'officialApplyHosts') then
  reasons:=array_append(reasons,'OFFICIAL_APPLY_HOST_NOT_APPROVED');
 end if;
 if length(btrim(coalesce(v.description,'')))<120 then
  reasons:=array_append(reasons,'RICH_DESCRIPTION_REQUIRED');
 end if;
 duties:=case when jsonb_typeof(n->'duties')='array' then n->'duties' else '[]'::jsonb end;
 requirements:=case when jsonb_typeof(n->'requirements')='array' then n->'requirements' else '[]'::jsonb end;
 if not exists(select 1 from jsonb_array_elements_text(duties) x where btrim(x.value)<>'')
   and not exists(select 1 from jsonb_array_elements_text(requirements) x where btrim(x.value)<>'') then
  reasons:=array_append(reasons,'DUTIES_OR_REQUIREMENTS_REQUIRED');
 end if;
 if v.quality_score<80 then reasons:=array_append(reasons,'QUALITY_BELOW_80'); end if;
 if v.last_seen>now()+interval '5 minutes' or v.last_seen<now()-interval '60 days' then
  reasons:=array_append(reasons,'SOURCE_OBSERVATION_STALE');
 end if;
 if nullif(n->>'expiresAt','') is not null then
  if n->>'expiresAt' !~ '^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]\.[0-9]{3}Z$'
    or n->>'expiresAt'<=to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') then
   reasons:=array_append(reasons,'EXPIRED_VACANCY');
  end if;
 end if;
 if exists(select 1 from public.jobkix_vacancies native where native.id=v.id) then
  reasons:=array_append(reasons,'NATIVE_ID_COLLISION');
 end if;
 return jsonb_build_object('id',v.id,'state',v.state,'version',v.version,
  'qualityScore',v.quality_score,'eligible',cardinality(reasons)=0,'reasons',to_jsonb(reasons));
end $$;
create or replace function public.jobkix_r3_external_public_vacancy(p_vacancy uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public as $$
declare v public.jobkix_supply_vacancies;s public.jobkix_supply_sources;
 n jsonb;rights_full boolean;pay jsonb;begin
 if not public.jobkix_r3_external_visible(p_vacancy) then return null;end if;
 select * into v from public.jobkix_supply_vacancies where id=p_vacancy;
 select * into s from public.jobkix_supply_sources where id=v.source_id;
 n:=v.normalized;rights_full:=s.publication_mode='full';
 pay:=case when jsonb_typeof(n->'compensation')='object' then n->'compensation' else null end;
 return jsonb_build_object(
  'id',v.id,'version',v.version,'state','published','title',v.title,
  'sourceOrigin','external','jobkixSponsored',true,'sponsoredBy','JOBKIX',
  'externalApplyUrl',n->>'applicationUrl','originalSourceUrl',v.canonical_url,
  'originalSourceName',s.name,'sourceRightsMode',s.publication_mode,
  'organizationId',null,'employerName',v.company,'employerKind','external',
  'country',v.country,'region',n->>'region','city',v.city,
  'settingId',case when exists(select 1 from public.jobkix_taxonomy t where t.kind='setting' and t.key=n->>'settingId' and t.status='published') then n->>'settingId' else null end,
  'occupationId',case when exists(select 1 from public.jobkix_taxonomy t where t.kind='occupation' and t.key=n->>'occupationId' and t.status='published') then n->>'occupationId' else null end,
  'originalLocale',n->>'originalLocale',
  'description',case when rights_full then v.description else '' end,
  'duties',case when rights_full and jsonb_typeof(n->'duties')='array' then n->'duties' else '[]'::jsonb end,
  'requirements',case when rights_full and jsonb_typeof(n->'requirements')='array' then n->'requirements' else '[]'::jsonb end,
  'benefits',case when rights_full and jsonb_typeof(n->'benefits')='array' then n->'benefits' else '[]'::jsonb end,
  'languages',case when jsonb_typeof(n->'languages')='array' then n->'languages' else '[]'::jsonb end,
  'ageCohorts',case when jsonb_typeof(n->'ageCohorts')='array' then n->'ageCohorts' else '[]'::jsonb end,
  'workSchedule',n->>'workSchedule','contractType',n->>'contractType','workLocation',n->>'workLocation',
  'liveIn',case when n->>'liveIn'='yes' then true when n->>'liveIn'='no' then false else null end,
  'hoursPerWeek',case when jsonb_typeof(n->'hoursPerWeek')='number' then (n->>'hoursPerWeek')::numeric else null end,
  'compensation',pay,'salaryText',v.salary_text,
  'overseasApplicants',coalesce(n->>'overseasApplicants','unknown'),
  'sponsorship',coalesce(n->>'sponsorship','unknown'),
  'relocation',coalesce(n->>'relocation','unknown'),
  'requiredDocument',false,'questions','[]'::jsonb,
  'sourceObservedAt',v.last_seen,'publishedAt',v.published_at,'expiresAt',n->>'expiresAt','updatedAt',v.updated_at,
  'identityReview',null
 );
end $$;
create or replace function public.jobkix_supply_r4_enrich(
 p_id uuid,p_version integer,p_actor text,p_normalized jsonb,p_notes text,
 p_quality integer,p_evidence text default null
) returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare v public.jobkix_supply_vacancies;
begin
 if p_id is null or p_version is null or nullif(btrim(p_actor),'') is null
  or p_normalized is null or jsonb_typeof(p_normalized)<>'object'
  or p_quality not between 0 and 100 then
  return jsonb_build_object('ok',false,'code','INVALID_INPUT');
 end if;
 select * into v from public.jobkix_supply_vacancies where id=p_id for update;
 if not found then return jsonb_build_object('ok',false,'code','NOT_FOUND'); end if;
 if v.version<>p_version then return jsonb_build_object('ok',false,'code','VERSION_CONFLICT','actualVersion',v.version); end if;
 if v.state in ('published','withdrawn') then return jsonb_build_object('ok',false,'code','INVALID_TRANSITION'); end if;
 if (p_normalized->>'countryEvidence') is distinct from (v.normalized->>'countryEvidence')
  or (p_normalized->>'applicationUrl') is distinct from (v.normalized->>'applicationUrl')
  or (p_normalized->>'expiresAt') is distinct from (v.normalized->>'expiresAt') then
  return jsonb_build_object('ok',false,'code','PROVENANCE_FIELD_IMMUTABLE');
 end if;
 if p_evidence is not null and p_evidence is distinct from v.canonical_url then
  return jsonb_build_object('ok',false,'code','EDITORIAL_SOURCE_EVIDENCE_REQUIRED');
 end if;
 if p_normalized->'nicheReview' is distinct from v.normalized->'nicheReview' and p_normalized?'nicheReview' then
  if p_evidence is distinct from v.canonical_url or
   p_normalized->'nicheReview'->>'evidenceUrl' is distinct from v.canonical_url or
   p_normalized->'nicheReview'->>'settingId' is distinct from p_normalized->>'settingId' or
   p_normalized->'nicheReview'->>'occupationId' is distinct from p_normalized->>'occupationId' then
   return jsonb_build_object('ok',false,'code','EDITORIAL_SOURCE_EVIDENCE_REQUIRED');end if;
 end if;
 update public.jobkix_supply_vacancies set normalized=p_normalized,review_notes=left(coalesce(p_notes,''),2000),
 quality_score=p_quality,version=p_version+1,updated_at=now() where id=p_id and version=p_version;
 if not found then return jsonb_build_object('ok',false,'code','VERSION_CONFLICT'); end if;
 insert into public.jobkix_supply_events(actor,action,source_id,vacancy_id,data)
 values(p_actor,'vacancy.enriched',v.source_id,p_id,
 jsonb_build_object('fromVersion',p_version,'toVersion',p_version+1,'oldScore',v.quality_score,
 'newScore',p_quality,'evidenceUrl',p_evidence));
 return jsonb_build_object('ok',true,'id',p_id,'state',v.state,'version',p_version+1,'quality_score',p_quality);
end $$;
revoke all on function public.jobkix_r3_external_visible(uuid) from public,anon,authenticated;
grant execute on function public.jobkix_r3_external_visible(uuid) to service_role;
revoke all on function public.jobkix_supply_r4_assess(uuid) from public,anon,authenticated;
grant execute on function public.jobkix_supply_r4_assess(uuid) to service_role;
revoke all on function public.jobkix_r3_external_public_vacancy(uuid) from public,anon,authenticated;
grant execute on function public.jobkix_r3_external_public_vacancy(uuid) to anon,authenticated;
revoke all on function public.jobkix_supply_r4_enrich(uuid,integer,text,jsonb,text,integer,text) from public,anon,authenticated;
grant execute on function public.jobkix_supply_r4_enrich(uuid,integer,text,jsonb,text,integer,text) to service_role;
insert into public.jobkix_schema_versions(version) values(34) on conflict do nothing;
notify pgrst,'reload schema';


-- CANONICAL: 035_operational_read_models_r8.sql
-- Additive JOBKIX R8 aggregate read models. No private record projection or new command authority.

do $$ begin if not exists(select 1 from public.jobkix_schema_versions where version=34) then raise exception 'JOBKIX_MIGRATION_ORDER';end if;end $$;

-- Preserve deployed pathway values. Existing unknown accounts stay unknown and require review.
alter table public.jobkix_accounts add column if not exists account_pathway text;
do $$ begin
 if not exists(select 1 from pg_constraint where conrelid='public.jobkix_accounts'::regclass and conname='jobkix_r8_pathway_values') then
  alter table public.jobkix_accounts add constraint jobkix_r8_pathway_values check(account_pathway is null or account_pathway in ('candidate','hirer')) not valid;
 end if;
end $$;

create or replace function public.jobkix_r8_candidate_summary() returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public as $$
declare actor uuid:=public.jobkix_actor(); states jsonb;
begin
 if not exists(select 1 from public.jobkix_accounts where user_id=actor and account_pathway='candidate') then raise exception 'FORBIDDEN';end if;
 select coalesce(jsonb_object_agg(state,n),'{}'::jsonb) into states from
  (select state,count(*) n from public.jobkix_applications where candidate_user_id=actor group by state) grouped;
 return jsonb_build_object('scope','all_candidate_applications','applicationStates',states,
  'total',(select count(*) from public.jobkix_applications where candidate_user_id=actor),'asOf',now());
end $$;
revoke all on function public.jobkix_r8_candidate_summary() from public,anon,authenticated;
grant execute on function public.jobkix_r8_candidate_summary() to authenticated;

create or replace function public.jobkix_r8_operator_metrics(p_actor uuid,p_domain text,p_purpose text)
returns jsonb language plpgsql volatile security definer set search_path=pg_catalog,public as $$
declare source_table text; condition text:='true'; state_expression text; date_field text:='created_at';
 total bigint; states jsonb; history jsonb;
begin
 if p_actor is null or p_domain is null or p_purpose is null or length(btrim(p_purpose)) not between 20 and 1000 then raise exception 'INVALID_INPUT';end if;
 source_table:=case p_domain when 'applications' then 'jobkix_applications' when 'interviews' then 'jobkix_interviews'
  when 'offers' then 'jobkix_offers' when 'accounts' then 'jobkix_accounts' when 'teams' then 'jobkix_memberships'
  when 'talent' then 'jobkix_candidates' when 'files' then 'jobkix_files' when 'privacy' then 'jobkix_cases'
  when 'searches' then 'jobkix_saved_searches' when 'vacancies' then 'jobkix_vacancies' when 'schema' then 'jobkix_schema_versions'
  when 'notifications' then 'jobkix_outbox' when 'consents' then 'jobkix_account_consents' when 'taxonomy' then 'jobkix_taxonomy' end;
 if source_table is null then raise exception 'INVALID_INPUT';end if;
 if p_domain='privacy' then condition:='t.kind in (''privacy_export'',''privacy_deletion'')';end if;
 state_expression:=case p_domain
  when 'teams' then 'case when (to_jsonb(t)->>''active'')::boolean then ''active'' else ''inactive'' end'
  when 'talent' then 'case when (to_jsonb(t)->>''discoverable'')::boolean then ''discoverable'' else ''private'' end'
  when 'searches' then 'coalesce(to_jsonb(t)->>''frequency'',''off'')'
  when 'schema' then '''v'' || (to_jsonb(t)->>''version'')'
  when 'consents' then '''recorded'''
  else 'coalesce(to_jsonb(t)->>''state'',to_jsonb(t)->>''status'',''unknown'')' end;
 if p_domain='applications' then date_field:='submitted_at';end if;
 if p_domain='schema' then date_field:='installed_at';end if;
 if p_domain='consents' then date_field:='accepted_at';end if;
 -- Table names, expressions and conditions are closed server literals, never SQL from the caller.
 execute format('select count(*) from public.%I t where %s',source_table,condition) into total;
 execute format('select coalesce(jsonb_object_agg(state,n),''{}''::jsonb) from (select %s state,count(*) n from public.%I t where %s group by 1) grouped',state_expression,source_table,condition) into states;
 execute format('select coalesce(jsonb_agg(jsonb_build_object(''week'',w,''count'',n) order by w),''[]''::jsonb) from (select to_char(date_trunc(''week'',(to_jsonb(t)->>%L)::timestamptz at time zone ''UTC''),''YYYY-MM-DD'') w,count(*) n from public.%I t where %s and (to_jsonb(t)->>%L)::timestamptz>=date_trunc(''week'',now() at time zone ''UTC'')-interval ''7 weeks'' group by 1) grouped',date_field,source_table,condition,date_field) into history;
 insert into public.jobkix_events(type,object_id,admin_actor_id,detail)
 values('admin.metrics_read',gen_random_uuid(),p_actor,jsonb_build_object('domain',p_domain,'purpose',p_purpose));
 return jsonb_build_object('domain',p_domain,'total',total,'states',states,'createdByWeek',history,
  'scope','all_records_current_state','historyScope','created_last_8_calendar_weeks_UTC','asOf',now());
end $$;
revoke all on function public.jobkix_r8_operator_metrics(uuid,text,text) from public,anon,authenticated;
grant execute on function public.jobkix_r8_operator_metrics(uuid,text,text) to service_role;
-- Private saved cards may show only the current actor’s actual native application.
create or replace function public.jobkix_saved_collection(p_locale text,p_kind text default 'all',p_collection text default '',p_query text default '',p_page integer default 1) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public as $$
declare actor uuid:=public.jobkix_actor();result jsonb;begin
 if p_locale is null or p_locale not in ('en','fr','es','hi','tl','id','ar') or p_kind is null or p_kind not in ('all','job','resource') or p_collection is null or length(p_collection)>180 or p_query is null or length(p_query)>240 or p_page is null or p_page not between 1 and 10000 then raise exception 'INVALID_INPUT';end if;
 with bookmarks as (
  select s.vacancy_id id,'job' kind,s.collection,s.saved_at,s.version,'native'::text origin,
   public.jobkix_public_vacancy(s.vacancy_id,true) target,null::text slug,''::text saved_title
   from public.jobkix_saved_jobs s where s.user_id=actor and s.saved
  union all
  select s.document_id,'resource',s.collection,s.updated_at,s.version,'native'::text origin,
   public.jobkix_public_editorial(d.slug,p_locale),d.slug,s.title_snapshot
   from public.jobkix_saved_resources s join public.jobkix_editorial_documents d on d.id=s.document_id
   where s.user_id=actor and s.saved
  union all
  select s.vacancy_id,'job',s.collection,s.saved_at,s.version,'external'::text origin,
   public.jobkix_r3_external_public_vacancy(s.vacancy_id),null::text,s.title_snapshot
   from public.jobkix_r3_external_saved s where s.user_id=actor and s.saved
 ),matches as (select * from bookmarks where (p_kind='all' or kind=p_kind)
  and (p_collection='' or collection=p_collection)
  and (p_query='' or position(lower(p_query) in lower(coalesce(target->>'title',saved_title)))>0)),
 paged as (select * from matches order by saved_at desc,id offset (p_page-1)*24 limit 24)
 select jsonb_build_object('items',coalesce((select jsonb_agg(jsonb_build_object(
  'id',id,'kind',kind,'collection',collection,'savedAt',saved_at,'version',version,
  'target',target,'slug',slug,'title',coalesce(target->>'title',saved_title),
  'sourceOrigin',origin,
  'application',case when kind='job' and origin='native' then (select jsonb_build_object('id',a.id,'state',a.state) from public.jobkix_applications a where a.candidate_user_id=actor and a.vacancy_id=paged.id limit 1) else null end
 ) order by saved_at desc,id) from paged),'[]'::jsonb),
 'total',(select count(*) from matches),'page',p_page,'pageSize',24,
 'collections',(select coalesce(jsonb_agg(collection order by collection),'[]'::jsonb)
   from (select distinct collection from bookmarks) names)) into result;
 return result;
end $$;
revoke all on function public.jobkix_saved_collection(text,text,text,text,integer) from public,anon,authenticated;
grant execute on function public.jobkix_saved_collection(text,text,text,text,integer) to authenticated;


insert into public.jobkix_schema_versions(version) values(35) on conflict do nothing;
notify pgrst,'reload schema';


-- CANONICAL: 036_account_pathway_alignment_r8.sql
-- Align the existing portal identity contract with canonical onboarding.
-- The native command is preserved in full; only account.initialize records its already-required intent.
-- No existing account is backfilled or reassigned. Canonical consent/revision/receipt guards remain.

do $$ begin if not exists(select 1 from public.jobkix_schema_versions where version=35) then raise exception 'JOBKIX_MIGRATION_ORDER';end if;end $$;
create or replace function public.jobkix_command(p_action text,p_payload jsonb,p_expected_version integer,p_idempotency_key text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public as $$
declare
 actor uuid; req_hash text; previous public.jobkix_command_receipts; result jsonb; obj uuid; ev uuid;
 org public.jobkix_organizations; vac public.jobkix_vacancies; candidate public.jobkix_candidates;
 app public.jobkix_applications; doc public.jobkix_files; offer public.jobkix_offers; meeting public.jobkix_interviews;
 question record; answers jsonb; answer text; snapshot jsonb; recipients uuid[]; target text; thread_id uuid; parent_org uuid;
 start_time timestamptz; end_time timestamptz; panel uuid; panel_ids uuid[]; qjson jsonb; updated_version integer; account_terms jsonb;
begin
 if jsonb_typeof(p_payload)<>'object' or p_payload is null or octet_length(p_payload::text)>200000
 or p_idempotency_key is null or length(p_idempotency_key) not between 16 and 180 then raise exception 'INVALID_INPUT'; end if;
 actor:=public.jobkix_actor(p_action<>'account.initialize');
 -- The idempotency lock prevents simultaneous same-key effects. Request hash includes expected revision.
 perform pg_advisory_xact_lock(hashtextextended(actor::text||':'||p_idempotency_key,0));
 req_hash:=encode(sha256(convert_to(jsonb_build_object('action',p_action,'payload',p_payload,'expectedVersion',p_expected_version)::text,'UTF8')),'hex');

 -- Recheck current object/membership authorization BEFORE receipt recovery.
 if p_action='application.bulk_stage' then return public.jobkix_bulk_stage(p_payload,p_expected_version,p_idempotency_key);
 elsif p_action='vacancy.create' then
  if not public.jobkix_can_act((p_payload->>'organizationId')::uuid,'vacancy.write',nullif(p_payload->>'siteId','')::uuid) then raise exception 'FORBIDDEN'; end if;
 elsif p_action like 'vacancy.%' then
  select * into vac from public.jobkix_vacancies where id=(p_payload->>'id')::uuid for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if not public.jobkix_can_act(vac.organization_id,case when p_action='vacancy.publish' then 'vacancy.publish' else 'vacancy.write' end,vac.site_id,vac.id) then raise exception 'FORBIDDEN'; end if;
 elsif p_action in ('application.stage','application.withdraw','message.send','interview.propose','offer.create') then
  select * into app from public.jobkix_applications where id=(p_payload->>'applicationId')::uuid for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  select * into vac from public.jobkix_vacancies where id=app.vacancy_id;
  if p_action='application.withdraw' then
   if app.candidate_user_id<>actor then raise exception 'FORBIDDEN'; end if;
  elsif p_action='message.send' then
   if not public.jobkix_application_visible(app.id) or (app.candidate_user_id<>actor and not public.jobkix_can_act(app.organization_id,'message.write',vac.site_id,vac.id)) then raise exception 'FORBIDDEN'; end if;
  elsif app.candidate_user_id=actor or not public.jobkix_application_visible(app.id) or not public.jobkix_can_act(app.organization_id,case p_action when 'application.stage' then 'application.decide' when 'interview.propose' then 'interview.manage' else 'offer.write' end,vac.site_id,vac.id) then raise exception 'FORBIDDEN'; end if;
 elsif p_action like 'interview.%' then
  select * into meeting from public.jobkix_interviews where id=(p_payload->>'id')::uuid;
  if not found then raise exception 'NOT_FOUND'; end if;
  select * into app from public.jobkix_applications where id=meeting.application_id for update;
  -- Application first, then its child: matches withdrawal and stage-transition lock order.
  select * into meeting from public.jobkix_interviews where id=meeting.id for update;
  select * into vac from public.jobkix_vacancies where id=app.vacancy_id;
  if p_action='interview.panel_respond' then
   if meeting.candidate_user_id=actor or not public.jobkix_interview_visible(meeting.id) or not public.jobkix_can_act(meeting.organization_id,'evaluation.write',vac.site_id,vac.id) or not exists(select 1 from public.jobkix_interview_panels where interview_id=meeting.id and member_user_id=actor) then raise exception 'FORBIDDEN';end if;
  elsif p_action='interview.respond' then
   if meeting.candidate_user_id<>actor then raise exception 'FORBIDDEN'; end if;
  elsif app.candidate_user_id=actor or not public.jobkix_application_visible(app.id) or not public.jobkix_can_act(meeting.organization_id,'interview.manage',vac.site_id,vac.id) then raise exception 'FORBIDDEN'; end if;
 elsif p_action like 'offer.%' then
  select * into offer from public.jobkix_offers where id=(p_payload->>'id')::uuid;
  if not found then raise exception 'NOT_FOUND'; end if;
  select * into app from public.jobkix_applications where id=offer.application_id for update;
  select * into offer from public.jobkix_offers where id=offer.id for update;
  select * into vac from public.jobkix_vacancies where id=app.vacancy_id;
  if p_action='offer.respond' then
   if offer.candidate_user_id<>actor then raise exception 'FORBIDDEN'; end if;
  elsif app.candidate_user_id=actor or not public.jobkix_application_visible(app.id) or not public.jobkix_can_act(offer.organization_id,'offer.write',vac.site_id,vac.id) then raise exception 'FORBIDDEN'; end if;
 end if;

 select * into previous from public.jobkix_command_receipts where actor_user_id=actor and idempotency_key=p_idempotency_key;
 if found then
  if previous.request_hash<>req_hash then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
  return previous.result||jsonb_build_object('replayed',true);
 end if;

 -- New communication/acceptance effects require current consent and an active counterparty.
 -- A previously committed receipt above remains recoverable without repeating its effect.
 if p_action='message.send' or (p_action='offer.respond' and p_payload->>'response'='accepted') or (p_action in ('interview.respond','interview.panel_respond') and p_payload->>'response'<>'declined') then
  select * into org from public.jobkix_organizations where id=app.organization_id for share;
  if not found or org.status<>'active' or exists(select 1 from public.jobkix_candidate_blocks where candidate_user_id=app.candidate_user_id and organization_id=app.organization_id) then raise exception 'FORBIDDEN';end if;
  if app.state='withdrawn' then raise exception 'INVALID_TRANSITION';end if;
 end if;

 if p_action='account.initialize' then
  if coalesce((p_payload->>'adultConfirmed')::boolean,false) is not true or coalesce((p_payload->>'accepted')::boolean,false) is not true then raise exception 'INVALID_INPUT'; end if;
  if p_payload->>'locale' not in ('en','fr','es','hi','tl','id','ar') or not exists(select 1 from pg_timezone_names where name=p_payload->>'timezone') then raise exception 'INVALID_INPUT'; end if;
  account_terms:=public.jobkix_account_terms(p_payload->>'locale');
  if account_terms is null then raise exception 'DEPENDENCY_UNAVAILABLE'; end if;
  if p_payload->>'consentRevision' is distinct from account_terms->>'revision' then raise exception 'VERSION_CONFLICT'; end if;
  if p_payload->>'intent' not in ('candidate','hirer') then raise exception 'INVALID_INPUT';end if;
  -- Canonical actor lock prevents simultaneous initializations assigning conflicting pathways.
  perform pg_advisory_xact_lock(hashtextextended('jobkix-pathway:'||actor::text,0));
  if exists(select 1 from public.jobkix_accounts where user_id=actor and account_pathway is distinct from p_payload->>'intent') then raise exception 'FORBIDDEN';end if;
  insert into public.jobkix_accounts(user_id,preferred_locale,timezone,adult_confirmed_at,display_name,account_pathway)
  values(actor,p_payload->>'locale',p_payload->>'timezone',now(),trim(p_payload->>'displayName'),p_payload->>'intent') on conflict(user_id) do nothing;
  insert into public.jobkix_account_consents(user_id,revision,locale,terms_snapshot,privacy_snapshot)
  values(actor,account_terms->>'revision',p_payload->>'locale',account_terms->'terms',account_terms->'privacy') on conflict(user_id,revision) do nothing;
  if p_payload->>'intent'='candidate' then
   if length(trim(p_payload->>'displayName')) not between 1 and 180 then raise exception 'INVALID_INPUT'; end if;
   insert into public.jobkix_candidates(user_id,display_name,country) values(actor,trim(p_payload->>'displayName'),nullif(p_payload->>'country','')) on conflict(user_id) do nothing;
  elsif p_payload->>'intent'<>'hirer' then raise exception 'INVALID_INPUT'; end if;
  obj:=actor;updated_version:=1;target:='initialized';

 elsif p_action='profile.save' then
  select * into candidate from public.jobkix_candidates where user_id=actor for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  perform public.jobkix_version(candidate.version,p_expected_version);
  update public.jobkix_candidates set display_name=trim(p_payload->>'displayName'),headline=p_payload->>'headline',summary=p_payload->>'summary',
  country=nullif(p_payload->>'country',''),skills=public.jobkix_array(p_payload->'skills'),occupations=public.jobkix_array(p_payload->'occupations'),languages=public.jobkix_array(p_payload->'languages'),
  experience=public.jobkix_profile_entries(coalesce(p_payload->'experience','[]')),education=public.jobkix_profile_entries(coalesce(p_payload->'education','[]')),preferences=coalesce(p_payload->'preferences','{}'),version=version+1,updated_at=now()
  where id=candidate.id returning id,version into obj,updated_version;
  target:='saved';

 elsif p_action='privacy.save' then
  select * into candidate from public.jobkix_candidates where user_id=actor for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  perform public.jobkix_version(candidate.version,p_expected_version);
  if not (p_payload?'discoverable') or jsonb_typeof(p_payload->'discoverable')<>'boolean' then raise exception 'INVALID_INPUT'; end if;
  update public.jobkix_candidates set discoverable=(p_payload->>'discoverable')::boolean,
  discoverability_consented_at=case when (p_payload->>'discoverable')::boolean then now() else null end,version=version+1,updated_at=now()
  where id=candidate.id returning id,version into obj,updated_version;
  target:='saved';

 elsif p_action='organization.create' then
  if length(trim(p_payload->>'publicName')) not between 2 and 180 then raise exception 'INVALID_INPUT'; end if;
  insert into public.jobkix_organizations(kind,public_name,country,city,original_locale,created_by)
  values(p_payload->>'kind',trim(p_payload->>'publicName'),p_payload->>'country',coalesce(p_payload->>'city',''),coalesce(p_payload->>'originalLocale','en'),actor) returning * into org;
  insert into public.jobkix_organization_private(organization_id) values(org.id);
  insert into public.jobkix_memberships(organization_id,user_id,role) values(org.id,actor,'owner');
  obj:=org.id;updated_version:=org.version;target:='created';

 elsif p_action='vacancy.create' then
  parent_org:=(p_payload->>'organizationId')::uuid;
  if not public.jobkix_can_act(parent_org,'vacancy.write',nullif(p_payload->>'siteId','')::uuid) then raise exception 'FORBIDDEN'; end if;
  if not exists(select 1 from public.jobkix_taxonomy where kind='setting' and key=p_payload->>'settingId' and status='published') or not exists(select 1 from public.jobkix_taxonomy where kind='occupation' and key=p_payload->>'occupationId' and status='published') then raise exception 'INVALID_INPUT';end if;
  insert into public.jobkix_vacancies(organization_id,site_id,title,setting_id,occupation_id,original_locale,country,region,city,description,work_schedule,contract_type,work_location,live_in,created_by)
  values(parent_org,nullif(p_payload->>'siteId','')::uuid,p_payload->>'title',p_payload->>'settingId',p_payload->>'occupationId',p_payload->>'originalLocale',p_payload->>'country',coalesce(p_payload->>'region',''),p_payload->>'city',coalesce(p_payload->>'description',''),p_payload->>'workSchedule',p_payload->>'contractType',p_payload->>'workLocation',coalesce((p_payload->>'liveIn')::boolean,false),actor)
  returning * into vac;
  insert into public.jobkix_vacancy_revisions(vacancy_id,version,snapshot,edited_by) values(vac.id,vac.version,to_jsonb(vac),actor);
  obj:=vac.id;updated_version:=vac.version;target:=vac.state;

 elsif p_action='vacancy.duplicate' then
  perform public.jobkix_version(vac.version,p_expected_version);
  if coalesce(length(trim(p_payload->>'reason')),0) not between 10 and 1500 then raise exception 'INVALID_INPUT';end if;
  if vac.state='suspended' or not public.jobkix_can_act(vac.organization_id,'vacancy.write',vac.site_id) then raise exception 'FORBIDDEN';end if;
  obj:=vac.id;vac.id:=gen_random_uuid();vac.state:='draft';vac.version:=1;vac.public_snapshot:=null;vac.published_version:=null;
  vac.published_at:=null;vac.expires_at:=null;vac.reviewed_version:=null;vac.reviewed_at:=null;vac.created_by:=actor;vac.created_at:=now();vac.updated_at:=now();
  insert into public.jobkix_vacancies select (vac).*;
  insert into public.jobkix_screening_questions(id,vacancy_id,label,kind,required,max_length,position)
   select gen_random_uuid(),vac.id,label,kind,required,max_length,position from public.jobkix_screening_questions where vacancy_id=obj;
  insert into public.jobkix_vacancy_revisions(vacancy_id,version,snapshot,edited_by) values(vac.id,1,to_jsonb(vac)||jsonb_build_object('change',jsonb_build_object('action',p_action,'reason',trim(p_payload->>'reason'),'copiedFrom',obj)),actor);
  perform public.jobkix_emit('vacancy.duplicated',vac.id,actor,'{}',jsonb_build_object('sourceId',obj));
  obj:=vac.id;updated_version:=1;target:='draft';

 elsif p_action='vacancy.save' then
  perform public.jobkix_pay(p_payload->'compensation');
  perform public.jobkix_version(vac.version,p_expected_version);
  if vac.state not in ('draft','pending_review','paused') then raise exception 'INVALID_TRANSITION'; end if;
  if not exists(select 1 from public.jobkix_taxonomy where kind='setting' and key=p_payload->>'settingId' and status='published')
  or not exists(select 1 from public.jobkix_taxonomy where kind='occupation' and key=p_payload->>'occupationId' and status='published') then raise exception 'INVALID_INPUT'; end if;
  if not public.jobkix_can_act(vac.organization_id,'vacancy.write',nullif(p_payload->>'siteId','')::uuid,vac.id) then raise exception 'FORBIDDEN';end if;
  update public.jobkix_vacancies set title=p_payload->>'title',site_id=nullif(p_payload->>'siteId','')::uuid,setting_id=p_payload->>'settingId',occupation_id=p_payload->>'occupationId',original_locale=coalesce(p_payload->>'originalLocale',vac.original_locale),
  description=p_payload->>'description',duties=public.jobkix_array(p_payload->'duties'),requirements=public.jobkix_array(p_payload->'requirements'),benefits=public.jobkix_array(p_payload->'benefits'),
  work_schedule=p_payload->>'workSchedule',contract_type=p_payload->>'contractType',work_location=p_payload->>'workLocation',live_in=(p_payload->>'liveIn')::boolean,
  country=p_payload->>'country',region=coalesce(p_payload->>'region',''),city=p_payload->>'city',languages=public.jobkix_array(p_payload->'languages'),age_cohorts=public.jobkix_array(p_payload->'ageCohorts'),
  hours_per_week=(p_payload->>'hoursPerWeek')::numeric,compensation_min=(p_payload->'compensation'->>'minimum')::numeric,compensation_max=(p_payload->'compensation'->>'maximum')::numeric,
  currency=p_payload->'compensation'->>'currency',compensation_unit=p_payload->'compensation'->>'unit',
  overseas_applicants=p_payload->>'overseasApplicants',sponsorship=p_payload->>'sponsorship',relocation=p_payload->>'relocation',
  required_document=(p_payload->>'requiredDocument')::boolean,state='draft',reviewed_version=null,reviewed_at=null,version=version+1,updated_at=now()
  where id=vac.id returning * into vac;
  qjson:=coalesce(p_payload->'questions','[]');
  if jsonb_typeof(qjson)<>'array' or jsonb_array_length(qjson)>30 then raise exception 'INVALID_INPUT'; end if;
  if exists(select 1 from jsonb_array_elements(qjson) q where q->>'kind'='yes_no' and coalesce((q->>'maxLength')::integer,0)<3)
   or (select count(*) from jsonb_array_elements(qjson))<>(select count(distinct q->>'id') from jsonb_array_elements(qjson) q)
   or exists(select 1 from jsonb_array_elements(qjson) q join public.jobkix_screening_questions existing on existing.id=(q->>'id')::uuid where existing.vacancy_id<>vac.id) then raise exception 'INVALID_INPUT';end if;
  delete from public.jobkix_screening_questions where vacancy_id=vac.id;
  insert into public.jobkix_screening_questions(id,vacancy_id,label,kind,required,max_length,position)
  select (q->>'id')::uuid,vac.id,q->>'label',q->>'kind',(q->>'required')::boolean,(q->>'maxLength')::integer,(position-1)::integer from jsonb_array_elements(qjson) with ordinality items(q,position);
  insert into public.jobkix_vacancy_revisions(vacancy_id,version,snapshot,edited_by) values(vac.id,vac.version,to_jsonb(vac)||jsonb_build_object('questions',qjson),actor);
  obj:=vac.id;updated_version:=vac.version;target:='draft';

 elsif p_action in ('vacancy.submit_review','vacancy.publish','vacancy.pause','vacancy.close','vacancy.archive','vacancy.reopen') then
  perform public.jobkix_version(vac.version,p_expected_version);
  if p_action in ('vacancy.pause','vacancy.close','vacancy.archive','vacancy.reopen') and coalesce(length(trim(p_payload->>'reason')),0) not between 10 and 1500 then raise exception 'INVALID_INPUT';end if;
  if p_action='vacancy.submit_review' then
   if vac.state not in ('draft','paused') or length(vac.description)<50 or cardinality(vac.duties)=0 or cardinality(vac.requirements)=0 then raise exception 'INVALID_TRANSITION'; end if;
   if not exists(select 1 from public.jobkix_taxonomy where kind='setting' and key=vac.setting_id and status='published') or not exists(select 1 from public.jobkix_taxonomy where kind='occupation' and key=vac.occupation_id and status='published') then raise exception 'INVALID_INPUT';end if;
   target:='pending_review';
  elsif p_action='vacancy.publish' then
   select * into org from public.jobkix_organizations where id=vac.organization_id for share;
   if vac.state<>'pending_review' or vac.reviewed_version is distinct from vac.version or org.identity_reviewed_until is null or org.identity_reviewed_until<=now() or org.public_profile_approved_at is null then raise exception 'FORBIDDEN'; end if;
   if vac.site_id is not null and not exists(select 1 from public.jobkix_sites site where site.id=vac.site_id and site.organization_id=vac.organization_id and site.active) then raise exception 'INVALID_TRANSITION';end if;
   if nullif(p_payload->>'expiresAt','') is null or (p_payload->>'expiresAt')::timestamptz<=now() then raise exception 'INVALID_INPUT'; end if;
   target:='published';
  elsif p_action='vacancy.reopen' then
   if vac.state not in ('closed','expired','paused') and not (vac.state='published' and vac.expires_at<=now()) then raise exception 'INVALID_TRANSITION';end if;
   target:='draft';
  elsif p_action='vacancy.pause' then
   if vac.state<>'published' then raise exception 'INVALID_TRANSITION'; end if;target:='paused';
  elsif p_action='vacancy.close' then
   if vac.state not in ('published','paused','pending_review','draft') then raise exception 'INVALID_TRANSITION'; end if;target:='closed';
  else
   if vac.state not in ('draft','closed','expired','filled','paused') then raise exception 'INVALID_TRANSITION'; end if;target:='archived';
  end if;
  update public.jobkix_vacancies set state=target,version=version+1,updated_at=now(),
   reviewed_version=case when p_action='vacancy.reopen' then null else reviewed_version end,reviewed_at=case when p_action='vacancy.reopen' then null else reviewed_at end,
   published_at=case when target='published' then now() else published_at end,
   expires_at=case when target='published' then (p_payload->>'expiresAt')::timestamptz else expires_at end
   where id=vac.id returning * into vac;
  if target='published' then update public.jobkix_vacancies set public_snapshot=public.jobkix_vacancy_projection(vac.id),published_version=version where id=vac.id returning * into vac;end if;
  insert into public.jobkix_vacancy_revisions(vacancy_id,version,snapshot,edited_by) values(vac.id,vac.version,to_jsonb(vac)||jsonb_build_object('change',jsonb_build_object('action',p_action,'reason',p_payload->>'reason')),actor);
  recipients:=array(select candidate_user_id from public.jobkix_applications where vacancy_id=vac.id and state<>'withdrawn');
  perform public.jobkix_emit('vacancy.'||target,vac.id,actor,recipients,jsonb_build_object('vacancyId',vac.id));
  obj:=vac.id;updated_version:=vac.version;

 elsif p_action='application.submit' then
  select * into candidate from public.jobkix_candidates where user_id=actor for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  select * into vac from public.jobkix_vacancies where id=(p_payload->>'vacancyId')::uuid for update;
  if not found or not public.jobkix_job_eligible(vac.id) then raise exception 'VACANCY_UNAVAILABLE'; end if;
  select * into org from public.jobkix_organizations where id=vac.organization_id for share;
  if exists(select 1 from public.jobkix_candidate_blocks where candidate_user_id=actor and organization_id=org.id) then raise exception 'FORBIDDEN'; end if;
  perform public.jobkix_version(vac.version,(p_payload->>'vacancyVersion')::integer);
  perform public.jobkix_version(candidate.version,(p_payload->>'profileVersion')::integer);
  if exists(select 1 from public.jobkix_applications where vacancy_id=vac.id and candidate_user_id=actor) then raise exception 'ALREADY_APPLIED'; end if;
  if not exists(select 1 from public.jobkix_accounts where user_id=actor and adult_confirmed_at is not null)
   or coalesce((p_payload->>'sharingConsent')::boolean,false) is not true or p_payload->>'consentRevision' is distinct from 'jobkix-application-2026-10-20' then raise exception 'INVALID_INPUT'; end if;
  if nullif(p_payload->>'documentId','') is not null then
   select * into doc from public.jobkix_files where id=(p_payload->>'documentId')::uuid and owner_user_id=actor for share;
   if not found or doc.state<>'ready' or doc.purpose<>'cv' then raise exception 'DOCUMENT_NOT_READY'; end if;
  elsif vac.required_document then raise exception 'DOCUMENT_NOT_READY'; end if;
  answers:=coalesce(p_payload->'answers','{}');
  if jsonb_typeof(answers)<>'object' or exists(select 1 from jsonb_object_keys(answers) k where not exists(select 1 from public.jobkix_screening_questions q where q.vacancy_id=vac.id and q.id::text=k)) then raise exception 'INVALID_INPUT'; end if;
  for question in select * from public.jobkix_screening_questions where vacancy_id=vac.id loop
   answer:=coalesce(answers->>question.id::text,'');
   if (question.required and length(trim(answer))=0) or length(answer)>question.max_length or (question.kind='yes_no' and answer<>'' and answer not in ('yes','no')) then raise exception 'INVALID_INPUT'; end if;
  end loop;
  snapshot:=jsonb_build_object('vacancyId',vac.id,'vacancyVersion',vac.version,'vacancy',public.jobkix_public_vacancy(vac.id),
   'profileVersion',candidate.version,'profile',jsonb_build_object('displayName',candidate.display_name,'headline',candidate.headline,'summary',candidate.summary,'country',candidate.country,'skills',candidate.skills,'occupations',candidate.occupations,'languages',candidate.languages,'experience',candidate.experience,'education',candidate.education),
   'answers',answers,'file',case when doc.id is null then null else jsonb_build_object('id',doc.id,'revision',doc.revision,'sha256',doc.sha256) end,
   'sharedAt',now(),'consentRevision','jobkix-application-2026-10-20');
  insert into public.jobkix_applications(vacancy_id,candidate_user_id,organization_id,snapshot,file_id,receipt)
   values(vac.id,actor,org.id,snapshot,doc.id,'JK-'||upper(replace(gen_random_uuid()::text,'-',''))) returning * into app;
  insert into public.jobkix_application_events(application_id,type,actor_user_id) values(app.id,'application.submitted',actor);
  insert into public.jobkix_threads(application_id) values(app.id);
  perform public.jobkix_emit('application.submitted',app.id,actor,array[actor]||public.jobkix_recruiters(vac.id),jsonb_build_object('applicationId',app.id,'vacancyId',vac.id,'receipt',app.receipt));
  result:=jsonb_build_object('id',app.id,'version',app.version,'state',app.state,'receipt',app.receipt,'replayed',false);

 elsif p_action in ('application.stage','application.withdraw') then
  perform public.jobkix_version(app.version,p_expected_version);
  target:=case when p_action='application.withdraw' then 'withdrawn' else p_payload->>'state' end;
  if app.state in ('hired','declined','withdrawn','closed_due_to_vacancy') or target is null then raise exception 'INVALID_TRANSITION'; end if;
  if target='hired' then raise exception 'INVALID_TRANSITION'; end if;
  if target<>'withdrawn' and not (case app.state
   when 'submitted' then target=any(array['acknowledged','under_review','shortlisted','declined','on_hold','closed_due_to_vacancy'])
   when 'acknowledged' then target=any(array['under_review','shortlisted','declined','on_hold','closed_due_to_vacancy'])
   when 'under_review' then target=any(array['shortlisted','interview','declined','on_hold','closed_due_to_vacancy'])
   when 'shortlisted' then target=any(array['interview','offer','declined','on_hold','closed_due_to_vacancy'])
   when 'interview' then target=any(array['shortlisted','offer','declined','on_hold','closed_due_to_vacancy'])
   when 'offer' then target=any(array['shortlisted','declined','closed_due_to_vacancy'])
   when 'on_hold' then target=any(array['under_review','shortlisted','declined','closed_due_to_vacancy']) else false end) then raise exception 'INVALID_TRANSITION'; end if;
  -- Only the offer-send command may move an application into the offer stage.
  if target='offer' then raise exception 'INVALID_TRANSITION'; end if;
  update public.jobkix_applications set state=target,version=version+1,updated_at=now() where id=app.id returning * into app;
  if target in ('withdrawn','declined','closed_due_to_vacancy') or app.state<>'offer' then
   for offer in update public.jobkix_offers set state='withdrawn',version=version+1,updated_at=now() where application_id=app.id and state in ('draft','sent') returning * loop
    insert into public.jobkix_application_events(application_id,type,public_detail,actor_user_id) values(app.id,'offer.withdrawn',jsonb_build_object('offerId',offer.id,'version',offer.version),actor);
    perform public.jobkix_emit('offer.withdrawn',offer.id,actor,array[app.candidate_user_id]||public.jobkix_recruiters(app.vacancy_id),jsonb_build_object('applicationId',app.id,'offerId',offer.id,'version',offer.version));
   end loop;
  end if;
  if target in ('withdrawn','declined','closed_due_to_vacancy') then
   update public.jobkix_interviews set state='cancelled',version=version+1,updated_at=now() where application_id=app.id and state in ('proposed','scheduled');
  end if;
  insert into public.jobkix_application_events(application_id,type,public_detail,actor_user_id) values(app.id,'application.stage_changed',jsonb_build_object('state',target),actor);
  perform public.jobkix_emit('application.stage_changed',app.id,actor,array[app.candidate_user_id]||public.jobkix_recruiters(app.vacancy_id),jsonb_build_object('applicationId',app.id,'state',target));
  obj:=app.id;updated_version:=app.version;

 elsif p_action='message.send' then
  if length(trim(p_payload->>'body')) not between 1 and 12000 or p_payload->>'locale' not in ('en','fr','es','hi','tl','id','ar') then raise exception 'INVALID_INPUT'; end if;
  select id into thread_id from public.jobkix_threads where application_id=app.id;
  if thread_id is null then raise exception 'NOT_FOUND'; end if;
  if nullif(p_payload->>'attachmentId','') is not null then
   select * into doc from public.jobkix_files where id=(p_payload->>'attachmentId')::uuid and owner_user_id=actor for share;
   if not found or doc.state<>'ready' or doc.purpose<>'message' then raise exception 'DOCUMENT_NOT_READY'; end if;
  end if;
  insert into public.jobkix_messages(thread_id,sender_user_id,body,original_locale,attachment_id)
  values(thread_id,actor,trim(p_payload->>'body'),p_payload->>'locale',doc.id) returning id into obj;
  perform public.jobkix_emit('message.recorded',obj,actor,array[app.candidate_user_id]||public.jobkix_recruiters(app.vacancy_id),jsonb_build_object('applicationId',app.id,'threadId',thread_id));
  updated_version:=1;target:='recorded';

 elsif p_action in ('interview.propose','interview.reschedule') then
  if app.state in ('hired','declined','withdrawn','closed_due_to_vacancy') then raise exception 'INVALID_TRANSITION'; end if;
  if p_action='interview.reschedule' then perform public.jobkix_version(meeting.version,p_expected_version); if meeting.state not in ('proposed','scheduled') then raise exception 'INVALID_TRANSITION'; end if; end if;
  if coalesce(p_payload->>'startsAt','')!~'^\d{4}-\d{2}-\d{2}T.*Z$' or coalesce(p_payload->>'endsAt','')!~'^\d{4}-\d{2}-\d{2}T.*Z$' then raise exception 'INVALID_INPUT'; end if;
  start_time:=(p_payload->>'startsAt')::timestamptz;end_time:=(p_payload->>'endsAt')::timestamptz;
  if start_time<=now() or end_time<start_time+interval '5 minutes' or end_time>start_time+interval '8 hours'
   or not exists(select 1 from pg_timezone_names where name=p_payload->>'timezone') then raise exception 'INVALID_INPUT'; end if;
  if p_payload->>'format'='video' and coalesce(p_payload->>'location','')!~'^https://[^/@[:space:]]+([/:].*)?$' then raise exception 'INVALID_INPUT'; end if;
  panel_ids:=array(select value::uuid from jsonb_array_elements_text(coalesce(p_payload->'panelUserIds','[]')));
  if app.candidate_user_id=any(panel_ids) or cardinality(panel_ids)>20 or cardinality(panel_ids)<>(select count(distinct x) from unnest(panel_ids)x) then raise exception 'INVALID_INPUT'; end if;
  -- Canonical person locks + overlap query. Locks are sorted to avoid panel-order deadlocks.
  for panel in select distinct x from unnest(array[app.candidate_user_id]||panel_ids)x order by x loop
   perform pg_advisory_xact_lock(hashtextextended('jobkix-calendar:'||panel::text,0));
   if panel<>app.candidate_user_id and not exists(select 1 from public.jobkix_memberships m join public.jobkix_accounts ac on ac.user_id=m.user_id and ac.status='active' join auth.users panel_identity on panel_identity.id=m.user_id and panel_identity.email_confirmed_at is not null
    where m.user_id=panel and m.organization_id=app.organization_id and m.active and (m.expires_at is null or m.expires_at>now())
    and m.role in ('owner','admin','recruiter','hiring_manager','interviewer') and (cardinality(m.site_ids)=0 or vac.site_id=any(m.site_ids)) and (cardinality(m.vacancy_ids)=0 or vac.id=any(m.vacancy_ids))) then raise exception 'FORBIDDEN'; end if;
   if exists(select 1 from public.jobkix_interviews existing where existing.state in ('proposed','scheduled')
    and (meeting.id is null or existing.id<>meeting.id) and existing.starts_at<end_time and existing.ends_at>start_time
    and (existing.candidate_user_id=panel or exists(select 1 from public.jobkix_interview_panels ip where ip.interview_id=existing.id and ip.member_user_id=panel))) then raise exception 'VERSION_CONFLICT'; end if;
  end loop;
  if p_action='interview.propose' then
   insert into public.jobkix_interviews(application_id,organization_id,candidate_user_id,starts_at,ends_at,timezone,format,location,created_by)
   values(app.id,app.organization_id,app.candidate_user_id,start_time,end_time,p_payload->>'timezone',p_payload->>'format',p_payload->>'location',actor) returning * into meeting;
  else
   update public.jobkix_interviews set starts_at=start_time,ends_at=end_time,timezone=p_payload->>'timezone',format=p_payload->>'format',location=p_payload->>'location',
   state='proposed',candidate_response='pending',version=version+1,updated_at=now() where id=meeting.id returning * into meeting;
   delete from public.jobkix_interview_panels where interview_id=meeting.id;
  end if;
  insert into public.jobkix_interview_panels(interview_id,member_user_id) select meeting.id,unnest(panel_ids);
  perform public.jobkix_capture_interview_panels(meeting.id,meeting.version);
  perform public.jobkix_emit('interview.proposed',meeting.id,actor,array[app.candidate_user_id]||panel_ids||public.jobkix_recruiters(app.vacancy_id),jsonb_build_object('applicationId',app.id,'interviewId',meeting.id,'version',meeting.version));
  obj:=meeting.id;updated_version:=meeting.version;target:=meeting.state;

 elsif p_action='interview.panel_respond' then
  perform public.jobkix_version(meeting.version,p_expected_version);
  if meeting.state not in ('proposed','scheduled') or meeting.starts_at<=now() then raise exception 'INVALID_TRANSITION';end if;
  if p_payload->>'response' not in ('accepted','declined') then raise exception 'INVALID_INPUT';end if;
  update public.jobkix_interview_panels set response=p_payload->>'response' where interview_id=meeting.id and member_user_id=actor;
  if not found then raise exception 'FORBIDDEN';end if;
  update public.jobkix_interviews set version=version+1,updated_at=now() where id=meeting.id returning * into meeting;
  perform public.jobkix_capture_interview_panels(meeting.id,meeting.version);
  perform public.jobkix_emit('interview.panel_responded',meeting.id,actor,public.jobkix_recruiters(app.vacancy_id),jsonb_build_object('applicationId',app.id,'interviewId',meeting.id,'panelUserId',actor,'response',p_payload->>'response','version',meeting.version));
  obj:=meeting.id;updated_version:=meeting.version;target:=meeting.state;

 elsif p_action in ('interview.respond','interview.cancel','interview.complete') then
  perform public.jobkix_version(meeting.version,p_expected_version);
  if meeting.state not in ('proposed','scheduled') then raise exception 'INVALID_TRANSITION'; end if;
  if p_action='interview.respond' then
   target:=p_payload->>'response';if target not in ('accepted','declined','reschedule_requested') then raise exception 'INVALID_INPUT'; end if;
   if meeting.starts_at<=now() then raise exception 'INVALID_TRANSITION'; end if;
   update public.jobkix_interviews set candidate_response=target,state=case target when 'accepted' then 'scheduled' when 'declined' then 'declined' else 'proposed' end,version=version+1,updated_at=now() where id=meeting.id returning * into meeting;
  else
   if p_action='interview.complete' and meeting.ends_at>now() then raise exception 'INVALID_TRANSITION'; end if;
   update public.jobkix_interviews set state=case p_action when 'interview.cancel' then 'cancelled' else 'completed' end,version=version+1,updated_at=now() where id=meeting.id returning * into meeting;
  end if;
  perform public.jobkix_capture_interview_panels(meeting.id,meeting.version);
  perform public.jobkix_emit('interview.updated',meeting.id,actor,array[app.candidate_user_id]||public.jobkix_recruiters(app.vacancy_id),jsonb_build_object('applicationId',app.id,'interviewId',meeting.id,'version',meeting.version,'state',meeting.state));
  obj:=meeting.id;updated_version:=meeting.version;target:=meeting.state;

 elsif p_action='offer.create' then
  if app.state not in ('shortlisted','interview','offer') then raise exception 'INVALID_TRANSITION'; end if;
  insert into public.jobkix_offers(application_id,organization_id,candidate_user_id,title,terms,compensation,starts_at,response_deadline,created_by)
  values(app.id,app.organization_id,app.candidate_user_id,p_payload->>'title',p_payload->>'terms',public.jobkix_pay(p_payload->'compensation'),nullif(p_payload->>'startsAt','')::timestamptz,nullif(p_payload->>'responseDeadline','')::timestamptz,actor) returning * into offer;
  obj:=offer.id;updated_version:=offer.version;target:=offer.state;

 elsif p_action in ('offer.save','offer.send','offer.withdraw','offer.respond') then
  perform public.jobkix_version(offer.version,p_expected_version);
  if p_action='offer.save' then
   if offer.state<>'draft' then raise exception 'INVALID_TRANSITION'; end if;
   update public.jobkix_offers set title=p_payload->>'title',terms=p_payload->>'terms',compensation=public.jobkix_pay(p_payload->'compensation'),starts_at=nullif(p_payload->>'startsAt','')::timestamptz,response_deadline=nullif(p_payload->>'responseDeadline','')::timestamptz,version=version+1,updated_at=now() where id=offer.id returning * into offer;
  elsif p_action='offer.send' then
   if offer.state<>'draft' or app.state not in ('shortlisted','interview','offer') or offer.response_deadline<=now() then raise exception 'INVALID_TRANSITION'; end if;
   update public.jobkix_offers set state='sent',sent_at=now(),version=version+1,updated_at=now() where id=offer.id returning * into offer;
   update public.jobkix_applications set state='offer',version=version+1,updated_at=now() where id=app.id;
   insert into public.jobkix_application_events(application_id,type,public_detail,actor_user_id) values(app.id,'offer.sent',jsonb_build_object('offerId',offer.id,'version',offer.version),actor);
  elsif p_action='offer.withdraw' then
   if offer.state not in ('draft','sent') then raise exception 'INVALID_TRANSITION'; end if;
   update public.jobkix_offers set state='withdrawn',version=version+1,updated_at=now() where id=offer.id returning * into offer;
   insert into public.jobkix_application_events(application_id,type,public_detail,actor_user_id) values(app.id,'offer.withdrawn',jsonb_build_object('offerId',offer.id,'version',offer.version),actor);
  else
   if offer.state<>'sent' or app.state<>'offer' then raise exception 'INVALID_TRANSITION'; end if;
   if offer.response_deadline<=now() then raise exception 'OFFER_EXPIRED'; end if;
   target:=p_payload->>'response';if target not in ('accepted','declined') then raise exception 'INVALID_INPUT'; end if;
   update public.jobkix_offers set state=target,responded_at=now(),version=version+1,updated_at=now() where id=offer.id returning * into offer;
   update public.jobkix_applications set state=case target when 'accepted' then 'hired' else 'declined' end,version=version+1,updated_at=now() where id=app.id;
   insert into public.jobkix_application_events(application_id,type,public_detail,actor_user_id) values(app.id,'offer.'||target,jsonb_build_object('offerId',offer.id,'version',offer.version),actor);
  end if;
  perform public.jobkix_emit('offer.'||offer.state,offer.id,actor,array[app.candidate_user_id]||public.jobkix_recruiters(app.vacancy_id),jsonb_build_object('applicationId',app.id,'offerId',offer.id,'version',offer.version));
  obj:=offer.id;updated_version:=offer.version;target:=offer.state;

 else raise exception 'INVALID_INPUT';
 end if;

 if result is null then result:=jsonb_build_object('id',obj,'version',updated_version,'state',target,'replayed',false); end if;
 insert into public.jobkix_command_receipts(actor_user_id,idempotency_key,action,request_hash,result) values(actor,p_idempotency_key,p_action,req_hash,result);
 return result;
end $$;
revoke all on function public.jobkix_command(text,jsonb,integer,text) from public,anon,authenticated;
grant execute on function public.jobkix_command(text,jsonb,integer,text) to authenticated;
insert into public.jobkix_schema_versions(version) values(36) on conflict do nothing;
notify pgrst,'reload schema';


-- CANONICAL: 037_supply_robot_r1.sql
-- JobKix Supply Robot R1. Additive, human-controlled collection authority.

create table if not exists public.jobkix_robot_recipes(
 id uuid primary key default gen_random_uuid(),key text not null unique,name text not null,
 version integer not null default 1,current_revision integer not null default 1,active_revision integer,
 archived boolean not null default false,created_by uuid not null,updated_by uuid not null,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table if not exists public.jobkix_robot_recipe_versions(
 id uuid primary key default gen_random_uuid(),recipe_id uuid not null references public.jobkix_robot_recipes(id),revision integer not null,
 definition jsonb not null,hash text not null check(hash~'^[0-9a-f]{64}$'),verified_at timestamptz,verification jsonb,
 created_by uuid not null,created_at timestamptz not null default now(),unique(recipe_id,revision),check(definition->>'schema'='jobkix.robot.recipe/1'));
create table if not exists public.jobkix_robot_receipts(
 actor text not null,key uuid not null,action text not null,payload_hash text not null,result jsonb not null,created_at timestamptz not null default now(),primary key(actor,key));
create table if not exists public.jobkix_robot_control(
 id integer primary key check(id=1),version integer not null default 1,settings jsonb not null,updated_by uuid,updated_at timestamptz not null default now());
insert into public.jobkix_robot_control(id,settings) values(1,'{"globalPause":true,"browserSlots":1,"httpSlots":2,"perDomainSlots":1,"leaseSeconds":90,"heartbeatSeconds":10}') on conflict do nothing;
create table if not exists public.jobkix_robot_profiles(
 id uuid primary key default gen_random_uuid(),name text not null,source_id uuid not null references public.jobkix_supply_sources(id),config jsonb not null default '{}',
 version integer not null default 1,created_by uuid not null,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table if not exists public.jobkix_robot_sessions(
 id uuid primary key default gen_random_uuid(),actor uuid not null,source_id uuid not null references public.jobkix_supply_sources(id),profile_id uuid references public.jobkix_robot_profiles(id),
 recipe_id uuid references public.jobkix_robot_recipes(id),mission_id uuid references public.jobkix_supply_missions(id),
 state text not null default 'opening' check(state in('opening','active','paused','closed','failed')),config jsonb not null default '{}',error_code text,
 version integer not null default 1,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),expires_at timestamptz not null);
create unique index if not exists jobkix_robot_profile_lease on public.jobkix_robot_sessions(profile_id) where profile_id is not null and state in('opening','active','paused');
create table if not exists public.jobkix_robot_evidence(
 id uuid primary key,mission_id uuid references public.jobkix_supply_missions(id),session_id uuid references public.jobkix_robot_sessions(id),step_id text,
 url text not null,mime text not null,bytes bigint not null check(bytes>=0),sha256 text not null check(sha256~'^[0-9a-f]{64}$'),object_key text not null unique,
 redacted boolean not null default true,expires_at timestamptz not null,created_at timestamptz not null default now());
create table if not exists public.jobkix_robot_proposals(
 id uuid primary key default gen_random_uuid(),vacancy_id uuid not null references public.jobkix_supply_vacancies(id),content_hash text not null,payload jsonb not null,
 version integer not null default 1,state text not null default 'needs_review' check(state in('needs_review','approved','rejected','superseded')),
 created_at timestamptz not null default now(),reviewed_by uuid,reviewed_at timestamptz,unique(vacancy_id,content_hash));
create table if not exists public.jobkix_robot_publications(
 vacancy_id uuid primary key references public.jobkix_supply_vacancies(id),content_hash text not null,snapshot jsonb not null,
 approved_by uuid,approved_at timestamptz not null default now(),legacy boolean not null default false);
create table if not exists public.jobkix_robot_publication_history(
 id uuid primary key default gen_random_uuid(),vacancy_id uuid not null references public.jobkix_supply_vacancies(id),version integer not null,
 content_hash text not null,snapshot jsonb not null,approved_by uuid,approved_at timestamptz not null default now(),legacy boolean not null default false,unique(vacancy_id,version));
create table if not exists public.jobkix_robot_labels(
 key text primary key,name text not null,version integer not null default 1,created_by uuid not null,created_at timestamptz not null default now());
create table if not exists public.jobkix_robot_dictionaries(
 key text primary key,name text not null,entries jsonb not null default '{}',version integer not null default 1,created_by uuid not null,updated_at timestamptz not null default now());
create table if not exists public.jobkix_robot_seen(
 mission_id uuid not null references public.jobkix_supply_missions(id),identity text not null,content_hash text not null,
 created_at timestamptz not null default now(),primary key(mission_id,identity,content_hash));
create table if not exists public.jobkix_robot_duplicates(
 id uuid primary key default gen_random_uuid(),left_id uuid not null references public.jobkix_supply_vacancies(id),right_id uuid not null references public.jobkix_supply_vacancies(id),
 score integer not null check(score between 0 and 100),reason jsonb not null default '{}',state text not null default 'pending' check(state in('pending','linked','dismissed')),
 version integer not null default 1,reviewed_by uuid,created_at timestamptz not null default now(),unique(left_id,right_id),check(left_id<>right_id));
create table if not exists public.jobkix_robot_schedules(
 id uuid primary key default gen_random_uuid(),source_id uuid not null references public.jobkix_supply_sources(id),recipe_id uuid not null references public.jobkix_robot_recipes(id),
 revision integer not null,name text not null,enabled boolean not null default false,spec jsonb not null,variables jsonb not null default '{}',controls jsonb not null default '{}',
 profile_id uuid references public.jobkix_robot_profiles(id),priority integer not null default 50,next_due_at timestamptz,last_due_at timestamptz,last_status text,last_mission_id uuid,
 version integer not null default 1,created_by uuid not null,updated_at timestamptz not null default now());
alter table public.jobkix_robot_schedules add column if not exists failure_streak integer not null default 0;
create index if not exists jobkix_robot_schedule_due on public.jobkix_robot_schedules(next_due_at) where enabled;

alter table public.jobkix_supply_sources drop constraint if exists jobkix_supply_sources_kind_check;
alter table public.jobkix_supply_sources add constraint jobkix_supply_sources_kind_check check(kind in('api','scrapy','jobspy','browser'));
alter table public.jobkix_supply_sources alter column country drop not null;
alter table public.jobkix_supply_vacancies alter column country drop not null;
alter table public.jobkix_supply_missions alter column country drop not null;
alter table public.jobkix_supply_missions drop constraint if exists jobkix_supply_missions_state_check;
alter table public.jobkix_supply_missions add constraint jobkix_supply_missions_state_check check(state in('queued','running','pausing','paused','intervention_required','blocked','cancelling','cancelled','completed','partial','failed'));
alter table public.jobkix_supply_missions add column if not exists robot_recipe_id uuid references public.jobkix_robot_recipes(id);
alter table public.jobkix_supply_missions add column if not exists robot_recipe_version integer;
alter table public.jobkix_supply_missions add column if not exists robot_plan jsonb;
alter table public.jobkix_supply_missions add column if not exists robot_recoveries integer not null default 0;
alter table public.jobkix_supply_missions add column if not exists robot_controls jsonb not null default '{}';
alter table public.jobkix_supply_missions add column if not exists robot_variables jsonb not null default '{}';
alter table public.jobkix_supply_missions add column if not exists robot_checkpoint jsonb not null default '{}';
alter table public.jobkix_supply_missions add column if not exists robot_progress jsonb not null default '{}';
alter table public.jobkix_supply_missions add column if not exists robot_priority integer not null default 50;
alter table public.jobkix_supply_missions add column if not exists robot_fence bigint not null default 0;
alter table public.jobkix_supply_missions add column if not exists robot_due_at timestamptz not null default now();
alter table public.jobkix_supply_missions add column if not exists robot_version integer not null default 1;
alter table public.jobkix_supply_missions add column if not exists robot_profile_id uuid references public.jobkix_robot_profiles(id);
create index if not exists jobkix_robot_queue on public.jobkix_supply_missions(robot_due_at,robot_priority desc,created_at) where robot_recipe_id is not null and state in('queued','running');

do $$declare t record;begin
 for t in select tablename from pg_tables where schemaname='public' and tablename like 'jobkix_robot_%' loop
  execute format('alter table public.%I enable row level security',t.tablename);
  execute format('revoke all on public.%I from public,anon,authenticated',t.tablename);
  execute format('grant all on public.%I to service_role',t.tablename);
 end loop;
end $$;
create or replace function public.jobkix_robot_material(v jsonb) returns jsonb language sql immutable as $$
 select jsonb_build_object('title',v->'title','company',v->'company','country',v->'country','city',v->'city','canonical_url',v->'canonical_url',
 'description',v->'description','salary_text',v->'salary_text','work_mode',v->'work_mode','posted_at',v->'posted_at','normalized',v->'normalized');
$$;
insert into public.jobkix_robot_publications(vacancy_id,content_hash,snapshot,approved_by,legacy)
 select id,encode(digest(public.jobkix_robot_material(to_jsonb(v))::text,'sha256'),'hex'),to_jsonb(v),published_by,true from public.jobkix_supply_vacancies v where state='published' on conflict do nothing;
insert into public.jobkix_robot_publication_history(vacancy_id,version,content_hash,snapshot,approved_by,legacy)
 select vacancy_id,(snapshot->>'version')::integer,content_hash,snapshot,approved_by,legacy from public.jobkix_robot_publications on conflict do nothing;

create or replace function public.jobkix_robot_merge(n jsonb,old_n jsonb,protect boolean,url text) returns jsonb language plpgsql immutable as $$
declare result jsonb:=n;overrides jsonb:='{}';k text;editorial jsonb;scope jsonb;
begin
 foreach k in array array['settingId','occupationId','workSchedule','contractType','sponsorship','relocation'] loop
  if jsonb_typeof(old_n->'manualOverrides'->k)='string' then overrides:=overrides||jsonb_build_object(k,old_n->'manualOverrides'->k);
  elsif protect and coalesce(old_n->>k,'')<>'' then overrides:=overrides||jsonb_build_object(k,old_n->k);end if;
 end loop;
 result:=result||overrides||jsonb_build_object('manualOverrides',overrides);editorial:=old_n->'editorialOverrides';scope:=old_n->'nicheReview';
 if editorial->>'evidenceUrl'=url and old_n->>'editorialEvidenceUrl'=url and url like 'https://%' then
  result:=result||jsonb_build_object('duties',editorial->'duties','requirements',editorial->'requirements','editorialOverrides',editorial,'editorialEvidenceUrl',url);
 end if;
 if scope->>'evidenceUrl'=url and scope->'settingId'=result->'settingId' and scope->'occupationId'=result->'occupationId' then result:=result||jsonb_build_object('nicheReview',scope);end if;
 return result;
end $$;
create or replace function public.jobkix_robot_preserve_live() returns trigger language plpgsql as $$
declare incoming jsonb;h text;seen_at timestamptz;begin
 if old.state='published' and new.state='published' and current_setting('jobkix.robot.editorial',true) is distinct from 'yes'
 and public.jobkix_robot_material(to_jsonb(old))<>public.jobkix_robot_material(to_jsonb(new)) then
  incoming:=to_jsonb(new);h:=encode(digest(public.jobkix_robot_material(incoming)::text,'sha256'),'hex');seen_at:=new.last_seen;
  insert into public.jobkix_robot_proposals(vacancy_id,content_hash,payload) values(old.id,h,incoming) on conflict do nothing;
  new:=old;new.last_seen:=greatest(old.last_seen,seen_at);new.version:=old.version+1;new.updated_at:=now();
 end if;return new;
end $$;
drop trigger if exists jobkix_robot_preserve_live on public.jobkix_supply_vacancies;
create trigger jobkix_robot_preserve_live before update on public.jobkix_supply_vacancies for each row execute function public.jobkix_robot_preserve_live();

do $$begin
 if to_regprocedure('public.jobkix_supply_r4_decide_before_robot(uuid,integer,text,text,uuid,boolean)') is null then
  alter function public.jobkix_supply_r4_decide(uuid,integer,text,text,uuid,boolean) rename to jobkix_supply_r4_decide_before_robot;
 end if;
end $$;
create or replace function public.jobkix_supply_r4_decide(p_id uuid,p_version integer,p_action text,p_actor text,p_key uuid,p_automatic boolean default false)
 returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare result jsonb;v jsonb;h text;begin
 if p_automatic then return jsonb_build_object('ok',false,'code','EDITORIAL_APPROVAL_REQUIRED');end if;
 result:=public.jobkix_supply_r4_decide_before_robot(p_id,p_version,p_action,p_actor,p_key,false);
 if result->>'ok'='true' and p_action='published' then
  select to_jsonb(x) into v from public.jobkix_supply_vacancies x where id=p_id;
  h:=encode(digest(public.jobkix_robot_material(v)::text,'sha256'),'hex');
  insert into public.jobkix_robot_publications(vacancy_id,content_hash,snapshot,approved_by,legacy) values(p_id,h,v,p_actor::uuid,false)
  on conflict(vacancy_id) do update set content_hash=excluded.content_hash,snapshot=excluded.snapshot,approved_by=excluded.approved_by,approved_at=now(),legacy=false;
  insert into public.jobkix_robot_publication_history(vacancy_id,version,content_hash,snapshot,approved_by) values(p_id,(v->>'version')::integer,h,v,p_actor::uuid) on conflict do nothing;
 end if;return result;
end $$;
revoke all on function public.jobkix_supply_r4_decide_before_robot(uuid,integer,text,text,uuid,boolean) from public,anon,authenticated;
revoke all on function public.jobkix_supply_r4_decide(uuid,integer,text,text,uuid,boolean) from public,anon,authenticated;
grant execute on function public.jobkix_supply_r4_decide(uuid,integer,text,text,uuid,boolean) to service_role;

drop function if exists public.jobkix_robot_approve_publish(uuid,integer,uuid,uuid,uuid);
create or replace function public.jobkix_robot_approve_publish(p_id uuid,p_version integer,p_actor uuid,p_key uuid,p_proposal uuid default null,p_proposal_version integer default null)
 returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare prior public.jobkix_robot_receipts;v public.jobkix_supply_vacancies;proposal public.jobkix_robot_proposals;result jsonb;h text;failure jsonb;
begin
 h:=encode(digest(jsonb_build_array(p_id,p_version,p_proposal,p_proposal_version)::text,'sha256'),'hex');perform pg_advisory_xact_lock(hashtextextended(p_actor::text||':'||p_key::text,0));
 select * into prior from public.jobkix_robot_receipts where actor=p_actor::text and key=p_key;
 if found then if prior.action<>'approve_publish' or prior.payload_hash<>h then return jsonb_build_object('ok',false,'code','IDEMPOTENCY_CONFLICT');end if;return prior.result||'{"replayed":true}'::jsonb;end if;
 select * into v from public.jobkix_supply_vacancies where id=p_id for update;
 if not found then return jsonb_build_object('ok',false,'code','NOT_FOUND');end if;
 if v.version<>p_version then return jsonb_build_object('ok',false,'code','VERSION_CONFLICT');end if;
 begin
  perform set_config('jobkix.robot.editorial','yes',true);
  if p_proposal is not null then
   select * into proposal from public.jobkix_robot_proposals where id=p_proposal and vacancy_id=p_id and state='needs_review' for update;
   if not found then return jsonb_build_object('ok',false,'code','PROPOSAL_UNAVAILABLE');end if;if proposal.version is distinct from p_proposal_version then return jsonb_build_object('ok',false,'code','VERSION_CONFLICT');end if;
   update public.jobkix_supply_vacancies set title=proposal.payload->>'title',company=coalesce(proposal.payload->>'company',''),country=proposal.payload->>'country',city=coalesce(proposal.payload->>'city',''),canonical_url=proposal.payload->>'canonical_url',description=coalesce(proposal.payload->>'description',''),salary_text=coalesce(proposal.payload->>'salary_text',''),work_mode=coalesce(proposal.payload->>'work_mode',''),posted_at=proposal.payload->>'posted_at',normalized=proposal.payload->'normalized',raw=proposal.payload->'raw',quality_score=coalesce((proposal.payload->>'quality_score')::integer,0),state='approved',approved_by=p_actor,version=version+1 where id=p_id returning * into v;
  elsif v.state in('new','ready','needs_review') then
   if v.state='new' then update public.jobkix_supply_vacancies set state='needs_review' where id=p_id;end if;
   result:=public.jobkix_supply_r4_decide(p_id,v.version,'approved',p_actor::text,gen_random_uuid(),false);
   if result->>'ok'<>'true' then failure:=result;raise exception 'ROBOT_APPROVAL_FAILED';end if;
   select * into v from public.jobkix_supply_vacancies where id=p_id;
  end if;
  result:=public.jobkix_supply_r4_decide(p_id,v.version,'published',p_actor::text,gen_random_uuid(),false);
  if result->>'ok'<>'true' then failure:=result;raise exception 'ROBOT_PUBLICATION_FAILED';end if;
  if p_proposal is not null then update public.jobkix_robot_proposals set state=case when id=p_proposal then 'approved' else 'superseded' end,reviewed_by=p_actor,reviewed_at=now(),version=version+1 where vacancy_id=p_id and state='needs_review';end if;
  insert into public.jobkix_robot_receipts(actor,key,action,payload_hash,result) values(p_actor::text,p_key,'approve_publish',h,result);
  perform set_config('jobkix.robot.editorial','no',true);return result;
 exception when raise_exception then
  perform set_config('jobkix.robot.editorial','no',true);if failure is not null then return failure;end if;raise;
 end;
end $$;

create or replace function public.jobkix_robot_command(p_action text,p_body jsonb,p_actor uuid,p_key uuid)
 returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare prior public.jobkix_robot_receipts;h text;result jsonb;r public.jobkix_robot_recipes;rev public.jobkix_robot_recipe_versions;
 m public.jobkix_supply_missions;s public.jobkix_supply_sources;rid uuid;next_revision integer;definition jsonb;expected integer;src jsonb;cfg jsonb;
begin
 if p_actor is null or p_key is null then raise exception 'INVALID_INPUT';end if;
 h:=encode(digest(p_body::text,'sha256'),'hex');perform pg_advisory_xact_lock(hashtextextended(p_actor::text||':'||p_key::text,0));
 select * into prior from public.jobkix_robot_receipts where actor=p_actor::text and key=p_key;
 if found then if prior.action<>p_action or prior.payload_hash<>h then raise exception 'IDEMPOTENCY_CONFLICT';end if;return prior.result||'{"replayed":true}'::jsonb;end if;
 if p_action='recipe.save' then
  definition:=p_body->'definition';if definition->>'schema'<>'jobkix.robot.recipe/1' or jsonb_typeof(definition->'rows')<>'array' then raise exception 'RECIPE_INVALID';end if;
  if p_body->>'id' is not null then
   select * into r from public.jobkix_robot_recipes where id=(p_body->>'id')::uuid for update;
   if not found then raise exception 'NOT_FOUND';end if;if r.version<>(p_body->>'version')::integer then raise exception 'VERSION_CONFLICT';end if;
   if r.key<>definition->>'key' then raise exception 'RECIPE_KEY_IMMUTABLE';end if;rid:=r.id;next_revision:=r.current_revision+1;
   update public.jobkix_robot_recipes set current_revision=next_revision,name=p_body->>'name',version=version+1,updated_by=p_actor,updated_at=now() where id=rid;
  else rid:=gen_random_uuid();next_revision:=1;insert into public.jobkix_robot_recipes(id,key,name,created_by,updated_by) values(rid,definition->>'key',p_body->>'name',p_actor,p_actor);end if;
  insert into public.jobkix_robot_recipe_versions(recipe_id,revision,definition,hash,created_by) values(rid,next_revision,definition,p_body->>'hash',p_actor);
  result:=jsonb_build_object('id',rid,'revision',next_revision,'version',coalesce(r.version,0)+1,'disabled',true);
 elsif p_action in('recipe.promote','recipe.archive','recipe.restore') then
  select * into r from public.jobkix_robot_recipes where id=(p_body->>'id')::uuid for update;
  if not found then raise exception 'NOT_FOUND';end if;if r.version<>(p_body->>'version')::integer then raise exception 'VERSION_CONFLICT';end if;
  if p_action='recipe.promote' then
   select * into rev from public.jobkix_robot_recipe_versions where recipe_id=r.id and revision=(p_body->>'revision')::integer;
   if not found or rev.verified_at is null then raise exception 'VERIFICATION_REQUIRED';end if;
   update public.jobkix_robot_recipes set active_revision=rev.revision,archived=false,version=version+1,updated_by=p_actor,updated_at=now() where id=r.id;
  else update public.jobkix_robot_recipes set archived=p_action='recipe.archive',version=version+1,updated_by=p_actor,updated_at=now() where id=r.id;end if;result:=jsonb_build_object('id',r.id,'version',r.version+1);
 elsif p_action='source.save' then
  src:=p_body->'source';
  if src->>'id' is not null then
   select * into s from public.jobkix_supply_sources where id=(src->>'id')::uuid for update;
   if not found or s.version<>(src->>'expectedVersion')::integer then raise exception 'VERSION_CONFLICT';end if;
   update public.jobkix_supply_sources set name=src->>'name',kind=src->>'kind',country=nullif(src->>'country',''),endpoint=src->>'endpoint',config=src->'config',enabled=(src->>'enabled')::boolean,approved=(src->>'approved')::boolean,publication_mode=src->>'publicationMode',updated_by=p_actor,updated_at=now(),version=version+1 where id=s.id returning id,version into rid,expected;
  else
   insert into public.jobkix_supply_sources(name,kind,country,endpoint,config,approved,enabled,publication_mode,created_by,updated_by) values(src->>'name',src->>'kind',nullif(src->>'country',''),src->>'endpoint',src->'config',(src->>'approved')::boolean,(src->>'enabled')::boolean,src->>'publicationMode',p_actor,p_actor) returning id,version into rid,expected;
  end if;result:=jsonb_build_object('id',rid,'version',expected);
 elsif p_action='mission.launch' then
  select * into s from public.jobkix_supply_sources where id=(p_body->>'sourceId')::uuid for share;
  if not found or not s.approved or not s.enabled or s.archived_at is not null then raise exception 'SOURCE_UNAUTHORIZED';end if;
  select * into r from public.jobkix_robot_recipes where id=(p_body->>'recipeId')::uuid for share;
  if not found or r.archived then raise exception 'RECIPE_UNAVAILABLE';end if;
  select * into rev from public.jobkix_robot_recipe_versions where recipe_id=r.id and revision=(p_body->>'revision')::integer;
  if not found then raise exception 'NOT_FOUND';end if;
  if not coalesce((p_body->>'test')::boolean,false) and (rev.verified_at is null or r.active_revision is distinct from rev.revision or coalesce(rev.verification->'sources'->s.id::text,rev.verification)->>'sourceId' is distinct from s.id::text or (coalesce(rev.verification->'sources'->s.id::text,rev.verification)->>'sourceVersion')::integer is distinct from s.version) then raise exception 'VERIFICATION_REQUIRED';end if;
  if exists(select 1 from jsonb_array_elements(rev.definition->'rows') x where x->>'type'='recipe' and coalesce((x->'data'->>'exampleOnly')::boolean,false)) then raise exception 'EXAMPLE_ONLY';end if;
  if p_body->>'profileId' is not null and not exists(select 1 from public.jobkix_robot_profiles where id=(p_body->>'profileId')::uuid and source_id=s.id) then raise exception 'PROFILE_SCOPE_INVALID';end if;
  rid:=gen_random_uuid();insert into public.jobkix_supply_missions(id,source_id,country,config_snapshot,source_version,created_by,robot_recipe_id,robot_recipe_version,robot_plan,robot_controls,robot_variables,robot_priority,robot_due_at,robot_profile_id)
   values(rid,s.id,null,jsonb_build_object('protocol','jobkix.robot.worker/1','test',coalesce((p_body->>'test')::boolean,false),'recipeHash',rev.hash,'publication_mode',s.publication_mode),s.version,p_actor,r.id,rev.revision,rev.definition,p_body->'controls',coalesce(p_body->'variables','{}'),coalesce((p_body->>'priority')::integer,50),coalesce((p_body->>'dueAt')::timestamptz,now()),nullif(p_body->>'profileId','')::uuid);
  result:=jsonb_build_object('id',rid,'state','queued','version',1);
 elsif p_action in('mission.pause','mission.resume','mission.cancel','mission.retry','mission.configure') then
  select * into m from public.jobkix_supply_missions where id=(p_body->>'id')::uuid and robot_recipe_id is not null for update;
  if not found then raise exception 'NOT_FOUND';end if;if m.robot_version<>(p_body->>'version')::integer then raise exception 'VERSION_CONFLICT';end if;
  if p_action='mission.configure' then
   if m.state in('running','pausing','cancelling') then raise exception 'PAUSE_BEFORE_CONFIGURE';end if;
   update public.jobkix_supply_missions set robot_controls=p_body->'controls',robot_priority=coalesce((p_body->>'priority')::integer,robot_priority),robot_version=robot_version+1,updated_at=now() where id=m.id;
  else
   if p_action in('mission.resume','mission.retry') then
    select * into s from public.jobkix_supply_sources where id=m.source_id for share;
    select * into rev from public.jobkix_robot_recipe_versions where recipe_id=m.robot_recipe_id and revision=m.robot_recipe_version;
    if not s.approved or not s.enabled or s.archived_at is not null or not coalesce((m.config_snapshot->>'test')::boolean,false) and (coalesce(rev.verification->'sources'->s.id::text,rev.verification)->>'sourceId' is distinct from s.id::text or (coalesce(rev.verification->'sources'->s.id::text,rev.verification)->>'sourceVersion')::integer is distinct from s.version) then raise exception 'SOURCE_REVERIFICATION_REQUIRED';end if;
    update public.jobkix_supply_missions set source_version=s.version where id=m.id;
   end if;
   if p_action='mission.pause' and m.state not in('queued','running') or p_action='mission.resume' and m.state not in('paused','intervention_required','blocked','partial') or p_action='mission.retry' and m.state not in('failed','partial','blocked') or p_action='mission.cancel' and m.state in('completed','cancelled') then raise exception 'INVALID_TRANSITION';end if;
   update public.jobkix_supply_missions set state=case when p_action='mission.pause' then case when m.state='running' then 'pausing' else 'paused' end when p_action='mission.cancel' then case when m.state='running' then 'cancelling' else 'cancelled' end else 'queued' end,robot_version=robot_version+1,robot_due_at=now(),robot_recoveries=0,error_message=null,updated_at=now(),ended_at=null where id=m.id;
  end if;result:=jsonb_build_object('id',m.id,'version',m.robot_version+1);
 elsif p_action='controls.save' then
  select version into expected from public.jobkix_robot_control where id=1 for update;if expected<>(p_body->>'version')::integer then raise exception 'VERSION_CONFLICT';end if;
  update public.jobkix_robot_control set settings=p_body->'settings',version=version+1,updated_by=p_actor,updated_at=now() where id=1;
  update public.jobkix_supply_r3_control set global_pause=coalesce((p_body->'settings'->>'globalPause')::boolean,true),updated_by=p_actor::text,updated_at=now() where id=1;
  result:=jsonb_build_object('version',expected+1);
 elsif p_action='profile.save' then
  if p_body->>'id' is null then insert into public.jobkix_robot_profiles(name,source_id,config,created_by) values(p_body->>'name',(p_body->>'sourceId')::uuid,p_body->'config',p_actor) returning id,version into rid,expected;
  else update public.jobkix_robot_profiles set name=p_body->>'name',config=p_body->'config',version=version+1,updated_at=now() where id=(p_body->>'id')::uuid and version=(p_body->>'version')::integer returning id,version into rid,expected;if not found then raise exception 'VERSION_CONFLICT';end if;end if;result:=jsonb_build_object('id',rid,'version',expected);
 elsif p_action='label.save' then
  insert into public.jobkix_robot_labels(key,name,created_by) values(p_body->>'key',p_body->>'name',p_actor) on conflict(key) do update set name=excluded.name,version=jobkix_robot_labels.version+1;result:=jsonb_build_object('key',p_body->>'key');
 elsif p_action='dictionary.save' then
  if p_body->>'version' is not null then select version into expected from public.jobkix_robot_dictionaries where key=p_body->>'key' for update;if expected is distinct from (p_body->>'version')::integer then raise exception 'VERSION_CONFLICT';end if;end if;
  insert into public.jobkix_robot_dictionaries(key,name,entries,created_by) values(p_body->>'key',p_body->>'name',p_body->'entries',p_actor) on conflict(key) do update set name=excluded.name,entries=excluded.entries,version=jobkix_robot_dictionaries.version+1,updated_at=now();result:=jsonb_build_object('key',p_body->>'key');
 elsif p_action='schedule.save' then
  if coalesce((p_body->>'enabled')::boolean,false) and not exists(select 1 from public.jobkix_robot_recipe_versions v join public.jobkix_robot_recipes rr on rr.id=v.recipe_id join public.jobkix_supply_sources ss on ss.id=(p_body->>'sourceId')::uuid where v.recipe_id=(p_body->>'recipeId')::uuid and v.revision=(p_body->>'revision')::integer and v.verified_at is not null and rr.active_revision=v.revision and not rr.archived and ss.approved and ss.enabled and ss.archived_at is null and coalesce(v.verification->'sources'->ss.id::text,v.verification)->>'sourceId'=ss.id::text and (coalesce(v.verification->'sources'->ss.id::text,v.verification)->>'sourceVersion')::integer=ss.version) then raise exception 'VERIFICATION_REQUIRED';end if;
  if p_body->>'id' is null then
   insert into public.jobkix_robot_schedules(source_id,recipe_id,revision,name,enabled,spec,variables,controls,profile_id,priority,next_due_at,created_by) values((p_body->>'sourceId')::uuid,(p_body->>'recipeId')::uuid,(p_body->>'revision')::integer,p_body->>'name',(p_body->>'enabled')::boolean,p_body->'spec',p_body->'variables',p_body->'controls',nullif(p_body->>'profileId','')::uuid,coalesce((p_body->>'priority')::integer,50),(p_body->>'nextDueAt')::timestamptz,p_actor) returning id,version into rid,expected;
  else update public.jobkix_robot_schedules set source_id=(p_body->>'sourceId')::uuid,recipe_id=(p_body->>'recipeId')::uuid,revision=(p_body->>'revision')::integer,profile_id=nullif(p_body->>'profileId','')::uuid,name=p_body->>'name',enabled=(p_body->>'enabled')::boolean,spec=p_body->'spec',variables=p_body->'variables',controls=p_body->'controls',priority=(p_body->>'priority')::integer,next_due_at=(p_body->>'nextDueAt')::timestamptz,failure_streak=0,version=version+1,updated_at=now() where id=(p_body->>'id')::uuid and version=(p_body->>'version')::integer returning id,version into rid,expected;if not found then raise exception 'VERSION_CONFLICT';end if;end if;result:=jsonb_build_object('id',rid,'version',expected);
 elsif p_action='offer.prepare' then
  if p_body->>'proposalId' is not null then
   select version into expected from public.jobkix_robot_proposals where id=(p_body->>'proposalId')::uuid and vacancy_id=(p_body->>'id')::uuid and state='needs_review' for update;
   if expected is null or expected is distinct from (p_body->>'proposalVersion')::integer then raise exception 'VERSION_CONFLICT';end if;
   update public.jobkix_robot_proposals set payload=(payload||(p_body->'record')),version=version+1 where id=(p_body->>'proposalId')::uuid;
   result:=jsonb_build_object('id',p_body->>'id','proposalId',p_body->>'proposalId','version',expected+1);
  else
   select version into expected from public.jobkix_supply_vacancies where id=(p_body->>'id')::uuid and state not in('published','withdrawn') for update;
   if expected is null or expected is distinct from (p_body->>'version')::integer then raise exception 'VERSION_CONFLICT';end if;
   src:=p_body->'record';
   update public.jobkix_supply_vacancies set title=src->>'title',company=coalesce(src->>'company',''),country=nullif(src->>'country',''),city=coalesce(src->>'city',''),description=coalesce(src->>'description',''),salary_text=coalesce(src->>'salary_text',''),work_mode=coalesce(src->>'work_mode',''),normalized=src->'normalized',raw=src->'raw',quality_score=(src->>'quality_score')::integer,review_notes=coalesce(p_body->>'notes','Source-confirmed preparation'),state='needs_review',version=version+1,updated_at=now() where id=(p_body->>'id')::uuid;
   result:=jsonb_build_object('id',p_body->>'id','version',expected+1);
  end if;
 elsif p_action='proposal.reject' then
  update public.jobkix_robot_proposals set state='rejected',reviewed_by=p_actor,reviewed_at=now(),version=version+1 where id=(p_body->>'id')::uuid and version=(p_body->>'version')::integer and state='needs_review' returning id,version into rid,expected;if not found then raise exception 'VERSION_CONFLICT';end if;result:=jsonb_build_object('id',rid,'version',expected);
 elsif p_action='duplicate.resolve' then
  if p_body->>'state' not in('linked','dismissed') then raise exception 'INVALID_INPUT';end if;
  update public.jobkix_robot_duplicates set state=p_body->>'state',reviewed_by=p_actor,version=version+1 where id=(p_body->>'id')::uuid and version=(p_body->>'version')::integer returning id,version into rid,expected;if not found then raise exception 'VERSION_CONFLICT';end if;result:=jsonb_build_object('id',rid,'version',expected);
 else raise exception 'ACTION_UNSUPPORTED';end if;
 insert into public.jobkix_supply_events(actor,action,data) values(p_actor::text,'robot.'||p_action,p_body-'definition'-'variables'||jsonb_build_object('result',result));
 insert into public.jobkix_robot_receipts(actor,key,action,payload_hash,result) values(p_actor::text,p_key,p_action,h,result);return result||'{"ok":true}'::jsonb;
end $$;

create or replace function public.jobkix_robot_mode(p_plan jsonb) returns text language sql immutable security invoker set search_path=pg_catalog,public as $$
 select coalesce((select value->'data'->>'mode' from jsonb_array_elements(p_plan->'rows') where value->>'type'='recipe' limit 1),'browser');
$$;
create or replace function public.jobkix_robot_claim(p_worker text) returns setof public.jobkix_supply_missions language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare rid uuid;c jsonb;begin
 if p_worker!~'^[A-Za-z0-9_-]{4,128}$' then raise exception 'INVALID_WORKER';end if;
 perform pg_advisory_xact_lock(915202637);select settings into c from public.jobkix_robot_control where id=1;if coalesce((c->>'globalPause')::boolean,true) then return;end if;
 update public.jobkix_supply_missions m set state='blocked',error_message='SOURCE_REVERIFICATION_REQUIRED',robot_version=robot_version+1,updated_at=now() from public.jobkix_supply_sources s where m.source_id=s.id and m.robot_recipe_id is not null and m.state='queued' and (not s.approved or not s.enabled or s.archived_at is not null or s.version<>m.source_version);
 update public.jobkix_robot_sessions set state='closed',updated_at=now() where expires_at<now() and state in('opening','active','paused');
 update public.jobkix_supply_missions set state=case when state='pausing' then 'paused' when state='cancelling' then 'cancelled' else 'blocked' end,worker_id=null,lease_until=null,robot_version=robot_version+1,error_message='LEASE_RECOVERY_LIMIT',updated_at=now()
 where robot_recipe_id is not null and lease_until<now() and (state in('pausing','cancelling') or state='running' and robot_recoveries>=coalesce((c->>'retryLimit')::integer,3));
 select m.id into rid from public.jobkix_supply_missions m join public.jobkix_supply_sources s on s.id=m.source_id
 where m.robot_recipe_id is not null and s.approved and s.enabled and s.archived_at is null and s.version=m.source_version and (m.state='queued' or m.state='running' and m.lease_until<now()) and m.robot_due_at<=now()
 and (select count(*) from public.jobkix_supply_missions other where other.id<>m.id and other.robot_recipe_id is not null and other.state in('running','pausing','cancelling') and other.lease_until>now() and public.jobkix_robot_mode(other.robot_plan)=public.jobkix_robot_mode(m.robot_plan))
   +(case when public.jobkix_robot_mode(m.robot_plan)='browser' then (select count(*) from public.jobkix_robot_sessions bs where bs.mission_id is null and bs.state in('opening','active','paused') and bs.expires_at>now()) else 0 end)
   <case when public.jobkix_robot_mode(m.robot_plan)='http' then coalesce((c->>'httpSlots')::integer,2) else coalesce((c->>'browserSlots')::integer,1) end
 and (select count(*) from public.jobkix_supply_missions other join public.jobkix_supply_sources os on os.id=other.source_id where other.id<>m.id and other.robot_recipe_id is not null and other.state in('running','pausing','cancelling') and other.lease_until>now() and lower(split_part(split_part(os.endpoint,'://',2),'/',1))=lower(split_part(split_part(s.endpoint,'://',2),'/',1)))<coalesce((c->>'perDomainSlots')::integer,1)
 and not exists(select 1 from public.jobkix_robot_sessions bs where m.robot_profile_id is not null and bs.profile_id=m.robot_profile_id and bs.state in('opening','active','paused') and bs.expires_at>now())
 order by m.robot_priority+least(100,extract(epoch from(now()-m.created_at))/300) desc,m.created_at for update of m skip locked limit 1;
 if rid is null then return;end if;
 update public.jobkix_supply_missions set robot_recoveries=robot_recoveries+case when state='running' then 1 else 0 end,state='running',worker_id=p_worker,robot_fence=robot_fence+1,started_at=coalesce(started_at,now()),lease_until=now()+make_interval(secs=>coalesce((c->>'leaseSeconds')::integer,90)),attempts=attempts+1,robot_version=robot_version+1,updated_at=now() where id=rid;
 insert into public.jobkix_robot_sessions(id,actor,source_id,profile_id,recipe_id,mission_id,expires_at)
  select id,created_by,source_id,robot_profile_id,robot_recipe_id,id,lease_until from public.jobkix_supply_missions where id=rid
  on conflict(id) do update set state='opening',expires_at=excluded.expires_at,updated_at=now();
 return query select * from public.jobkix_supply_missions where id=rid;
end $$;

-- Portable token similarity; suggestions never merge or remove offers automatically.
create or replace function public.jobkix_robot_similarity(p_left text,p_right text) returns integer language sql immutable security invoker set search_path=pg_catalog,public as $$
 with a as(select distinct unnest(regexp_split_to_array(lower(trim(coalesce(p_left,''))),'[^[:alnum:]]+')) t),
 b as(select distinct unnest(regexp_split_to_array(lower(trim(coalesce(p_right,''))),'[^[:alnum:]]+')) t),
 u as(select t from a where t<>'' union select t from b where t<>''),i as(select t from a where t<>'' intersect select t from b where t<>'')
 select case when (select count(*) from u)=0 then 0 else ((select count(*) from i)*100/(select count(*) from u))::integer end;
$$;
create index if not exists jobkix_robot_duplicate_company_country on public.jobkix_supply_vacancies(lower(company),country) where state not in('rejected','withdrawn');

create or replace function public.jobkix_robot_worker(p_action text,p_body jsonb,p_worker text) returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare m public.jobkix_supply_missions;s public.jobkix_supply_sources;v jsonb;existing public.jobkix_supply_vacancies;result jsonb;h text;prior public.jobkix_robot_receipts;c jsonb;
 n_accepted integer:=0;n_duplicate integer:=0;next_state text;eid uuid;
begin
 select * into m from public.jobkix_supply_missions where id=(p_body->>'missionId')::uuid for update;
 if not found or m.robot_recipe_id is null or m.worker_id is distinct from p_worker or m.robot_fence is distinct from (p_body->>'fence')::bigint or m.lease_until<now() or m.state not in('running','pausing','cancelling') then raise exception 'LEASE_LOST';end if;
 select * into s from public.jobkix_supply_sources where id=m.source_id for share;select settings into c from public.jobkix_robot_control where id=1;
 if p_action='heartbeat' then
  update public.jobkix_supply_missions set robot_progress=coalesce(p_body->'progress',robot_progress),lease_until=now()+make_interval(secs=>coalesce((c->>'leaseSeconds')::integer,90)),updated_at=now() where id=m.id;
  update public.jobkix_robot_sessions set expires_at=now()+make_interval(secs=>coalesce((c->>'leaseSeconds')::integer,90)),updated_at=now() where id=m.id;
  return jsonb_build_object('state',case when not s.approved or not s.enabled or s.archived_at is not null or s.version<>m.source_version then 'blocked' when coalesce((c->>'globalPause')::boolean,true) then 'pausing' else m.state end);
 elsif p_action='checkpoint' then
  update public.jobkix_supply_missions set robot_checkpoint=p_body->'checkpoint',robot_progress=coalesce(p_body->'progress',robot_progress),updated_at=now() where id=m.id;return '{"saved":true}'::jsonb;
 elsif p_action='session.started' then update public.jobkix_robot_sessions set state='active',updated_at=now() where id=m.id;return '{"ok":true}'::jsonb;
 elsif p_action='evidence' then
  v:=p_body->'evidence';insert into public.jobkix_robot_evidence(id,mission_id,session_id,step_id,url,mime,bytes,sha256,object_key,redacted,expires_at)
   values((v->>'id')::uuid,m.id,m.id,v->>'stepId',v->>'url',v->>'mime',(v->>'bytes')::bigint,v->>'sha256',v->>'objectKey',true,(v->>'expiresAt')::timestamptz) on conflict do nothing;return jsonb_build_object('id',v->>'id');
 elsif p_action='finish' then
  next_state:=p_body->>'state';if next_state not in('completed','partial','paused','intervention_required','blocked','cancelled','failed','queued') then raise exception 'INVALID_TRANSITION';end if;
  if m.state='cancelling' then next_state:='cancelled';elsif m.state='pausing' then next_state:='paused';end if;if not s.approved or not s.enabled or s.archived_at is not null or s.version<>m.source_version then next_state:='blocked';end if;
  update public.jobkix_supply_missions set state=next_state,robot_checkpoint=coalesce(p_body->'checkpoint',robot_checkpoint),robot_progress=coalesce(p_body->'progress',robot_progress),error_message=left(p_body->>'error',450),lease_until=null,worker_id=null,robot_version=robot_version+1,ended_at=case when next_state='queued' then null else now() end,updated_at=now() where id=m.id;
  update public.jobkix_robot_sessions set state='closed',updated_at=now() where id=m.id;
  if next_state='completed' and coalesce((m.config_snapshot->>'test')::boolean,false) and m.accepted>0 and coalesce((p_body->>'assertionsPassed')::boolean,false) then
   update public.jobkix_robot_recipe_versions set verified_at=now(),verification=coalesce(verification,'{}')||jsonb_build_object('missionId',m.id,'sourceId',m.source_id,'sourceVersion',m.source_version,'progress',p_body->'progress','hash',m.config_snapshot->>'recipeHash','sources',coalesce(verification->'sources','{}')||jsonb_build_object(m.source_id::text,jsonb_build_object('missionId',m.id,'sourceId',m.source_id,'sourceVersion',m.source_version,'hash',m.config_snapshot->>'recipeHash'))) where recipe_id=m.robot_recipe_id and revision=m.robot_recipe_version and hash=m.config_snapshot->>'recipeHash';
  end if;
  insert into public.jobkix_supply_events(actor,action,mission_id,source_id,data) values(p_worker,'robot.mission.'||next_state,m.id,m.source_id,p_body-'checkpoint');return jsonb_build_object('state',next_state);
 end if;
 if p_action<>'batch' then raise exception 'ACTION_UNSUPPORTED';end if;
 if not s.approved or not s.enabled or s.archived_at is not null or s.version<>m.source_version or coalesce((c->>'globalPause')::boolean,true) or m.state<>'running' then raise exception 'SOURCE_UNAUTHORIZED';end if;
 h:=encode(digest((p_body->'items')::text,'sha256'),'hex');select * into prior from public.jobkix_robot_receipts where actor=p_worker and key=(p_body->>'key')::uuid;
 if found then if prior.payload_hash<>h or prior.action<>'batch:'||m.id::text then raise exception 'IDEMPOTENCY_CONFLICT';end if;return prior.result||'{"replayed":true}'::jsonb;end if;
 if jsonb_typeof(p_body->'items')<>'array' or jsonb_array_length(p_body->'items')>40 then raise exception 'BATCH_INVALID';end if;
 for v in select value from jsonb_array_elements(p_body->'items') loop
  insert into public.jobkix_robot_seen(mission_id,identity,content_hash) values(m.id,v->>'fingerprint',encode(digest(public.jobkix_robot_material(v)::text,'sha256'),'hex')) on conflict do nothing;
  if not found then n_duplicate:=n_duplicate+1;continue;end if;
  if not coalesce((m.config_snapshot->>'test')::boolean,false) then
   select * into existing from public.jobkix_supply_vacancies where source_id=m.source_id and ((nullif(v->>'external_ref','') is not null and external_ref=v->>'external_ref') or fingerprint=v->>'fingerprint') order by first_seen limit 1 for update;
   if existing.id is null then
    insert into public.jobkix_supply_vacancies(source_id,mission_id,fingerprint,external_ref,title,company,country,city,canonical_url,description,salary_text,work_mode,posted_at,raw,normalized,state,quality_score)
     values(m.source_id,m.id,v->>'fingerprint',v->>'external_ref',v->>'title',coalesce(v->>'company',''),nullif(v->>'country',''),coalesce(v->>'city',''),v->>'canonical_url',coalesce(v->>'description',''),coalesce(v->>'salary_text',''),coalesce(v->>'work_mode',''),v->>'posted_at',coalesce(v->'raw','{}'),coalesce(v->'normalized','{}'),'needs_review',(v->>'quality_score')::integer) returning id into eid;
   else
    eid:=existing.id;update public.jobkix_supply_vacancies set mission_id=m.id,title=v->>'title',company=coalesce(v->>'company',''),country=nullif(v->>'country',''),city=coalesce(v->>'city',''),canonical_url=v->>'canonical_url',description=coalesce(v->>'description',''),salary_text=coalesce(v->>'salary_text',''),work_mode=coalesce(v->>'work_mode',''),posted_at=v->>'posted_at',raw=coalesce(v->'raw','{}'),normalized=public.jobkix_robot_merge(coalesce(v->'normalized','{}'),existing.normalized,existing.review_notes<>'' or existing.state in('approved','published'),v->>'canonical_url'),last_seen=now(),quality_score=(v->>'quality_score')::integer,state=case when state in('published','rejected','withdrawn') then state else 'needs_review' end,version=version+1,updated_at=now() where id=existing.id;
   end if;
   insert into public.jobkix_robot_duplicates(left_id,right_id,score,reason)
    select least(eid,other.id),greatest(eid,other.id),public.jobkix_robot_similarity(other.title,v->>'title'),jsonb_build_object('match','similar title, same employer and country across sources','threshold',coalesce((c->>'duplicateThreshold')::integer,92)) from public.jobkix_supply_vacancies other
    where other.id<>eid and other.source_id<>m.source_id and public.jobkix_robot_similarity(other.title,v->>'title')>=coalesce((c->>'duplicateThreshold')::integer,92) and lower(other.company)=lower(v->>'company') and other.company<>'' and other.country is not distinct from nullif(v->>'country','') and other.state not in('rejected','withdrawn') on conflict do nothing;
  end if;n_accepted:=n_accepted+1;
 end loop;
 update public.jobkix_supply_missions set processed=processed+n_accepted+n_duplicate+coalesce((p_body->>'rejected')::integer,0),accepted=accepted+n_accepted,rejected=rejected+coalesce((p_body->>'rejected')::integer,0),updated_at=now() where id=m.id;
 result:=jsonb_build_object('accepted',n_accepted,'duplicates',n_duplicate,'test',coalesce((m.config_snapshot->>'test')::boolean,false));insert into public.jobkix_robot_receipts(actor,key,action,payload_hash,result) values(p_worker,(p_body->>'key')::uuid,'batch:'||m.id::text,h,result);return result;
end $$;

create or replace function public.jobkix_robot_schedule_dispatch(p_id uuid,p_due timestamptz,p_next timestamptz,p_skip boolean default false) returns jsonb
 language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare s public.jobkix_robot_schedules;result jsonb;c jsonb;begin
 select * into s from public.jobkix_robot_schedules where id=p_id for update;
 if not found or not s.enabled or s.next_due_at is distinct from p_due or s.next_due_at>now() then return '{"skipped":true}'::jsonb;end if;
 select settings into c from public.jobkix_robot_control where id=1;if coalesce((c->>'globalPause')::boolean,true) then return '{"paused":true}'::jsonb;end if;
 if p_skip or exists(select 1 from public.jobkix_supply_missions m where m.robot_recipe_id=s.recipe_id and m.source_id=s.source_id and m.state in('queued','running','pausing','cancelling')) then
  update public.jobkix_robot_schedules set next_due_at=p_next,last_due_at=p_due,last_status=case when p_skip then 'missed' when s.spec->>'overlap'='skip' then 'overlap_skipped' else 'overlap_coalesced' end,updated_at=now() where id=p_id;return '{"skipped":true}'::jsonb;
 end if;
 result:=public.jobkix_robot_command('mission.launch',jsonb_build_object('sourceId',s.source_id,'recipeId',s.recipe_id,'revision',s.revision,'profileId',s.profile_id,'controls',s.controls,'variables',s.variables,'priority',s.priority),s.created_by,gen_random_uuid());
 update public.jobkix_robot_schedules set next_due_at=p_next,last_due_at=p_due,last_status='queued',failure_streak=0,last_mission_id=(result->>'id')::uuid,updated_at=now() where id=p_id;
 return result;
end $$;

create or replace function public.jobkix_robot_schedule_failure(p_id uuid,p_due timestamptz,p_code text) returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare s public.jobkix_robot_schedules;c jsonb;n integer;blocked boolean;begin
 select * into s from public.jobkix_robot_schedules where id=p_id for update;
 if not found or not s.enabled or s.next_due_at is distinct from p_due then return '{"skipped":true}'::jsonb;end if;
 select settings into c from public.jobkix_robot_control where id=1;n:=s.failure_streak+1;blocked:=n>coalesce((s.spec->>'retryLimit')::integer,2);
 update public.jobkix_robot_schedules set failure_streak=n,enabled=not blocked,last_status=case when blocked then 'blocked:' else 'retry:' end||left(p_code,100),next_due_at=case when blocked then null else now()+make_interval(secs=>coalesce((c->>'backoffSeconds')::integer,30)*power(2,n-1)::integer) end,updated_at=now() where id=p_id;
 insert into public.jobkix_supply_events(actor,action,source_id,data) values('jobkix-robot-scheduler','robot.schedule.failure',s.source_id,jsonb_build_object('id',s.id,'attempt',n,'code',left(p_code,100),'blocked',blocked));
 return jsonb_build_object('blocked',blocked,'attempt',n);
end $$;

-- Legacy collectors never claim plans they do not understand.
create or replace function public.jobkix_supply_claim(p_worker text) returns setof public.jobkix_supply_missions language plpgsql security definer set search_path=public as $$
declare row_id uuid;begin
 if length(p_worker)<4 or length(p_worker)>128 then raise exception 'INVALID_WORKER';end if;
 update public.jobkix_supply_missions set state='failed',ended_at=now(),error_message='Worker lease exhausted after 3 attempts',updated_at=now() where robot_recipe_id is null and state='running' and lease_until<now() and attempts>=3;
 select id into row_id from public.jobkix_supply_missions where robot_recipe_id is null and (state='queued' or state='running' and lease_until<now() and attempts<3) order by created_at asc for update skip locked limit 1;
 if row_id is null then return;end if;
 return query update public.jobkix_supply_missions set state='running',worker_id=p_worker,started_at=now(),updated_at=now(),attempts=attempts+1,lease_until=now()+interval '15 minutes' where id=row_id returning *;
end $$;
do $$declare f record;begin
 for f in select p.oid::regprocedure signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'jobkix_robot_%' loop
  execute format('revoke all on function %s from public,anon,authenticated',f.signature);execute format('grant execute on function %s to service_role',f.signature);
 end loop;
end $$;
insert into public.jobkix_schema_versions(version) values(37) on conflict do nothing;

commit;
