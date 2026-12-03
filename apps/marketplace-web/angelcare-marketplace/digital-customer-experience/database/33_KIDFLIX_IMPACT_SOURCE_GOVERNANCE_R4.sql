-- R4: one-operator source governance and recovery, preserving original measurements.
-- All imported aggregates remain separate from measured native engagement.
-- Reconciliation compares against native evidence; it never creates visitor events or reactions.
begin;
set local statement_timeout='120s';
do $$begin
 if to_regprocedure('public.ac_kidflix_impact_command(text,text,text,text,jsonb)') is null or to_regclass('public.ac_kidflix_historical_audience') is null then raise exception 'KI_R3_REQUIRED';end if;
end$$;
create table if not exists public.ac_kidflix_impact_sources(
 id uuid primary key default gen_random_uuid(),
 tenant_id text, territory_id text, source_name text not null,
 classification text not null check(classification in('measured_export','estimate','simulation')),
 measurement_basis text not null check(measurement_basis in('consented_unique_visitors','active_reactions','aggregate','unknown')),
 evidence_reference text not null check(char_length(evidence_reference) between 10 and 200),
 description text not null default '', actor text not null, created_at timestamptz not null default now()
);
create unique index if not exists ac_kidflix_impact_sources_scope_name on public.ac_kidflix_impact_sources((tenant_id is null),coalesce(tenant_id,''),(territory_id is null),coalesce(territory_id,''),source_name);
alter table public.ac_kidflix_impact_sources enable row level security;
revoke all on public.ac_kidflix_impact_sources from public,anon,authenticated,service_role;
create or replace function public.ac_kidflix_impact_source_class(p_tenant text,p_territory text,p_source text) returns text
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select case when lower(coalesce(p_source,'')) ~ '(estimat|simulat|synthetic|(^|[^a-z])demo([^a-z]|$)|fixture|random)' then 'estimate_or_simulation'
 else coalesce((select s.classification from public.ac_kidflix_impact_sources s where s.tenant_id is not distinct from p_tenant and s.territory_id is not distinct from p_territory and s.source_name=p_source),'unclassified') end
