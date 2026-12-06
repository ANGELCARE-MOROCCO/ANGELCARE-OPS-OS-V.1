-- R30: canonical external publication, shared by robot, API and imports.
begin;
set local lock_timeout = '5s';

create or replace function public.jobkix_r30_apply_url(p_url text, p_config jsonb)
returns text language sql immutable set search_path=pg_catalog,public as $$
 select case when public.jobkix_r3_https_url(p_url) and (
  public.jobkix_r3_verified_apply_url(p_url,p_config->'officialApplyHosts')
  or p_url ~* '^https://(boards\.greenhouse\.io|job-boards\.greenhouse\.io|jobs\.lever\.co|jobs\.ashbyhq\.com|[a-z0-9-]+\.wd[0-9]+\.myworkdayjobs\.com)/[^?#]+'
 ) then p_url end
$$;
revoke all on function public.jobkix_r30_apply_url(text,jsonb) from public,anon,authenticated;
grant execute on function public.jobkix_r30_apply_url(text,jsonb) to service_role;

create or replace function public.jobkix_supply_r4_assess(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public as $$
declare
 v public.jobkix_supply_vacancies;
 s public.jobkix_supply_sources;
 n jsonb;
 reasons text[] := array[]::text[];
 warnings text[] := array[]::text[];
 original_url text;
 apply_url text;
 freshness_days integer := 60;
 has_setting boolean;
 has_occupation boolean;
begin
 select * into v from public.jobkix_supply_vacancies where id=p_id;
 if not found then
  return jsonb_build_object('id',p_id,'eligible',false,'reasons',jsonb_build_array('VACANCY_NOT_FOUND'));
 end if;
 select * into s from public.jobkix_supply_sources where id=v.source_id;
 n:=coalesce(v.normalized,'{}'::jsonb);

 if not found or s.approved is distinct from true or s.enabled is distinct from true or s.archived_at is not null then
  reasons:=array_append(reasons,'SOURCE_DISABLED_OR_UNAPPROVED');
 end if;
 if coalesce(s.publication_mode,'none') not in ('full','metadata') then
  reasons:=array_append(reasons,'PUBLICATION_RIGHTS_REQUIRED');
 end if;
 if length(btrim(coalesce(v.title,'')))<3 or length(btrim(coalesce(v.company,'')))<2 then
  reasons:=array_append(reasons,'IDENTITY_INCOMPLETE');
 end if;
 if coalesce(v.country,'') !~ '^[A-Z]{2}$' or (
   n->>'countryEvidence' is distinct from 'source'
   and n#>>'{countryEditorialEvidence,url}' is distinct from v.canonical_url
 ) then
  reasons:=array_append(reasons,'SOURCE_COUNTRY_REQUIRED');
 end if;

 has_setting:=exists(select 1 from public.jobkix_taxonomy
  where kind='setting' and status='published' and key=n->>'settingId');
 has_occupation:=exists(select 1 from public.jobkix_taxonomy
  where kind='occupation' and status='published' and key=n->>'occupationId');
 if not has_setting then warnings:=array_append(warnings,'SETTING_UNCLASSIFIED'); end if;
 if not has_occupation then warnings:=array_append(warnings,'OCCUPATION_UNCLASSIFIED'); end if;
 if not (
   public.jobkix_r8_child_sector(n,v.canonical_url)
   or (has_setting and n->>'settingId' in (
     'nurseries','preschool','primary-schools','secondary-colleges','international-schools',
     'pediatrics','maternity-neonatal','ngo-child-welfare','school-operations'
   ) and (
     not coalesce(n->'manualOverrides','{}'::jsonb)?'settingId'
     or (n#>>'{nicheReview,evidenceUrl}'=v.canonical_url and n#>>'{nicheReview,settingId}'=n->>'settingId')
   )) is true
   or (has_occupation and n->>'occupationId' in (
     'nanny','early-childhood-educator','montessori-guide','pediatrician','safeguarding-officer'
   ) and (
     not coalesce(n->'manualOverrides','{}'::jsonb)?'occupationId'
     or (n#>>'{nicheReview,evidenceUrl}'=v.canonical_url and n#>>'{nicheReview,occupationId}'=n->>'occupationId')
   )) is true
   or coalesce(v.title,'') ~* '(\m(nanny|nannies|babysitter|babysitting|childcare|child care|daycare|childminder|crèche|creche|puéricultrice|nounou|pédiatre|pediatrician|paediatrician|preschool|pre-school|early childhood|kindergarten|montessori|assistante maternelle|petite enfance|garde d.enfants)\M|مربية أطفال|رعاية الأطفال|رياض الأطفال)'
 ) then
  reasons:=array_append(reasons,'CHILD_SECTOR_EVIDENCE_REQUIRED');
 end if;

 if public.jobkix_r3_https_url(v.canonical_url) then original_url:=v.canonical_url; end if;
 if s.publication_mode='full' then apply_url:=public.jobkix_r30_apply_url(n->>'applicationUrl',s.config); end if;
 if original_url is null and apply_url is null then
  reasons:=array_append(reasons,'APPLICATION_DESTINATION_REQUIRED');
 elsif apply_url is null then
  warnings:=array_append(warnings,'ORIGINAL_VACANCY_LINK');
 end if;

 if s.config->>'publicationFreshnessDays' ~ '^(0|[1-9][0-9]{0,2})$' then
  freshness_days:=least(365,(s.config->>'publicationFreshnessDays')::integer);
 end if;
 if v.last_seen>now()+interval '5 minutes' or
  (freshness_days>0 and (v.last_seen is null or v.last_seen<now()-make_interval(days=>freshness_days))) then
  reasons:=array_append(reasons,'SOURCE_OBSERVATION_STALE');
 end if;
 if n->>'expiresAt' ~ '^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]\.\d{3}Z$' then
  if n->>'expiresAt'<=to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') then
   reasons:=array_append(reasons,'EXPIRED_VACANCY');
  end if;
 elsif nullif(n->>'expiresAt','') is not null then
  warnings:=array_append(warnings,'EXPIRY_UNCONFIRMED');
 end if;
 if v.state in ('rejected','withdrawn') then reasons:=array_append(reasons,'INVALID_TRANSITION'); end if;
 if exists(select 1 from public.jobkix_vacancies native where native.id=v.id) then
  reasons:=array_append(reasons,'NATIVE_ID_COLLISION');
 end if;
 return jsonb_build_object('id',v.id,'state',v.state,'version',v.version,'qualityScore',v.quality_score,
  'eligible',cardinality(reasons)=0,'reasons',to_jsonb(reasons),'warnings',to_jsonb(warnings),
  'publicationMode',s.publication_mode,'applicationUrl',apply_url,'originalUrl',original_url);
end $$;

revoke all on function public.jobkix_supply_r4_assess(uuid) from public,anon,authenticated;
grant execute on function public.jobkix_supply_r4_assess(uuid) to service_role;

create or replace function public.jobkix_commercial_confirm_r24(
 p_id uuid,p_version integer,p_actor uuid,p_field text,p_value text,p_evidence text,p_remember boolean default false
) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
declare v public.jobkix_supply_vacancies; n jsonb; overrides jsonb; new_country text; score integer;
begin
 if p_actor is null or p_field not in ('country','settingId','occupationId') or nullif(btrim(p_value),'') is null then raise exception 'INVALID_INPUT';end if;
 select * into strict v from public.jobkix_supply_vacancies where id=p_id for update;
 if v.version<>p_version then raise exception 'VERSION_CONFLICT';end if;
 if v.state not in ('new','ready','needs_review','approved') then raise exception 'INVALID_TRANSITION';end if;
 if p_evidence is distinct from v.canonical_url or not public.jobkix_r3_https_url(p_evidence) then raise exception 'EXACT_SOURCE_EVIDENCE_REQUIRED';end if;
 n:=coalesce(v.normalized,'{}'::jsonb);new_country:=v.country::text;
 if p_field='country' then
  if p_value !~ '^[A-Z]{2}$' then raise exception 'COUNTRY_INVALID';end if;
  if n->>'countryEvidence'='source' and coalesce(new_country,'')<>'' and new_country<>p_value then raise exception 'EXISTING_FIELD_CONFLICT';end if;
  if n->>'countryEvidence'='source' and new_country=p_value then return jsonb_build_object('ok',true,'unchanged',true,'version',v.version);end if;
  new_country:=p_value;
  n:=n||jsonb_build_object('countryEvidence','source','countryEditorialEvidence',jsonb_build_object('url',p_evidence,'actor',p_actor,'confirmedAt',now()));
 else
  if not exists(select 1 from public.jobkix_taxonomy where status='published' and key=p_value and kind=case when p_field='settingId' then 'setting' else 'occupation' end) then raise exception 'TAXONOMY_UNKNOWN';end if;
  if coalesce(n->>p_field,'') not in ('','unknown',p_value) then raise exception 'EXISTING_FIELD_CONFLICT';end if;
  if coalesce(n->'manualOverrides'->>p_field,'') not in ('','unknown',p_value) then raise exception 'EXISTING_FIELD_CONFLICT';end if;
  overrides:=coalesce(n->'manualOverrides','{}'::jsonb)||jsonb_build_object(p_field,p_value);
  n:=n||jsonb_build_object(p_field,p_value,'manualOverrides',overrides);
  n:=n||jsonb_build_object('nicheReview',jsonb_build_object('settingId',n->>'settingId','occupationId',n->>'occupationId','evidenceUrl',p_evidence,'actor',p_actor,'confirmedAt',now()));
  if p_remember then
   insert into public.jobkix_commercial_rules_r24(source_id,title_key,field,value,evidence_url,created_by,updated_by)
   values(v.source_id,lower(btrim(v.title)),p_field,p_value,p_evidence,p_actor,p_actor)
   on conflict(source_id,title_key,field) do update set value=excluded.value,evidence_url=excluded.evidence_url,enabled=true,version=jobkix_commercial_rules_r24.version+1,updated_by=p_actor,updated_at=now();
  end if;
 end if;
 score:=least(100,
 (case when coalesce(v.title,'')<>'' then 25 else 0 end)+
 (case when coalesce(v.company,'')<>'' then 20 else 0 end)+
 (case when coalesce(v.city,'')<>'' then 10 else 0 end)+
 (case when length(coalesce(v.description,''))>=120 then 20 else 0 end)+
 (case when (case when jsonb_typeof(n->'duties')='array' then jsonb_array_length(n->'duties') else 0 end)>0
 or (case when jsonb_typeof(n->'requirements')='array' then jsonb_array_length(n->'requirements') else 0 end)>0 then 10 else 0 end)+
 (case when coalesce(v.canonical_url,'')<>'' then 10 else 0 end)+
 (case when n->>'countryEvidence'='source' then 5 else 0 end));
 update public.jobkix_supply_vacancies set normalized=n,country=nullif(new_country,''),quality_score=score,version=version+1,updated_at=now() where id=v.id;
 insert into public.jobkix_supply_events(actor,action,source_id,mission_id,vacancy_id,data)
 values(p_actor::text,'commercial.confirm.r24',v.source_id,v.mission_id,v.id,
 jsonb_build_object('before',jsonb_build_object('normalized',v.normalized,'country',v.country,'quality_score',v.quality_score),'fromVersion',v.version,'toVersion',v.version+1,'field',p_field,'value',p_value,'evidenceUrl',p_evidence,'remember',p_remember));
 return jsonb_build_object('ok',true,'id',p_id,'version',v.version+1,'assessment',public.jobkix_supply_r4_assess(p_id));
end $$;


-- A fresh observation from the same listing may lack a usable country.
-- Retain an operator's exact-source confirmation until a new source fact replaces it.
create or replace function public.jobkix_r30_retain_confirmed_country()
returns trigger language plpgsql set search_path=pg_catalog,public as $$
begin
 if new.last_seen>old.last_seen and new.canonical_url=old.canonical_url
  and old.normalized#>>'{countryEditorialEvidence,url}'=old.canonical_url
  and new.normalized->>'countryEvidence' is distinct from 'source' then
  new.country:=old.country;
  new.normalized:=coalesce(new.normalized,'{}'::jsonb)||jsonb_build_object(
   'countryEvidence','source','countryEditorialEvidence',old.normalized->'countryEditorialEvidence');
 end if;
 return new;
end $$;
drop trigger if exists jobkix_r30_retain_confirmed_country on public.jobkix_supply_vacancies;
create trigger jobkix_r30_retain_confirmed_country before update on public.jobkix_supply_vacancies
 for each row execute function public.jobkix_r30_retain_confirmed_country();

create or replace function public.jobkix_r3_external_visible(p_vacancy uuid)
returns boolean language sql stable security definer set search_path=pg_catalog,public as $$
 select exists(select 1 from public.jobkix_supply_vacancies v
  where v.id=p_vacancy and v.state='published' and v.published_at is not null
  and public.jobkix_supply_r4_assess(v.id)->>'eligible'='true')
$$;

create or replace function public.jobkix_r3_external_public_vacancy(p_vacancy uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public as $$
declare v public.jobkix_supply_vacancies;s public.jobkix_supply_sources;
 n jsonb;rights_full boolean;pay jsonb;assessment jsonb;begin
 select * into v from public.jobkix_supply_vacancies where id=p_vacancy and state='published' and published_at is not null;
 if not found then return null; end if;
 assessment:=public.jobkix_supply_r4_assess(p_vacancy);
 if assessment->>'eligible' is distinct from 'true' then return null; end if;
 select * into s from public.jobkix_supply_sources where id=v.source_id;
 n:=v.normalized;rights_full:=s.publication_mode='full';
 if not rights_full then
  n:=jsonb_build_object('settingId',n->'settingId','occupationId',n->'occupationId','expiresAt',n->'expiresAt');
 end if;
 pay:=case when jsonb_typeof(n->'compensation')='object' then n->'compensation' else null end;
 return jsonb_build_object(
  'id',v.id,'version',v.version,'state','published','title',v.title,
  'sourceOrigin','external','jobkixSponsored',true,'sponsoredBy','JOBKIX',
  'externalApplyUrl',assessment->>'applicationUrl','originalSourceUrl',assessment->>'originalUrl',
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
  'compensation',pay,'salaryText',case when rights_full then v.salary_text else '' end,
  'overseasApplicants',coalesce(n->>'overseasApplicants','unknown'),
  'sponsorship',coalesce(n->>'sponsorship','unknown'),
  'relocation',coalesce(n->>'relocation','unknown'),
  'requiredDocument',false,'questions','[]'::jsonb,
  'sourceObservedAt',v.last_seen,'publishedAt',v.published_at,'expiresAt',n->>'expiresAt','updatedAt',v.updated_at,
  'identityReview',null
 );
end $$;

create or replace function public.jobkix_r3_external_matches(p_filters jsonb)
returns table(id uuid,published_at timestamptz,relevance real)
language sql stable security definer set search_path=pg_catalog,public as $$
 with matched_professions as (
  select distinct t.key from public.jobkix_taxonomy t,
  lateral unnest(array[t.key,t.source_name_en]||t.synonyms||array(select value from jsonb_each_text(t.localized_names))) term
  where t.kind='occupation' and t.status='published' and coalesce(p_filters->>'q','')<>''
   and public.jobkix_term_matches(term,p_filters->>'q')
 ), eligible as (
  select v.*,s.publication_mode,
   case when s.publication_mode='full' then v.description else '' end as public_description,
   case when s.publication_mode='full' then v.normalized
    else jsonb_build_object('settingId',v.normalized->'settingId','occupationId',v.normalized->'occupationId') end n
  from public.jobkix_supply_vacancies v join public.jobkix_supply_sources s on s.id=v.source_id
  where v.state='published' and public.jobkix_r3_external_visible(v.id)
 )
 select v.id,v.published_at,
  (case when coalesce(p_filters->>'q','')='' then 0 else
   ts_rank(to_tsvector('simple',v.title||' '||v.company||' '||v.public_description),plainto_tsquery('simple',p_filters->>'q')) end
   + coalesce(v.quality_score,0)*0.0001)::real relevance
 from eligible v
 where (
   coalesce(p_filters->>'q','')=''
   or to_tsvector('simple',v.title||' '||v.company||' '||v.public_description)@@plainto_tsquery('simple',p_filters->>'q')
   or position(lower(p_filters->>'q') in lower(v.title))>0
   or v.n->>'occupationId' in (select key from matched_professions)
 )
 and (coalesce(p_filters->>'reach','worldwide')='domestic' or nullif(p_filters->>'destination','') is null or v.country=p_filters->>'destination')
 and (coalesce(p_filters->>'reach','worldwide')<>'domestic' or (nullif(p_filters->>'origin','') is not null and v.country=p_filters->>'origin'))
 and (coalesce(p_filters->>'reach','worldwide')<>'abroad' or (nullif(p_filters->>'origin','') is not null and v.country<>p_filters->>'origin' and v.n->>'overseasApplicants'='yes'))
 and (nullif(p_filters->>'city','') is null or position(lower(p_filters->>'city') in lower(v.city))>0)
 and (nullif(p_filters->>'setting','') is null or v.n->>'settingId'=p_filters->>'setting')
 and (nullif(p_filters->>'occupation','') is null or v.n->>'occupationId'=p_filters->>'occupation')
 and nullif(p_filters->>'organizationId','') is null
 and (nullif(p_filters->>'workSchedule','') is null or v.n->>'workSchedule'=p_filters->>'workSchedule')
 and (nullif(p_filters->>'contractType','') is null or v.n->>'contractType'=p_filters->>'contractType')
 and (nullif(p_filters->>'workLocation','') is null or v.n->>'workLocation'=p_filters->>'workLocation')
 and (nullif(p_filters->>'language','') is null or (case when jsonb_typeof(v.n->'languages')='array' then v.n->'languages' else '[]'::jsonb end) ? (p_filters->>'language'))
 and (nullif(p_filters->>'ageCohort','') is null or (case when jsonb_typeof(v.n->'ageCohorts')='array' then v.n->'ageCohorts' else '[]'::jsonb end) ? (p_filters->>'ageCohort'))
 and (nullif(p_filters->>'sponsorship','') is null or v.n->>'sponsorship'=p_filters->>'sponsorship')
 and (nullif(p_filters->>'relocation','') is null or v.n->>'relocation'=p_filters->>'relocation')
 and (nullif(p_filters->>'salaryMinimum','') is null or (
   v.n#>>'{compensation,currency}'=p_filters->>'currency'
   and v.n#>>'{compensation,unit}'=p_filters->>'salaryUnit'
   and (case when (v.n#>>'{compensation,minimum}') ~ '^\d{1,10}(\.\d{1,2})?$'
        then (v.n#>>'{compensation,minimum}')::numeric else null end)
    >=(p_filters->>'salaryMinimum')::numeric))
$$;
revoke all on function public.jobkix_r3_external_matches(jsonb) from public,anon,authenticated;

create or replace function public.jobkix_supply_r4_decide_before_robot(
 p_id uuid,p_version integer,p_action text,p_actor text,p_key uuid,p_automatic boolean default false
) returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare
 v public.jobkix_supply_vacancies;
 prior public.jobkix_supply_r4_receipts;
 old_state text;
 receipt jsonb;
begin
 if nullif(btrim(p_actor),'') is null or p_key is null or p_id is null or p_version is null or
  p_automatic or p_action not in ('approved','rejected','needs_review','withdrawn') then
  return jsonb_build_object('ok',false,'code','INVALID_INPUT');
 end if;
 perform pg_advisory_xact_lock(hashtextextended(p_actor||':'||p_key::text,0));
 select * into prior from public.jobkix_supply_r4_receipts
  where actor=p_actor and idempotency_key=p_key;
 if found then
  if prior.vacancy_id<>p_id or prior.decision<>p_action then
   return jsonb_build_object('ok',false,'code','IDEMPOTENCY_CONFLICT');
  end if;
  return prior.result||jsonb_build_object('replayed',true);
 end if;
 select * into v from public.jobkix_supply_vacancies where id=p_id for update;
 if not found then return jsonb_build_object('ok',false,'code','NOT_FOUND'); end if;
 -- Replay after the row lock: concurrent retries must not become false version conflicts.
 select * into prior from public.jobkix_supply_r4_receipts where actor=p_actor and idempotency_key=p_key;
 if found then
  if prior.vacancy_id<>p_id or prior.decision<>p_action then
   return jsonb_build_object('ok',false,'code','IDEMPOTENCY_CONFLICT');
  end if;
  return prior.result||jsonb_build_object('replayed',true);
 end if;
 if v.version<>p_version then
  return jsonb_build_object('ok',false,'code','VERSION_CONFLICT','actualVersion',v.version);
 end if;
 old_state:=v.state;
 if not (
  (p_action='approved' and old_state in ('ready','needs_review'))
  or (p_action='rejected' and old_state in ('new','ready','needs_review','approved'))
  or (p_action='needs_review' and old_state in ('ready','approved'))
  or (p_action='withdrawn' and old_state='published')
 ) then
  return jsonb_build_object('ok',false,'code','INVALID_TRANSITION','state',old_state);
 end if;
 update public.jobkix_supply_vacancies set
  state=p_action,version=v.version+1,updated_at=now(),
  approved_by=case when p_action='approved' and not p_automatic then p_actor::uuid else approved_by end,
  published_at=case when p_action='withdrawn' then null else published_at end
 where id=p_id and version=p_version;
 if not found then return jsonb_build_object('ok',false,'code','VERSION_CONFLICT'); end if;
 receipt:=jsonb_build_object('ok',true,'id',p_id,'state',p_action,'version',p_version+1,
  'from',old_state,'replayed',false,'published',p_action='published');
 insert into public.jobkix_supply_events(actor,action,source_id,vacancy_id,data)
 values(p_actor,
  'vacancy.'||p_action,
  v.source_id,p_id,
  jsonb_build_object('from',old_state,'to',p_action,'version',p_version+1,'idempotencyKey',p_key,'automatic',p_automatic));
 insert into public.jobkix_supply_r4_receipts(actor,idempotency_key,vacancy_id,decision,result)
 values(p_actor,p_key,p_id,p_action,receipt);
 return receipt;
end $$;

create or replace function public.jobkix_robot_approve_publish(p_id uuid,p_version integer,p_actor uuid,p_key uuid,p_proposal uuid default null,p_proposal_version integer default null)
 returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare prior public.jobkix_robot_receipts;v public.jobkix_supply_vacancies;proposal public.jobkix_robot_proposals;result jsonb;h text;failure jsonb;assessment jsonb;snapshot jsonb;prior_state text;
begin
 if p_id is null or p_actor is null or p_key is null then return jsonb_build_object('ok',false,'code','INVALID_INPUT');end if;
 h:=encode(sha256(convert_to(jsonb_build_array(p_id,p_version,p_proposal,p_proposal_version)::text,'UTF8')),'hex');perform pg_advisory_xact_lock(hashtextextended(p_actor::text||':'||p_key::text,0));
 select * into prior from public.jobkix_robot_receipts where actor=p_actor::text and key=p_key;
 if found then if prior.action<>'approve_publish' or prior.payload_hash<>h then return jsonb_build_object('ok',false,'code','IDEMPOTENCY_CONFLICT');end if;return prior.result||'{"replayed":true}'::jsonb;end if;
 select * into v from public.jobkix_supply_vacancies where id=p_id for update;
 if not found then return jsonb_build_object('ok',false,'code','NOT_FOUND');end if;
 prior_state:=v.state;
 if p_proposal is not null and v.version is distinct from p_version then
  return jsonb_build_object('ok',false,'code','VERSION_CONFLICT','actualVersion',v.version);
 end if;
 if v.state not in ('new','ready','needs_review','approved','published') then
  return jsonb_build_object('ok',false,'code','INVALID_TRANSITION','state',v.state);
 end if;
 perform 1 from public.jobkix_supply_sources where id=v.source_id for share;
 begin
  perform set_config('jobkix.robot.editorial','yes',true);
  if p_proposal is not null then
   select * into proposal from public.jobkix_robot_proposals where id=p_proposal and vacancy_id=p_id and state='needs_review' for update;
   if not found then return jsonb_build_object('ok',false,'code','PROPOSAL_UNAVAILABLE');end if;if proposal.version is distinct from p_proposal_version then return jsonb_build_object('ok',false,'code','VERSION_CONFLICT');end if;
   update public.jobkix_supply_vacancies set title=proposal.payload->>'title',company=coalesce(proposal.payload->>'company',''),country=proposal.payload->>'country',city=coalesce(proposal.payload->>'city',''),canonical_url=proposal.payload->>'canonical_url',description=coalesce(proposal.payload->>'description',''),salary_text=coalesce(proposal.payload->>'salary_text',''),work_mode=coalesce(proposal.payload->>'work_mode',''),posted_at=proposal.payload->>'posted_at',normalized=proposal.payload->'normalized',raw=proposal.payload->'raw',quality_score=coalesce((proposal.payload->>'quality_score')::integer,0) where id=p_id returning * into v;
  end if;
  assessment:=public.jobkix_supply_r4_assess(p_id);
  if assessment->>'eligible' is distinct from 'true' then
   failure:=jsonb_build_object('ok',false,'code','PUBLICATION_NOT_ELIGIBLE','assessment',assessment);
   raise exception 'JOBKIX_PUBLICATION_BLOCKED';
  end if;
  if prior_state<>'published' or p_proposal is not null then
   update public.jobkix_supply_vacancies set state='published',published_at=coalesce(published_at,now()),
    published_by=p_actor,updated_at=now(),version=version+1
   where id=p_id returning to_jsonb(jobkix_supply_vacancies) into snapshot;
   insert into public.jobkix_robot_publications(vacancy_id,content_hash,snapshot,approved_by,legacy)
   values(p_id,encode(sha256(convert_to(public.jobkix_robot_material(snapshot)::text,'UTF8')),'hex'),snapshot,p_actor,false)
   on conflict(vacancy_id) do update set content_hash=excluded.content_hash,snapshot=excluded.snapshot,
    approved_by=excluded.approved_by,approved_at=now(),legacy=false;
   insert into public.jobkix_robot_publication_history(vacancy_id,version,content_hash,snapshot,approved_by)
   select pub.vacancy_id,(pub.snapshot->>'version')::integer,pub.content_hash,pub.snapshot,pub.approved_by
   from public.jobkix_robot_publications pub where pub.vacancy_id=p_id
   on conflict do nothing;
   insert into public.jobkix_supply_events(actor,action,source_id,mission_id,vacancy_id,data)
   values(p_actor::text,'vacancy.published.r30',v.source_id,v.mission_id,p_id,
    jsonb_build_object('from',prior_state,'version',snapshot->'version','idempotencyKey',p_key,'proposalId',p_proposal));
  else
   snapshot:=to_jsonb(v);
  end if;
  result:=jsonb_build_object('ok',true,'id',p_id,'state','published','published',true,
   'version',snapshot->'version','from',prior_state,'replayed',false,
   'alreadyPublished',prior_state='published' and p_proposal is null,
   'assessment',assessment,'refreshedVersion',p_version is distinct from v.version);
  if p_proposal is not null then update public.jobkix_robot_proposals set state=case when id=p_proposal then 'approved' else 'superseded' end,reviewed_by=p_actor,reviewed_at=now(),version=version+1 where vacancy_id=p_id and state='needs_review';end if;
  insert into public.jobkix_robot_receipts(actor,key,action,payload_hash,result) values(p_actor::text,p_key,'approve_publish',h,result);
  perform set_config('jobkix.robot.editorial','no',true);return result;
 exception when raise_exception then
  perform set_config('jobkix.robot.editorial','no',true);if failure is not null then return failure;end if;raise;
 end;
end $$;


revoke all on function public.jobkix_robot_approve_publish(uuid,integer,uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.jobkix_robot_approve_publish(uuid,integer,uuid,uuid,uuid,integer) to service_role;

-- API/CSV and older clients enter the same writer through this compatibility RPC.
create or replace function public.jobkix_supply_r4_decide(
 p_id uuid,p_version integer,p_action text,p_actor text,p_key uuid,p_automatic boolean default false
) returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
begin
 if p_automatic then return jsonb_build_object('ok',false,'code','EDITORIAL_APPROVAL_REQUIRED'); end if;
 if p_action='published' then
  return public.jobkix_robot_approve_publish(p_id,p_version,p_actor::uuid,p_key,null,null);
 end if;
 return public.jobkix_supply_r4_decide_before_robot(p_id,p_version,p_action,p_actor,p_key,false);
end $$;

create or replace function public.jobkix_commercial_job_finish_r24(
 p_job uuid,p_vacancy uuid,p_token uuid,p_patch jsonb default '{}',p_country text default null,p_suggestions jsonb default '[]',p_error text default null
) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
declare j public.jobkix_commercial_jobs_r24; i public.jobkix_commercial_job_items_r24; v public.jobkix_supply_vacancies; v_result jsonb; final_state text:='done'; receipt_key uuid;
begin
 -- Serialize only the short per-item final transaction for a job.
 select * into strict j from public.jobkix_commercial_jobs_r24 where id=p_job for update;
 select * into strict i from public.jobkix_commercial_job_items_r24 where job_id=p_job and vacancy_id=p_vacancy for update;
 if i.state<>'running' or i.claim_token is distinct from p_token or i.lease_until<now() then raise exception 'LEASE_LOST';end if;
 if j.state='cancelled' then
  update public.jobkix_commercial_job_items_r24 set state='cancelled',claim_token=null,lease_until=null,updated_at=now() where job_id=p_job and vacancy_id=p_vacancy;
  return jsonb_build_object('ok',true,'cancelled',true);
 end if;
 begin
  if p_error is not null then raise exception '%',left(p_error,300);end if;
  select * into strict v from public.jobkix_supply_vacancies where id=p_vacancy for update;
  if j.action<>'publish' and v.version<>i.expected_version then raise exception 'VERSION_CONFLICT';end if;
  if v.state not in ('new','ready','needs_review','approved') and not (j.action='publish' and v.state='published') then raise exception 'INVALID_TRANSITION';end if;
  case j.action
   when 'assess' then v_result:=public.jobkix_supply_r4_assess(v.id);
   when 'preview' then v_result:=jsonb_build_object('ok',true,'patch',p_patch,'country',p_country,'ruleSuggestions',p_suggestions,'version',v.version);
   when 'reconcile' then v_result:=public.jobkix_commercial_reconcile_r24(v.id,v.version,j.actor,p_patch,p_country);
   when 'confirm' then v_result:=public.jobkix_commercial_confirm_r24(v.id,v.version,j.actor,j.payload->>'field',j.payload->>'value',i.evidence_url,coalesce((j.payload->>'remember')::boolean,false));
   when 'undo' then v_result:=public.jobkix_commercial_undo_r24(v.id,v.version,j.actor);
   when 'publish' then
    receipt_key:=md5(p_job::text||':'||p_vacancy::text)::uuid;
    v_result:=public.jobkix_robot_approve_publish(v.id,i.expected_version,j.actor,receipt_key,null,null);
    if v_result->>'ok' is distinct from 'true' then final_state:='failed';end if;
  end case;
  v_result:=coalesce(v_result,'{}')||jsonb_build_object('title',v.title);
 exception when others then
  final_state:='failed';v_result:=jsonb_build_object('ok',false,'code',SQLSTATE,'message',left(SQLERRM,300),'title',v.title);
 end;
 update public.jobkix_commercial_job_items_r24 set state=final_state,result=coalesce(v_result,'{}'),claim_token=null,lease_until=null,updated_at=now() where job_id=p_job and vacancy_id=p_vacancy;
 update public.jobkix_commercial_jobs_r24 set state=case
  when exists(select 1 from public.jobkix_commercial_job_items_r24 x where x.job_id=p_job and x.state in ('queued','running')) then 'running'
  when exists(select 1 from public.jobkix_commercial_job_items_r24 x where x.job_id=p_job and x.state='failed') then 'completed_with_errors'
  else 'completed' end,updated_at=now() where id=p_job;
 return jsonb_build_object('ok',true,'state',final_state,'result',v_result);
end $$;


create or replace function public.jobkix_r30_external_list(p_country text,p_limit integer)
returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $$
 select coalesce(jsonb_agg(offer order by x.published_at desc,x.id),'[]'::jsonb)
 from (
  select v.id,v.published_at,public.jobkix_r3_external_public_vacancy(v.id) offer
  from public.jobkix_supply_vacancies v
  where v.state='published' and (p_country is null or v.country=p_country)
  and public.jobkix_r3_external_visible(v.id)
  order by v.published_at desc,v.id
  limit greatest(1,least(100,p_limit))
 ) x
$$;
revoke all on function public.jobkix_r30_external_list(text,integer) from public,anon,authenticated;
grant execute on function public.jobkix_r30_external_list(text,integer) to service_role;

create or replace function public.jobkix_commercial_job_retry_r24(p_job uuid,p_actor uuid)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
declare n integer; operation text;
begin
 if p_actor is null then raise exception 'OPERATOR_ID_REQUIRED';end if;
 select action into operation from public.jobkix_commercial_jobs_r24 where id=p_job and state='completed_with_errors' for update;
 if not found then raise exception 'INVALID_TRANSITION';end if;
 update public.jobkix_commercial_job_items_r24 i set state='queued',result='{}',claim_token=null,lease_until=null,updated_at=now()
 from public.jobkix_supply_vacancies v where i.job_id=p_job and i.state='failed' and v.id=i.vacancy_id and (operation='publish' or v.version=i.expected_version);
 get diagnostics n=row_count;
 if n=0 then raise exception 'NO_RETRYABLE_ITEMS';end if;
 update public.jobkix_commercial_jobs_r24 set state='queued',updated_at=now() where id=p_job;
 return jsonb_build_object('ok',true,'requeued',n);
end $$;
create or replace function public.jobkix_public_geography(p_country text default null,p_city text default null,p_query text default '',p_page integer default 1,p_origin text default null,p_abroad boolean default false) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public as $$
declare result jsonb;begin
 if (p_origin is not null and p_origin!~'^[A-Z]{2}$') or p_page is null or p_page not between 1 and 10000 or length(coalesce(p_query,''))>240 or (p_country is not null and p_country!~'^[A-Z]{2}$') or (p_city is not null and p_city!~'^[a-f0-9]{16}$') then raise exception 'INVALID_INPUT';end if;
 -- Historical published coarse geography is safe; mutable private draft fields are never used.
 with places as (
  select v.public_snapshot->>'country' as country,trim(v.public_snapshot->>'city') as city,coalesce(v.public_snapshot->>'region','') as region,
    (public.jobkix_job_eligible(v.id) and (not p_abroad or (p_origin is not null and v.country<>p_origin and v.overseas_applicants='yes'))) as active
  from public.jobkix_vacancies v join public.jobkix_organizations o on o.id=v.organization_id
  where v.public_snapshot is not null and v.published_version is not null and v.state<>'suspended'
    and o.status='active' and o.public_profile_approved_at is not null
    and v.public_snapshot->>'country' is not null
  union all
  select v.country::text,trim(v.city),case when s.publication_mode='full' then coalesce(v.normalized->>'region','') else '' end,true
  from public.jobkix_supply_vacancies v join public.jobkix_supply_sources s on s.id=v.source_id
  where v.state='published' and v.country is not null and public.jobkix_r3_external_visible(v.id)
    and (not p_abroad or (p_origin is not null and v.country<>p_origin and s.publication_mode='full' and v.normalized->>'overseasApplicants'='yes'))
 ),
 cities as (select country,min(city) as name,min(region) as region,substr(encode(sha256(convert_to(country||':'||lower(trim(city)),'UTF8')),'hex'),1,16) as key,count(*) filter(where active) as opportunity_count from places where city<>'' group by country,lower(trim(city))),
 matched_cities as (select * from cities where (p_country is null or country=p_country) and (p_city is null or key=p_city) and position(lower(coalesce(p_query,'')) in lower(name||' '||region))>0),
 paged_cities as (select * from matched_cities order by opportunity_count desc,name,key offset (p_page-1)*24 limit 24),
 countries as (select country,count(*) filter(where active) as opportunity_count from places group by country)
 select jsonb_build_object('countries',coalesce((select jsonb_agg(jsonb_build_object('code',country,'opportunityCount',opportunity_count) order by opportunity_count desc,country) from countries),'[]'),
 'cities',coalesce((select jsonb_agg(jsonb_build_object('key',key,'name',name,'country',country,'region',region,'opportunityCount',opportunity_count) order by opportunity_count desc,name,key) from paged_cities),'[]'),'cityTotal',(select count(*) from matched_cities),'cityPage',p_page,'cityPageSize',24) into result;return result;
end $$;

create or replace function public.jobkix_sitemap_page(p_page integer default 1) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public as $$
declare result jsonb;begin
 if p_page is null or p_page not between 1 and 50000 then raise exception 'INVALID_INPUT';end if;
 with languages as (select unnest(array['en','fr','es','hi','tl','id','ar']) as locale),
 reviewed as (select d.slug,d.kind,e.locale,e.published_at from public.jobkix_editorial_documents d join public.jobkix_editorial_editions e on e.document_id=d.id
  where e.status='published' and e.source_revision=d.source_revision and e.source_hash=d.source_hash and e.reviewed_hash=e.content_hash and e.reviewed_by is not null),
 documents as (select locale,case
  when kind='legal' and slug~'^[a-z0-9][a-z0-9-]{1,100}$' then 'legal/'||slug
  when kind='guide' and slug~'^[a-z0-9][a-z0-9-]{1,179}$' then 'resources/'||slug
  when kind='help' and slug='contact' then 'contact'
  when kind='help' and slug~'^[a-z0-9][a-z0-9-]{1,179}$' then 'help/'||slug
  when kind='sector' and slug~'^sectors/[a-z0-9-]+$' and exists(select 1 from public.jobkix_taxonomy where kind='setting' and key=split_part(slug,'/',2) and status='published') then slug
  when kind='profession' and slug~'^professions/[a-z0-9-]+$' and exists(select 1 from public.jobkix_taxonomy where kind='occupation' and key=split_part(slug,'/',2) and status='published') then slug
  when kind='country' and slug~'^country/[a-z]{2}$' then 'countries/'||split_part(slug,'/',2)
  when kind='city' and slug~'^city/[a-z]{2}/[a-f0-9]{16}$' and exists(select 1 from public.jobkix_vacancies v where v.public_snapshot->>'country'=upper(split_part(slug,'/',2)) and substr(encode(sha256(convert_to((v.public_snapshot->>'country')||':'||lower(trim(v.public_snapshot->>'city')),'UTF8')),'hex'),1,16)=split_part(slug,'/',3)) then 'countries/'||split_part(slug,'/',2)||'/'||split_part(slug,'/',3)
  when kind='front' and slug='home' then '' when kind='front' and slug='careers-abroad' then 'abroad'
  when kind='front' and slug in ('for-jobseekers','for-employers','how-it-works','about','contact') then slug
  when kind='trust' and slug='trust-safety' then 'trust'
  when kind='front' and slug~'^employer/[0-9a-f-]{36}$' and exists(select 1 from public.jobkix_organizations o where o.id::text=split_part(slug,'/',2) and o.status='active' and o.public_profile_approved_at is not null) then 'employers/'||split_part(slug,'/',2)
  end as path,published_at as modified from reviewed),
 static as (select l.locale,p.path,null::timestamptz as modified from languages l cross join unnest(array['','for-jobseekers','for-employers','how-it-works','report']) p(path)),
 directories as (select l.locale,p.path,null::timestamptz as modified from languages l cross join lateral (
  select 'jobs' as path where exists(select 1 from public.jobkix_vacancies v where public.jobkix_job_eligible(v.id))
   or exists(select 1 from public.jobkix_supply_vacancies v where v.state='published' and public.jobkix_r3_external_visible(v.id))
  union all select 'sectors' where exists(select 1 from public.jobkix_taxonomy where kind='setting' and status='published')
  union all select 'professions' where exists(select 1 from public.jobkix_taxonomy where kind='occupation' and status='published')
  union all select 'countries' where exists(select 1 from public.jobkix_vacancies where public_snapshot is not null)
   or exists(select 1 from public.jobkix_supply_vacancies v where v.state='published' and public.jobkix_r3_external_visible(v.id))
  union all select 'employers' where exists(select 1 from public.jobkix_organizations where status='active' and public_profile_approved_at is not null)
  union all select 'resources' where exists(select 1 from reviewed where kind='guide' and locale=l.locale)
  union all select 'help' where exists(select 1 from reviewed where kind='help' and locale=l.locale)
  union all select 'reviews' where (public.jobkix_public_reputation('review',l.locale,'{}',1)->>'total')::integer>0
  union all select 'salaries' where (public.jobkix_public_reputation('salary',l.locale,'{}',1)->>'total')::integer>0
 )p),
 jobs as (select l.locale,'jobs/'||v.id::text as path,v.updated_at as modified from public.jobkix_vacancies v cross join languages l where public.jobkix_job_eligible(v.id)
  union all select l.locale,'jobs/'||v.id::text,v.updated_at
  from (select id,updated_at from public.jobkix_supply_vacancies
   where state='published' and public.jobkix_r3_external_visible(id)) v cross join languages l),
 combined as (select * from documents where path is not null union all select * from static union all select * from directories union all select * from jobs),
 entries as (select '/jobkix/'||locale||case when path='' then '' else '/'||path end as path,max(modified) as modified from combined group by locale,path),
 paged as (select * from entries order by path offset (p_page-1)*1000 limit 1000)
 select jsonb_build_object('items',coalesce((select jsonb_agg(jsonb_build_object('path',path,'modified',modified) order by path) from paged),'[]'),'total',(select count(*) from entries),'page',p_page,'pageSize',1000) into result;return result;
end $$;

grant execute on function public.jobkix_r3_external_public_vacancy(uuid) to service_role;

insert into public.jobkix_schema_versions(version) values(101) on conflict do nothing;
notify pgrst,'reload schema';
commit;
