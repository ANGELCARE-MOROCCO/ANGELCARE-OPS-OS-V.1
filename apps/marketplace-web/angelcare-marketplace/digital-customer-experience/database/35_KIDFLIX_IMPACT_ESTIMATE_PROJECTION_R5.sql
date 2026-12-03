-- R5: explicitly disclosed estimates, independent of measured native engagement.
-- No existing batch is published by installing this migration.
begin;
set local statement_timeout='120s';
do $r5_prerequisite$
begin
 if to_regprocedure('public.ac_kidflix_impact_command(text,text,text,text,jsonb)') is null
 or to_regclass('public.ac_kidflix_impact_sources') is null
 or to_regprocedure('public.ac_kidflix_public_engagement_v1(uuid)') is null then
  raise exception 'KI_R4_REQUIRED';
 end if;
end;
$r5_prerequisite$;

create or replace function public.ac_kidflix_impact_is_allocated_estimate(p_tenant text,p_territory text,p_source text)
returns boolean language sql stable security definer set search_path=pg_catalog,public,pg_temp
as $r5_source$
 select coalesce(lower(p_source) !~ '(simulat|synthetic|(^|[^a-z])demo([^a-z]|$)|fixture|random|fabricat)'
 and (p_source='estimated_allocation_of_user_reported_totals' or exists(
 select 1 from public.ac_kidflix_impact_sources s
 where s.tenant_id is not distinct from p_tenant and s.territory_id is not distinct from p_territory
 and s.source_name=p_source and s.classification='estimate' and s.measurement_basis='aggregate')),false);
$r5_source$;

create or replace function public.ac_kidflix_impact_publish_estimates(p_tenant text,p_territory text,p_actor text,p_body jsonb,p_withdraw boolean)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp
as $r5_publish$
declare j public.ac_kidflix_impact_jobs; v_id uuid; v_ref text; v_reason text; v_rows bigint;
begin
 if nullif(btrim(p_actor),'') is null then raise exception 'KI_ACTOR_REQUIRED';end if;
 v_id:=(p_body->>'id')::uuid;
 v_ref:=btrim(coalesce(p_body->>'verificationRef',''));
 if char_length(regexp_replace(v_ref,'[[:space:]]','','g'))<10 or char_length(v_ref)>200 or v_ref~'[[:cntrl:]]'
 then raise exception 'KI_VERIFICATION_REFERENCE_REQUIRED';end if;
 v_reason:=coalesce(nullif(btrim(p_body->>'reason'),''),'Explicit public estimate publication');
 if char_length(v_reason)>2000 then raise exception 'KI_REASON_REQUIRED';end if;
 select * into j from public.ac_kidflix_impact_jobs x where x.id=v_id
 and x.tenant_id is not distinct from p_tenant and x.territory_id is not distinct from p_territory for update;
 if not found or j.version is distinct from (p_body->>'version')::int then raise exception 'KI_STALE_DOSSIER';end if;
 perform pg_advisory_xact_lock(hashtextextended('kidflix-impact-execution',0));
 if j.kind<>'historical' or j.state<>'completed' then raise exception 'KI_BATCH_NOT_COMPLETED';end if;
 if p_withdraw then
  if j.payload->'estimatePublication'->>'status' is distinct from 'published' then raise exception 'KI_ESTIMATE_NOT_PUBLISHED';end if;
 else
  if j.payload->'estimatePublication'->>'status'='published' then raise exception 'KI_ESTIMATE_ALREADY_PUBLISHED';end if;
  select count(*) into v_rows from public.ac_kidflix_historical_audience h where h.job_id=j.id and h.active;
  if v_rows=0 then raise exception 'KI_NO_ACTIVE_HISTORICAL_ROWS';end if;
  if exists(select 1 from public.ac_kidflix_historical_audience h
   left join public.ac_dce_records r on r.id=h.record_id
   where h.job_id=j.id and h.active and (
    h.metric not in('views','likes') or not public.ac_kidflix_impact_is_allocated_estimate(p_tenant,p_territory,h.source)
    or nullif(btrim(h.evidence_ref),'') is null or r.id is null or r.lifecycle='archived'
    or r.tenant_id is distinct from p_tenant or r.territory_id is distinct from p_territory
    or r.kind not in('experience','bundle')
    or not exists(select 1 from public.ac_dce_editions e join public.ac_dce_releases z on z.id=e.active_release_id and z.record_id=r.id
     where e.record_id=r.id and z.state='published' and e.locale in('fr','en','ar') and (h.language='all' or h.language=e.locale)
     and z.manifest->>'editionLocale'=e.locale and coalesce(z.manifest->'definition'->>'visibility','free')='free')
   )) then raise exception 'KI_ESTIMATE_SOURCE_OR_TARGET_NOT_ELIGIBLE';end if;
  -- Prevent repeated/overlapping allocations across sources and dossiers.
  if exists(select 1 from public.ac_kidflix_historical_audience a
   join public.ac_kidflix_historical_audience b on a.record_id=b.record_id and a.metric=b.metric and a.id<>b.id
    and a.period_start<b.period_end and a.period_end>b.period_start
    and (a.language=b.language or a.language='all' or b.language='all')
   join public.ac_kidflix_impact_jobs q on q.id=b.job_id
   where a.job_id=j.id and a.active and b.active and q.state='completed'
    and q.tenant_id is not distinct from p_tenant and q.territory_id is not distinct from p_territory
    and (b.job_id=j.id or q.payload->'estimatePublication'->>'status'='published'))
   then raise exception 'KI_ESTIMATE_PERIOD_OVERLAP';end if;
 end if;
 update public.ac_kidflix_impact_jobs set version=version+1,updated_at=now(),
  payload=payload||jsonb_build_object('estimatePublication',jsonb_build_object(
   'status',case when p_withdraw then 'withdrawn' else 'published' end,'reference',v_ref,'actor',p_actor,
   'recordedAt',now(),'basis','allocated_estimates_not_measured','sourceHash',payload->>'sourceHash'))
  where id=j.id returning * into j;
 insert into public.ac_kidflix_impact_events(job_id,actor,action,reason) values(j.id,p_actor,
  case when p_withdraw then 'estimate_withdrawal' else 'estimate_publication' end,v_ref||' | '||v_reason);
 return to_jsonb(j);