$$;
-- Reports return aggregate comparisons only, never subjects. A numerical match
-- is not proof that imported subjects are identical or disjoint.
create or replace function public.ac_kidflix_impact_reconciliation(p_tenant text,p_territory text,p_job uuid) returns jsonb
language plpgsql volatile security definer set search_path=pg_catalog,public,pg_temp as $$
declare v_job public.ac_kidflix_impact_jobs; v_rows jsonb; v_summary jsonb;
begin
 select * into strict v_job from public.ac_kidflix_impact_jobs j where j.id=p_job and j.tenant_id is not distinct from p_tenant and j.territory_id is not distinct from p_territory;
 if v_job.kind<>'historical' or v_job.state<>'completed' then raise exception 'KI_BATCH_NOT_COMPLETED';end if;
 with items as (
  select h.*,r.key experience_key,
   public.ac_kidflix_impact_source_class(p_tenant,p_territory,h.source) classification,
   coalesce(s.measurement_basis,'unknown') measurement_basis
  from public.ac_kidflix_historical_audience h
  join public.ac_dce_records r on r.id=h.record_id
  left join public.ac_kidflix_impact_sources s on s.source_name=h.source and s.tenant_id is not distinct from p_tenant and s.territory_id is not distinct from p_territory
  where h.job_id=p_job and h.active and r.tenant_id is not distinct from p_tenant and r.territory_id is not distinct from p_territory
 ), compared as (
  select i.*,case when i.metric in('views','unique_visitors','starts') then
   (select count(distinct a.subject_key) from public.ac_dce_activity_v2 a
    where a.record_id=i.record_id and a.environment='production'
      and a.tenant_id is not distinct from p_tenant and a.territory_id is not distinct from p_territory
      and a.action=case when i.metric='starts' then 'start' else 'discover' end
      and a.occurred_at>=i.period_start and a.occurred_at<i.period_end
      and (i.language='all' or exists(select 1 from public.ac_dce_releases z where z.id=a.release_id and z.record_id=i.record_id and z.manifest->>'editionLocale'=i.language)))
  else null end native_period_count,
  case when i.metric='likes' then coalesce((select l.total from public.ac_kidflix_love_totals l where l.record_id=i.record_id),0) else null end native_current_likes
  from items i
 ), assessed as (
  select c.*,case
   when c.classification in('estimate','simulation','estimate_or_simulation') then 'private_estimate_only'
   when c.classification='unclassified' then 'source_classification_required'
   when c.metric in('views','unique_visitors','starts') and c.measurement_basis='consented_unique_visitors' and c.native_period_count=c.total then 'native_count_match_not_additive'
   else 'original_measurement_evidence_required'
  end reconciliation_status from compared c
 )
 select coalesce(jsonb_agg(jsonb_build_object('row_id',id,'experience_id',record_id,'experience_key',experience_key,'source',source,'source_id',source_id,'metric',metric,'language',language,'count',total,'period_start',period_start,'period_end',period_end,'evidence_ref',evidence_ref,'classification',classification,'measurement_basis',measurement_basis,'native_period_count',native_period_count,'native_current_likes',native_current_likes,'status',reconciliation_status) order by experience_key,metric,language,source_id),'[]'),
 jsonb_build_object('rows',count(*),'experiences',count(distinct record_id),'imported_views',coalesce(sum(total) filter(where metric='views'),0),'imported_likes',coalesce(sum(total) filter(where metric='likes'),0),'private_estimate_rows',count(*) filter(where reconciliation_status='private_estimate_only'),'native_count_matches',count(*) filter(where reconciliation_status='native_count_match_not_additive'),'unresolved_rows',count(*) filter(where reconciliation_status in('source_classification_required','original_measurement_evidence_required')),'public_counter_addition',0)
 into v_rows,v_summary from assessed;
 return jsonb_build_object('batch_id',p_job,'version',v_job.version,'summary',v_summary,'rows',v_rows,'public_counters_unchanged',true);
