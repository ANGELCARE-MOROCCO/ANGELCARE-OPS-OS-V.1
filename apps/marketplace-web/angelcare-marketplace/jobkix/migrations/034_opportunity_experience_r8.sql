-- JOBKIX R8: approved opportunity experience; additive publication correctness.
-- Prerequisites: canonical 001–033 (never execute *_rollback_* files).
-- Does not rewrite offers, source configuration, applications or employer identities.
-- Public external offers with missing/invalid niche classification become unavailable until reviewed.
-- Existing R4 row locks, idempotency receipts and audit transactions remain authoritative.
begin;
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
commit;
