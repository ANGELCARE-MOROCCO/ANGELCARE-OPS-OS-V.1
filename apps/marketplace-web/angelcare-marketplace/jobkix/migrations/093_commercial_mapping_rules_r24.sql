-- R24 editorial confirmation, reusable exact-source/title suggestions, reversible corrections.
begin;
create table if not exists public.jobkix_commercial_rules_r24(
 id uuid primary key default gen_random_uuid(),
 source_id uuid not null references public.jobkix_supply_sources(id),
 title_key text not null check(length(title_key) between 1 and 240),
 field text not null check(field in ('settingId','occupationId')),
 value text not null check(length(value) between 1 and 100),
 evidence_url text not null,
 enabled boolean not null default true,
 version integer not null default 1,
 created_by uuid not null,
 updated_by uuid not null,
 updated_at timestamptz not null default now(),
 unique(source_id,title_key,field)
);
alter table public.jobkix_commercial_rules_r24 enable row level security;
revoke all on public.jobkix_commercial_rules_r24 from public,anon,authenticated;
grant select,insert,update,delete on public.jobkix_commercial_rules_r24 to service_role;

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
  if coalesce(new_country,'')<>'' and new_country<>p_value then raise exception 'EXISTING_FIELD_CONFLICT';end if;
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

create or replace function public.jobkix_commercial_undo_r24(p_id uuid,p_version integer,p_actor uuid)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
declare v public.jobkix_supply_vacancies; previous jsonb; event_id bigint;
begin
 if p_actor is null then raise exception 'OPERATOR_ID_REQUIRED';end if;
 select * into strict v from public.jobkix_supply_vacancies where id=p_id for update;
 if v.version<>p_version then raise exception 'VERSION_CONFLICT';end if;
 if v.state not in ('new','ready','needs_review','approved') then raise exception 'INVALID_TRANSITION';end if;
 select e.id,e.data->'before' into event_id,previous from public.jobkix_supply_events e
 where e.vacancy_id=p_id and e.action in ('commercial.reconcile.r24','commercial.confirm.r24') and e.data->>'toVersion'=v.version::text
 order by e.id desc limit 1;
 if not found or previous is null then raise exception 'NO_REVERSIBLE_CORRECTION';end if;
 update public.jobkix_supply_vacancies set normalized=previous->'normalized',country=previous->>'country',quality_score=(previous->>'quality_score')::integer,version=version+1,updated_at=now() where id=p_id;
 insert into public.jobkix_supply_events(actor,action,source_id,mission_id,vacancy_id,data)
 values(p_actor::text,'commercial.undo.r24',v.source_id,v.mission_id,p_id,jsonb_build_object('reversedEvent',event_id,'fromVersion',v.version,'toVersion',v.version+1));
 return jsonb_build_object('ok',true,'id',p_id,'version',v.version+1,'assessment',public.jobkix_supply_r4_assess(p_id));
end $$;

create or replace function public.jobkix_commercial_rule_disable_r24(p_id uuid,p_version integer,p_actor uuid)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
begin
 if p_actor is null then raise exception 'OPERATOR_ID_REQUIRED';end if;
 update public.jobkix_commercial_rules_r24 set enabled=false,version=version+1,updated_by=p_actor,updated_at=now() where id=p_id and version=p_version;
 if not found then raise exception 'VERSION_CONFLICT';end if;
 return jsonb_build_object('ok',true);
end $$;
do $$declare f record;begin
 for f in select p.oid::regprocedure signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname in ('jobkix_commercial_confirm_r24','jobkix_commercial_undo_r24','jobkix_commercial_rule_disable_r24')
 loop execute format('revoke all on function %s from public,anon,authenticated',f.signature);
 execute format('grant execute on function %s to service_role',f.signature);end loop;
end $$;
notify pgrst,'reload schema';
commit;