end$$;
revoke all on function public.ac_kidflix_impact_source_class(text,text,text),public.ac_kidflix_impact_reconciliation(text,text,uuid) from public,anon,authenticated,service_role;
create or replace function public.ac_kidflix_impact_command(p_tenant text,p_territory text,p_actor text,p_action text,p_body jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare j public.ac_kidflix_impact_jobs; row_data jsonb; normalized jsonb:='[]'; target jsonb; inv jsonb; v_job_id uuid; start_at timestamptz; end_at timestamptz; v_metric text; v_source text; sid text; lang text; n bigint; evidence text; rid uuid; v_reason text; v_verification_ref text; v_report jsonb; v_class text; v_basis text; v_source_row public.ac_kidflix_impact_sources; v_title text; v_kind text; i int:=0;
begin
 if nullif(p_actor,'') is null then raise exception 'KI_ACTOR_REQUIRED';end if;
 if p_action='sources' then
  return coalesce((select jsonb_agg(jsonb_build_object('source_name',q.source_name,'classification',public.ac_kidflix_impact_source_class(p_tenant,p_territory,q.source_name),'registered',s.id is not null,'measurement_basis',coalesce(s.measurement_basis,'unknown'),'evidence_reference',s.evidence_reference,'description',s.description,'actor',s.actor,'created_at',s.created_at) order by q.source_name)
   from (select h.source source_name from public.ac_kidflix_historical_audience h join public.ac_kidflix_impact_jobs x on x.id=h.job_id where x.tenant_id is not distinct from p_tenant and x.territory_id is not distinct from p_territory
   union select s2.source_name from public.ac_kidflix_impact_sources s2 where s2.tenant_id is not distinct from p_tenant and s2.territory_id is not distinct from p_territory) q
   left join public.ac_kidflix_impact_sources s on s.source_name=q.source_name and s.tenant_id is not distinct from p_tenant and s.territory_id is not distinct from p_territory),'[]');
 end if;
 if p_action='register_source' then
  v_source:=btrim(coalesce(p_body->>'source',''));v_class:=p_body->>'classification';v_basis:=p_body->>'measurementBasis';v_verification_ref:=btrim(coalesce(p_body->>'verificationRef',''));
  if char_length(v_source) not between 1 and 250 or v_class is null or v_class not in('measured_export','estimate','simulation') or v_basis is null or v_basis not in('consented_unique_visitors','active_reactions','aggregate','unknown') or char_length(coalesce(p_body->>'description',''))>2000 then raise exception 'KI_SOURCE_INVALID';end if;
  if char_length(regexp_replace(v_verification_ref,'[[:space:]]','','g'))<10 or char_length(v_verification_ref)>200 or v_verification_ref~'[[:cntrl:]]' then raise exception 'KI_VERIFICATION_REFERENCE_REQUIRED';end if;
  if public.ac_kidflix_impact_source_class(p_tenant,p_territory,v_source)='estimate_or_simulation' and v_class='measured_export' then raise exception 'KI_ESTIMATE_CANNOT_BE_MEASURED';end if;
  if v_class<>'measured_export' and v_basis not in('aggregate','unknown') then raise exception 'KI_SOURCE_BASIS_INVALID';end if;
  perform pg_advisory_xact_lock(hashtextextended('kidflix-impact-execution',0));
  select * into v_source_row from public.ac_kidflix_impact_sources s where s.tenant_id is not distinct from p_tenant and s.territory_id is not distinct from p_territory and s.source_name=v_source;
  if found then raise exception 'KI_SOURCE_ALREADY_REGISTERED';end if;
  insert into public.ac_kidflix_impact_sources(tenant_id,territory_id,source_name,classification,measurement_basis,evidence_reference,description,actor)
   values(p_tenant,p_territory,v_source,v_class,v_basis,v_verification_ref,coalesce(p_body->>'description',''),p_actor) returning * into v_source_row;
  return to_jsonb(v_source_row);
 end if;
 if p_action='inventory' then return public.ac_kidflix_impact_inventory(p_tenant,p_territory);end if;
 if p_action='jobs' then return coalesce((select jsonb_agg(to_jsonb(q) order by q.created_at desc) from (select id,title,kind,state,version,actor,reason,created_at,updated_at from public.ac_kidflix_impact_jobs where tenant_id is not distinct from p_tenant and territory_id is not distinct from p_territory order by created_at desc limit 500) q),'[]');end if;
 if p_action='historical' then return coalesce((select jsonb_agg(to_jsonb(q) order by q.period_end desc) from (select h.* from public.ac_kidflix_historical_audience h join public.ac_kidflix_impact_jobs dossier on dossier.id=h.job_id where dossier.tenant_id is not distinct from p_tenant and dossier.territory_id is not distinct from p_territory order by h.period_end desc limit 5000)q),'[]');end if;
 if p_action='recipes' then return coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc) from public.ac_kidflix_impact_recipes r where r.tenant_id is not distinct from p_tenant and r.territory_id is not distinct from p_territory and r.actor=p_actor),'[]');end if;
 if p_action='recipe' then
 if length(trim(coalesce(p_body->>'title',''))) not between 3 and 160 or jsonb_typeof(p_body->'config') is distinct from 'object' then raise exception 'KI_RECIPE_INVALID';end if;
 insert into public.ac_kidflix_impact_recipes(tenant_id,territory_id,actor,name,config) values(p_tenant,p_territory,p_actor,p_body->>'title',p_body->'config');return jsonb_build_object('saved',true);end if;
 v_job_id:=(p_body->>'id')::uuid;
 if p_action='reconciliation' then return public.ac_kidflix_impact_reconciliation(p_tenant,p_territory,v_job_id);end if;
 if p_action='job' then select * into j from public.ac_kidflix_impact_jobs x where x.id=v_job_id and x.tenant_id is not distinct from p_tenant and x.territory_id is not distinct from p_territory;
 if not found then raise exception 'KI_NOT_FOUND';end if;
 return to_jsonb(j)||jsonb_build_object('events',coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at) from public.ac_kidflix_impact_events a where a.job_id=j.id),'[]'));end if;
 if p_action='preview' then
 v_title:=trim(coalesce(p_body->>'title',''));v_kind:=p_body->>'kind';
 if v_job_id is null or length(v_title) not between 3 and 160 or v_kind is null or v_kind not in('historical','demo') or jsonb_typeof(p_body->'rows') is distinct from 'array' or jsonb_array_length(p_body->'rows') not between 1 and 5000 then raise exception 'KI_INVALID_DOSSIER';end if;
 if v_kind='historical' and coalesce(p_body->>'sourceHash','')!~'^[a-f0-9]{64}$' then raise exception 'KI_SOURCE_HASH_REQUIRED';end if;
 inv:=public.ac_kidflix_impact_inventory(p_tenant,p_territory);
 for row_data in select value from jsonb_array_elements(p_body->'rows') loop
 i:=i+1;
 select value into strict target from jsonb_array_elements(inv) where (nullif(row_data->>'experience_id','') is not null and value->>'id'=row_data->>'experience_id') or (nullif(row_data->>'experience_id','') is null and value->>'key'=row_data->>'experience_key');
 if target is null or (nullif(row_data->>'experience_key','') is not null and target->>'key'<>row_data->>'experience_key') then raise exception 'KI_TARGET_INVALID_ROW_%',i;end if;
 rid:=(target->>'id')::uuid;v_metric:=row_data->>'metric';
 if v_metric is null or v_metric not in('views','unique_visitors','likes','starts','completions','downloads','shares') or coalesce(row_data->>'count','')!~'^[0-9]{1,12}$' then raise exception 'KI_METRIC_INVALID_ROW_%',i;end if;
 n:=(row_data->>'count')::bigint;
 lang:=coalesce(nullif(row_data->>'language',''),'all');
 if lang not in('all','fr','en','ar') or (lang<>'all' and not exists(select 1 from jsonb_array_elements(target->'editions') e where e->>'locale'=lang)) then raise exception 'KI_LANGUAGE_INVALID_ROW_%',i;end if;
 if v_kind='historical' then
 v_source:=trim(coalesce(row_data->>'source',''));sid:=trim(coalesce(row_data->>'source_id',''));evidence:=trim(coalesce(row_data->>'evidence_ref',''));
 if length(v_source) not between 1 and 250 or length(sid) not between 1 and 250 or length(evidence) not between 1 and 2000 or coalesce(row_data->>'period_start','')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}' or coalesce(row_data->>'period_end','')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}' then raise exception 'KI_PROVENANCE_INVALID_ROW_%',i;end if;
 begin
  start_at:=(row_data->>'period_start')::timestamptz;end_at:=(row_data->>'period_end')::timestamptz;
 exception when invalid_datetime_format or datetime_field_overflow or invalid_time_zone_displacement_value then
  raise exception 'KI_PERIOD_INVALID_ROW_%',i;
 end;
 if not isfinite(start_at) or not isfinite(end_at) or start_at>=end_at or end_at>now() then raise exception 'KI_PERIOD_INVALID_ROW_%',i;end if;
 if exists(select 1 from public.ac_kidflix_historical_audience h where h.record_id=rid and h.source=v_source and h.metric=v_metric and (h.source_id=sid or (h.active and (h.language=lang or h.language='all' or lang='all') and h.period_start<end_at and h.period_end>start_at))) or exists(select 1 from jsonb_array_elements(normalized) x where x->>'experience_id'=rid::text and x->>'source'=v_source and x->>'metric'=v_metric and (x->>'source_id'=sid or ((x->>'language'=lang or x->>'language'='all' or lang='all') and (x->>'period_start')::timestamptz<end_at and (x->>'period_end')::timestamptz>start_at))) then raise exception 'KI_DUPLICATE_OR_OVERLAP_ROW_%',i;end if;
 else
 v_source:=null;sid:=null;evidence:=null;start_at:=null;end_at:=null;
 if exists(select 1 from jsonb_array_elements(normalized) x where x->>'experience_id'=rid::text and x->>'metric'=v_metric) then raise exception 'KI_DUPLICATE_DEMO_TARGET_ROW_%',i;end if;
 end if;
 normalized:=normalized||jsonb_build_array(jsonb_build_object('experience_id',rid,'experience_key',target->>'key','title',target->>'title','editions',target->'editions','metric',v_metric,'count',n,'language',lang,'source',v_source,'source_id',sid,'evidence_ref',evidence,'period_start',start_at,'period_end',end_at));
 end loop;
 insert into public.ac_kidflix_impact_jobs(id,tenant_id,territory_id,actor,title,kind,state,payload) values(v_job_id,p_tenant,p_territory,p_actor,v_title,v_kind,'validated',jsonb_build_object('rows',normalized,'sourceHash',p_body->>'sourceHash'));
 insert into public.ac_kidflix_impact_events(job_id,actor,action) values(v_job_id,p_actor,'validate');
 return jsonb_build_object('id',v_job_id,'state','validated','rows',normalized,'version',1);
 end if;
 if p_action not in('execute','reverse','recover') then raise exception 'KI_ACTION_INVALID';end if;
 v_reason:=trim(coalesce(p_body->>'reason',''));if length(v_reason) not between 3 and 2000 then raise exception 'KI_REASON_REQUIRED';end if;
 select * into j from public.ac_kidflix_impact_jobs x where x.id=v_job_id and x.tenant_id is not distinct from p_tenant and x.territory_id is not distinct from p_territory for update;
 if not found or j.version is distinct from (p_body->>'version')::int then raise exception 'KI_STALE_DOSSIER';end if;
 perform pg_advisory_xact_lock(hashtextextended('kidflix-impact-execution',0));
 if p_action='recover' then
  if j.kind<>'historical' or j.state<>'completed' then raise exception 'KI_BATCH_NOT_COMPLETED';end if;
  v_verification_ref:=btrim(coalesce(p_body->>'verificationRef',''));
  if char_length(regexp_replace(v_verification_ref,'[[:space:]]','','g'))<10 or char_length(v_verification_ref)>200 or v_verification_ref~'[[:cntrl:]]' then raise exception 'KI_VERIFICATION_REFERENCE_REQUIRED';end if;
  if p_body->'attested' is distinct from 'true'::jsonb then raise exception 'KI_SOURCE_ATTESTATION_REQUIRED';end if;
  if j.payload->'verification'->>'reference' is not null and j.payload->'verification'->>'reference' is distinct from v_verification_ref then raise exception 'KI_REFERENCE_MISMATCH';end if;
  v_report:=public.ac_kidflix_impact_reconciliation(p_tenant,p_territory,j.id);
  if (v_report->'summary'->>'rows')::int=0 then raise exception 'KI_NO_ACTIVE_HISTORICAL_ROWS';end if;
  update public.ac_kidflix_impact_jobs set version=version+1,updated_at=now(),
   payload=payload||jsonb_build_object('verification',coalesce(payload->'verification',jsonb_build_object('reference',v_verification_ref,'actor',p_actor,'verifiedAt',now(),'status','operator_attested','sourceHash',payload->>'sourceHash','nativeReconciliation','pending')),
    'governance',jsonb_build_object('reference',v_verification_ref,'actor',p_actor,'recordedAt',now(),'status','reconciled_for_reporting','summary',v_report->'summary','publicCountersUnchanged',true))
   where id=j.id returning * into j;
  insert into public.ac_kidflix_impact_events(job_id,actor,action,reason) values(j.id,p_actor,'source_recovery',v_verification_ref||' | '||v_reason);
  return to_jsonb(j);
 end if;
 if p_action='execute' then
 if j.state<>'validated' then raise exception 'KI_STATE_INVALID';end if;
 if j.kind='historical' then
  v_verification_ref:=btrim(coalesce(p_body->>'verificationRef',''));
  if char_length(regexp_replace(v_verification_ref,'[[:space:]]','','g'))<10 or char_length(v_verification_ref)>200 or v_verification_ref~'[[:cntrl:]]' then raise exception 'KI_VERIFICATION_REFERENCE_REQUIRED';end if;
 end if;
 inv:=public.ac_kidflix_impact_inventory(p_tenant,p_territory);
 for row_data in select value from jsonb_array_elements(j.payload->'rows') loop
 rid:=(row_data->>'experience_id')::uuid;
 if not exists(select 1 from jsonb_array_elements(inv) x where x->>'id'=rid::text and x->'editions'=row_data->'editions') then raise exception 'KI_TARGET_STALE';end if;
 if j.kind='historical' then
 if p_body->'attested' is distinct from 'true'::jsonb then raise exception 'KI_SOURCE_ATTESTATION_REQUIRED';end if;
 if exists(select 1 from public.ac_kidflix_historical_audience h where h.record_id=rid and h.source=row_data->>'source' and h.metric=row_data->>'metric' and (h.source_id=row_data->>'source_id' or (h.active and (h.language=row_data->>'language' or h.language='all' or row_data->>'language'='all') and h.period_start<(row_data->>'period_end')::timestamptz and h.period_end>(row_data->>'period_start')::timestamptz))) then raise exception 'KI_DUPLICATE_OR_OVERLAP';end if;
 insert into public.ac_kidflix_historical_audience(job_id,record_id,source,source_id,evidence_ref,metric,language,total,period_start,period_end) values(j.id,rid,row_data->>'source',row_data->>'source_id',row_data->>'evidence_ref',row_data->>'metric',row_data->>'language',(row_data->>'count')::bigint,(row_data->>'period_start')::timestamptz,(row_data->>'period_end')::timestamptz);
 end if;
 end loop;
 update public.ac_kidflix_impact_jobs set state='completed',version=version+1,reason=v_reason,payload=case when j.kind='historical' then j.payload||jsonb_build_object('verification',jsonb_build_object('reference',v_verification_ref,'actor',p_actor,'verifiedAt',now(),'status','operator_attested','sourceHash',j.payload->>'sourceHash','nativeReconciliation','pending')) else j.payload end,updated_at=now() where id=j.id returning * into j;
 else
 if j.state<>'completed' then raise exception 'KI_STATE_INVALID';end if;
 update public.ac_kidflix_historical_audience set active=false where job_id=j.id;
 update public.ac_kidflix_impact_jobs set state='reversed',version=version+1,reason=v_reason,payload=payload||jsonb_build_object('governance',coalesce(payload->'governance','{}'::jsonb)||jsonb_build_object('status','reversed','publicCountersUnchanged',true)),updated_at=now() where id=j.id returning * into j;
 end if;
 insert into public.ac_kidflix_impact_events(job_id,actor,action,reason) values(j.id,p_actor,p_action,v_reason);
 if p_action='execute' and j.kind='historical' then
  v_report:=public.ac_kidflix_impact_reconciliation(p_tenant,p_territory,j.id);
  update public.ac_kidflix_impact_jobs set payload=payload||jsonb_build_object('governance',jsonb_build_object('reference',v_verification_ref,'actor',p_actor,'recordedAt',now(),'status','reconciled_for_reporting','summary',v_report->'summary','publicCountersUnchanged',true)) where id=j.id returning * into j;
  insert into public.ac_kidflix_impact_events(job_id,actor,action,reason) values(j.id,p_actor,'source_attestation',v_verification_ref);
 end if;
 return to_jsonb(j);
end$$;
revoke all on function public.ac_kidflix_impact_command(text,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.ac_kidflix_impact_command(text,text,text,text,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