end;
$r5_publish$;

create or replace function public.ac_kidflix_impact_command_r5(p_tenant text,p_territory text,p_actor text,p_action text,p_body jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp
as $r5_command$
declare v_result jsonb;
begin
 if p_action in('publish_estimates','withdraw_estimates') then
  return public.ac_kidflix_impact_publish_estimates(p_tenant,p_territory,p_actor,p_body,p_action='withdraw_estimates');
 end if;
 v_result:=public.ac_kidflix_impact_command(p_tenant,p_territory,p_actor,p_action,p_body);
 if p_action='execute' and p_body->'publishEstimates'='true'::jsonb then
  return public.ac_kidflix_impact_publish_estimates(p_tenant,p_territory,p_actor,
   p_body||jsonb_build_object('version',v_result->'version'),false);
 end if;
 return v_result;
end;
$r5_command$;

-- Read-only, release-gated estimates. Never insert visitor events or reaction members.
create or replace function public.ac_kidflix_public_estimates_v1(p_release_id uuid)
returns jsonb language sql stable security definer set search_path=pg_catalog,public,pg_temp
as $r5_projection$
 with target as (
  select distinct r.id,r.tenant_id,r.territory_id from public.ac_dce_releases z
  join public.ac_dce_editions e on e.record_id=z.record_id and e.active_release_id=z.id
  join public.ac_dce_records r on r.id=z.record_id
  where z.id=p_release_id and z.state='published' and r.lifecycle<>'archived'
   and r.kind in('experience','bundle') and e.locale in('fr','en','ar')
   and z.manifest->>'editionLocale'=e.locale
   and coalesce(z.manifest->'definition'->>'visibility','free')='free'
 ), eligible as (
  select h.metric,h.total from target t
  join public.ac_kidflix_historical_audience h on h.record_id=t.id and h.active
  join public.ac_kidflix_impact_jobs j on j.id=h.job_id
  where j.kind='historical' and j.state='completed'
   and j.tenant_id is not distinct from t.tenant_id and j.territory_id is not distinct from t.territory_id
   and j.payload->'estimatePublication'->>'status'='published'
   and public.ac_kidflix_impact_is_allocated_estimate(t.tenant_id,t.territory_id,h.source)
   and h.metric in('views','likes')
 )
 select case when exists(select 1 from target) then jsonb_build_object(
  'estimatedViews',coalesce(sum(total) filter(where metric='views'),0),
  'estimatedLikes',coalesce(sum(total) filter(where metric='likes'),0),
  'basis','allocated_estimates_not_measured') else null end from eligible;
$r5_projection$;

revoke all on function public.ac_kidflix_impact_is_allocated_estimate(text,text,text),public.ac_kidflix_impact_publish_estimates(text,text,text,jsonb,boolean),public.ac_kidflix_impact_command_r5(text,text,text,text,jsonb),public.ac_kidflix_public_estimates_v1(uuid) from public,anon,authenticated,service_role;
grant execute on function public.ac_kidflix_impact_command_r5(text,text,text,text,jsonb),public.ac_kidflix_public_estimates_v1(uuid) to service_role;
notify pgrst,'reload schema';
commit;
