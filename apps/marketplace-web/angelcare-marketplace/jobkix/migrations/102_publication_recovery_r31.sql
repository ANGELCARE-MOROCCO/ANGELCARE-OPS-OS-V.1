-- R31: evidence-only local repair plus bounded, operator-authorized recovery continuation.
begin;
set local lock_timeout='5s';

create or replace function public.jobkix_r31_source_fields(p_row public.jobkix_supply_vacancies)
returns public.jobkix_supply_vacancies language plpgsql stable set search_path=pg_catalog,public as $$
declare v public.jobkix_supply_vacancies:=p_row; r jsonb:=coalesce(p_row.raw,'{}'); n jsonb:=coalesce(p_row.normalized,'{}');
 t text; employer text; c text; evidence text; fields text[]:=array[]::text[];
begin
 if v.state not in ('new','ready','needs_review','approved') then return v;end if;
 if not public.jobkix_r3_https_url(v.canonical_url) then return v;end if;
 evidence:=coalesce(nullif(r->>'url',''),nullif(r->>'canonical_url',''),nullif(r->>'canonicalUrl',''));
 if evidence is distinct from v.canonical_url then return v;end if;
 t:=left(btrim(coalesce(r->>'title','')),240);
 employer:=left(btrim(coalesce(nullif(case when jsonb_typeof(r->'company')='string' then r->>'company' end,''),r#>>'{hiringOrganization,name}',r#>>'{company,name}','')),240);
 if length(btrim(coalesce(v.title,'')))<3 and length(t)>=3 and lower(t) not in ('unknown','n/a','null','job','untitled') then
  v.title:=t;fields:=array_append(fields,'title');
 end if;
 if length(btrim(coalesce(v.company,'')))<2 and length(employer)>=2 and lower(employer) not in ('unknown','n/a','na','null','undisclosed','confidential','not specified','employer undisclosed') then
  v.company:=employer;fields:=array_append(fields,'company');
 end if;
 -- Do not promote a mission-default country to source evidence. Only an exact observed
 -- country or a structured address from this exact listing may repair missing evidence.
 if n->>'countryEvidence' is distinct from 'source' then
  if r#>>'{_provenance,country,observed}'='true' and r#>>'{_provenance,country,url}'=v.canonical_url then c:=upper(btrim(r->>'country'));
  elsif jsonb_typeof(r->'jobLocation')='object' then
   c:=upper(btrim(coalesce(r#>>'{jobLocation,address,addressCountry,name}',case when jsonb_typeof(r#>'{jobLocation,address,addressCountry}')='string' then r#>>'{jobLocation,address,addressCountry}' end)));
  end if;
  if c=any(string_to_array('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW',' ')) then
   v.country:=c;n:=n||jsonb_build_object('countryEvidence','source');fields:=array_append(fields,'country');
  end if;
 end if;
 if cardinality(fields)>0 then
  v.quality_score:=least(100,coalesce(v.quality_score,0)+(case when 'title'=any(fields) then 25 else 0 end)+(case when 'company'=any(fields) then 20 else 0 end)+(case when 'country'=any(fields) then 5 else 0 end));
  v.normalized:=n||jsonb_build_object('r31Recovery',jsonb_build_object('fields',to_jsonb(fields),'evidenceUrl',v.canonical_url,'kind','stored-source'));
 end if;
 return v;
end $$;

create or replace function public.jobkix_r31_intake_repair()
returns trigger language plpgsql set search_path=pg_catalog,public as $$
begin
 new:=public.jobkix_r31_source_fields(new);
 return new;
end $$;
drop trigger if exists jobkix_r31_intake_repair on public.jobkix_supply_vacancies;
create trigger jobkix_r31_intake_repair before insert or update of raw on public.jobkix_supply_vacancies
 for each row execute function public.jobkix_r31_intake_repair();

create or replace function public.jobkix_r31_repair(p_id uuid,p_actor uuid)
returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare v public.jobkix_supply_vacancies; repaired public.jobkix_supply_vacancies;
begin
 select * into v from public.jobkix_supply_vacancies where id=p_id for update;
 if not found or p_actor is null then return jsonb_build_object('ok',false,'code','NOT_FOUND_OR_ACTOR_REQUIRED');end if;
 repaired:=public.jobkix_r31_source_fields(v);
 if (repaired.title,repaired.company,repaired.country,repaired.normalized) is not distinct from (v.title,v.company,v.country,v.normalized) then
  return jsonb_build_object('ok',true,'changed',false,'version',v.version);
 end if;
 update public.jobkix_supply_vacancies set title=repaired.title,company=repaired.company,country=repaired.country,
 normalized=repaired.normalized,quality_score=repaired.quality_score,version=version+1,updated_at=now() where id=p_id;
 insert into public.jobkix_supply_events(actor,action,source_id,mission_id,vacancy_id,data)
 values(p_actor::text,'vacancy.repaired.r31',v.source_id,v.mission_id,p_id,repaired.normalized->'r31Recovery');
 return jsonb_build_object('ok',true,'changed',true,'version',v.version+1,'evidence',repaired.normalized->'r31Recovery');
end $$;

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
   or coalesce(v.title,'') ~* '(\m(nanny|nannies|babysitter|babysitting|childcare|child care|daycare|childminder|crèche|creche|puéricultrice|nounou|pédiatre|pediatrician|paediatrician|preschool|pre-school|early childhood|kindergarten|montessori|assistante maternelle|petite enfance|garde d.enfants|early years|early learning|foundation stage|primary school|primary teacher|primary education|elementary school|elementary teacher|secondary school|secondary teacher|school teacher|special education teacher|special needs teacher|inclusion teacher|school counselor|school counsellor|school psychologist|school nurse|school principal|school librarian|enseignant du primaire|enseignante du primaire|école primaire|educación infantil|educación primaria|maestro de primaria|maestra de primaria|educador infantil|educadora infantil)\M|مربية أطفال|رعاية الأطفال|رياض الأطفال)'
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
 if p_proposal is null and prior_state<>'published' then
  perform public.jobkix_r31_repair(p_id,p_actor);
  select * into v from public.jobkix_supply_vacancies where id=p_id;
 end if;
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

-- A continuation is created only for an explicit operator publish request and a
-- successful source-recovery launch. It never authorizes all future vacancies.
create table if not exists public.jobkix_r31_recovery (
 vacancy_id uuid primary key references public.jobkix_supply_vacancies(id) on delete cascade,
 actor uuid not null, state text not null check(state in ('waiting','published','blocked','expired','cancelled')),
 last_version integer not null, attempts integer not null default 0,
 result jsonb not null default '{}', created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '48 hours', updated_at timestamptz not null default now()
);
alter table public.jobkix_r31_recovery enable row level security;
revoke all on public.jobkix_r31_recovery from public,anon,authenticated;
grant select,insert,update,delete on public.jobkix_r31_recovery to service_role;
create index if not exists jobkix_r31_waiting_idx on public.jobkix_r31_recovery(expires_at,vacancy_id) where state='waiting';

create or replace function public.jobkix_r31_track(p_ids uuid[],p_actor uuid)
returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare n integer;
begin
 if p_actor is null or coalesce(cardinality(p_ids),0) not between 1 and 20 then raise exception 'INVALID_INPUT';end if;
 insert into public.jobkix_r31_recovery(vacancy_id,actor,state,last_version)
 select v.id,p_actor,'waiting',-1 from public.jobkix_supply_vacancies v
 where v.id=any(p_ids) and v.state in ('new','ready','needs_review','approved')
 on conflict(vacancy_id) do update set actor=excluded.actor,state='waiting',last_version=excluded.last_version,
 attempts=0,result='{}',created_at=now(),expires_at=now()+interval '48 hours',updated_at=now()
 where jobkix_r31_recovery.state<>'waiting';
 get diagnostics n=row_count;
 return jsonb_build_object('tracked',(select count(*) from public.jobkix_r31_recovery where vacancy_id=any(p_ids) and state='waiting'),'newlyTracked',n);
end $$;

create or replace function public.jobkix_r31_retry_pending(p_limit integer default 20)
returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare q public.jobkix_r31_recovery; v public.jobkix_supply_vacancies; decision jsonb; next_state text; processed integer:=0;
begin
 for q in select r.* from public.jobkix_r31_recovery r join public.jobkix_supply_vacancies x on x.id=r.vacancy_id
  where r.state='waiting' and (r.expires_at<=now() or r.attempts>=8 or x.version<>r.last_version or x.state in ('published','rejected','withdrawn'))
  order by r.expires_at,r.vacancy_id limit greatest(1,least(20,coalesce(p_limit,20))) for update of r skip locked
 loop
  begin
   select * into v from public.jobkix_supply_vacancies where id=q.vacancy_id for update;
   decision:='{}';
   if v.state in ('rejected','withdrawn') then next_state:='cancelled';
   elsif q.expires_at<=now() or q.attempts>=8 then next_state:='expired';
   else
    decision:=public.jobkix_robot_approve_publish(v.id,v.version,q.actor,md5(q.vacancy_id::text||':'||q.created_at::text||':'||v.version::text)::uuid,null,null);
    if decision->>'ok'='true' and decision->>'state'='published' then next_state:='published';
    elsif decision->>'code'='PUBLICATION_NOT_ELIGIBLE' and not exists(
      select 1 from jsonb_array_elements_text(coalesce(decision#>'{assessment,reasons}','[]')) b(code)
      where b.code not in ('IDENTITY_INCOMPLETE','SOURCE_COUNTRY_REQUIRED','CHILD_SECTOR_EVIDENCE_REQUIRED','SOURCE_OBSERVATION_STALE','APPLICATION_DESTINATION_REQUIRED')
    ) then next_state:='waiting';
    else next_state:='blocked';end if;
   end if;
   select version into v.version from public.jobkix_supply_vacancies where id=q.vacancy_id;
   update public.jobkix_r31_recovery set state=next_state,result=decision,last_version=v.version,
    attempts=attempts+1,updated_at=now() where vacancy_id=q.vacancy_id;
   processed:=processed+1;
  exception when others then
   update public.jobkix_r31_recovery set state='blocked',result=jsonb_build_object('code',SQLSTATE),
    attempts=attempts+1,updated_at=now() where vacancy_id=q.vacancy_id;
  end;
 end loop;
 return jsonb_build_object('processed',processed);
end $$;

revoke all on function public.jobkix_r31_source_fields(public.jobkix_supply_vacancies),
 public.jobkix_r31_intake_repair(),public.jobkix_r31_repair(uuid,uuid),
 public.jobkix_r31_track(uuid[],uuid),public.jobkix_r31_retry_pending(integer)
 from public,anon,authenticated;
grant execute on function public.jobkix_r31_source_fields(public.jobkix_supply_vacancies),
 public.jobkix_r31_intake_repair(),public.jobkix_r31_repair(uuid,uuid),
 public.jobkix_r31_track(uuid[],uuid),public.jobkix_r31_retry_pending(integer) to service_role;
insert into public.jobkix_schema_versions(version) values(102) on conflict do nothing;
notify pgrst,'reload schema';
commit;
