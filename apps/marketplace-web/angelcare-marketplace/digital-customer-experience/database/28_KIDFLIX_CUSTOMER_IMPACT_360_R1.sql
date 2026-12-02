-- KIDFLIX_CUSTOMER_IMPACT_360_R1. Additive, service-only, no native counter mutation.
begin;
do $$begin
 if to_regprocedure('public.ac_kidflix_home(text,text)') is null or to_regclass('public.ac_dce_activity_v2') is null or to_regclass('public.ac_kidflix_love_totals') is null then raise exception 'KIDFLIX_IMPACT_PREREQUISITES_MISSING';end if;
end$$;
create table if not exists public.ac_kidflix_impact_jobs(
 id uuid primary key, tenant_id text, territory_id text, actor text not null,
 title text not null, kind text not null check(kind in('historical','demo')),
 state text not null check(state in('validated','completed','reversed')),
 version integer not null default 1, payload jsonb not null, reason text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists public.ac_kidflix_historical_audience(
 id uuid primary key default gen_random_uuid(), job_id uuid not null references public.ac_kidflix_impact_jobs(id),
 record_id uuid not null references public.ac_dce_records(id), source text not null,
 source_id text not null, evidence_ref text not null, metric text not null,
 language text not null default 'all', total bigint not null check(total>=0),
 period_start timestamptz not null, period_end timestamptz not null,
 active boolean not null default true, check(period_start<period_end));
create unique index if not exists ac_kidflix_impact_source_unique on public.ac_kidflix_historical_audience(record_id,source,source_id,metric);
create index if not exists ac_kidflix_impact_interval on public.ac_kidflix_historical_audience(record_id,source,metric,period_start,period_end) where active;
create table if not exists public.ac_kidflix_impact_events(
 id uuid primary key default gen_random_uuid(), job_id uuid not null references public.ac_kidflix_impact_jobs(id),
 actor text not null, action text not null, reason text, created_at timestamptz not null default now());
create table if not exists public.ac_kidflix_impact_recipes(
 id uuid primary key default gen_random_uuid(), tenant_id text, territory_id text, actor text not null,
 name text not null, config jsonb not null, created_at timestamptz not null default now());
do $$declare n text;begin
 foreach n in array array['ac_kidflix_impact_jobs','ac_kidflix_historical_audience','ac_kidflix_impact_events','ac_kidflix_impact_recipes'] loop
 execute format('alter table public.%I enable row level security',n);
 execute format('revoke all on public.%I from public,anon,authenticated,service_role',n);
 end loop;
end$$;
create or replace function public.ac_kidflix_impact_inventory(p_tenant text,p_territory text) returns jsonb
language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
with live as (
 select distinct r.id,r.key,r.family,e.locale,z.id release_id,z.manifest->>'title' title
 from public.ac_dce_records r join public.ac_dce_editions e on e.record_id=r.id
 join public.ac_dce_releases z on z.id=e.active_release_id and z.record_id=r.id
 where r.tenant_id is not distinct from p_tenant and r.territory_id is not distinct from p_territory
 and e.tenant_id is not distinct from p_tenant and e.territory_id is not distinct from p_territory
 and z.tenant_id is not distinct from p_tenant and z.territory_id is not distinct from p_territory
 and r.kind in('experience','bundle') and r.lifecycle<>'archived' and z.state='published'
 and e.locale in('fr','en','ar') and z.manifest->>'editionLocale'=e.locale
 and coalesce(z.manifest->'definition'->>'visibility','free')='free'
 and exists(select 1 from public.ac_dce_records h where h.kind='setting' and h.key='kidflix-homepage'
 and h.lifecycle<>'archived' and h.tenant_id is not distinct from p_tenant and h.territory_id is not distinct from p_territory
 and public.ac_kidflix_home(lower(h.data->>'liveHost'),e.locale)->>'configured'='true')
), grouped as (select id,key,family,coalesce(max(title) filter(where locale='fr'),max(title)) title,
 jsonb_agg(jsonb_build_object('locale',locale,'releaseId',release_id,'title',title) order by locale) editions from live group by id,key,family),
 activity as (select a.record_id,count(distinct a.subject_key) filter(where a.action='discover') views,
 count(distinct a.subject_key) filter(where a.action='start') starts
 from public.ac_dce_activity_v2 a join grouped g on g.id=a.record_id
 where a.environment='production' and a.action in('discover','start') group by a.record_id)
select coalesce(jsonb_agg(jsonb_build_object('id',g.id,'key',g.key,'family',g.family,'title',g.title,'editions',g.editions,
 'views',coalesce(a.views,0),'starts',coalesce(a.starts,0),'likes',coalesce(l.total,0)) order by g.family,g.title,g.id),'[]'::jsonb)
 from grouped g left join activity a on a.record_id=g.id left join public.ac_kidflix_love_totals l on l.record_id=g.id
$$;
create or replace function public.ac_kidflix_impact_command(p_tenant text,p_territory text,p_actor text,p_action text,p_body jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare j public.ac_kidflix_impact_jobs; row_data jsonb; normalized jsonb:='[]'; target jsonb; inv jsonb; v_job_id uuid; start_at timestamptz; end_at timestamptz; v_metric text; v_source text; sid text; lang text; n bigint; evidence text; rid uuid; v_reason text; v_title text; v_kind text; i int:=0;
begin
 if nullif(p_actor,'') is null then raise exception 'KI_ACTOR_REQUIRED';end if;
 if p_action='inventory' then return public.ac_kidflix_impact_inventory(p_tenant,p_territory);end if;
 if p_action='jobs' then return coalesce((select jsonb_agg(to_jsonb(q) order by q.created_at desc) from (select id,title,kind,state,version,actor,reason,created_at,updated_at from public.ac_kidflix_impact_jobs where tenant_id is not distinct from p_tenant and territory_id is not distinct from p_territory order by created_at desc limit 500) q),'[]');end if;
 if p_action='historical' then return coalesce((select jsonb_agg(to_jsonb(q) order by q.period_end desc) from (select h.* from public.ac_kidflix_historical_audience h join public.ac_kidflix_impact_jobs dossier on dossier.id=h.job_id where dossier.tenant_id is not distinct from p_tenant and dossier.territory_id is not distinct from p_territory order by h.period_end desc limit 5000)q),'[]');end if;
 if p_action='recipes' then return coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc) from public.ac_kidflix_impact_recipes r where r.tenant_id is not distinct from p_tenant and r.territory_id is not distinct from p_territory and r.actor=p_actor),'[]');end if;
 if p_action='recipe' then
 if length(trim(coalesce(p_body->>'title',''))) not between 3 and 160 or jsonb_typeof(p_body->'config') is distinct from 'object' then raise exception 'KI_RECIPE_INVALID';end if;
 insert into public.ac_kidflix_impact_recipes(tenant_id,territory_id,actor,name,config) values(p_tenant,p_territory,p_actor,p_body->>'title',p_body->'config');return jsonb_build_object('saved',true);end if;
 v_job_id:=(p_body->>'id')::uuid;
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
 if length(v_source) not between 1 and 250 or length(sid) not between 1 and 250 or length(evidence) not between 1 and 2000 or coalesce(row_data->>'period_start','')!~'^\\d{4}-\\d{2}-\\d{2}' or coalesce(row_data->>'period_end','')!~'^\\d{4}-\\d{2}-\\d{2}' then raise exception 'KI_PROVENANCE_INVALID_ROW_%',i;end if;
 start_at:=(row_data->>'period_start')::timestamptz;end_at:=(row_data->>'period_end')::timestamptz;
 if start_at>=end_at or end_at>now() then raise exception 'KI_PERIOD_INVALID_ROW_%',i;end if;
 if exists(select 1 from public.ac_kidflix_historical_audience h where h.record_id=rid and h.source=v_source and h.metric=v_metric and (h.source_id=sid or (h.active and h.period_start<end_at and h.period_end>start_at))) or exists(select 1 from jsonb_array_elements(normalized) x where x->>'experience_id'=rid::text and x->>'source'=v_source and x->>'metric'=v_metric and (x->>'source_id'=sid or ((x->>'period_start')::timestamptz<end_at and (x->>'period_end')::timestamptz>start_at))) then raise exception 'KI_DUPLICATE_OR_OVERLAP_ROW_%',i;end if;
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
 if p_action not in('execute','reverse') then raise exception 'KI_ACTION_INVALID';end if;
 v_reason:=trim(coalesce(p_body->>'reason',''));if length(v_reason) not between 3 and 2000 then raise exception 'KI_REASON_REQUIRED';end if;
 select * into j from public.ac_kidflix_impact_jobs x where x.id=v_job_id and x.tenant_id is not distinct from p_tenant and x.territory_id is not distinct from p_territory for update;
 if not found or j.version is distinct from (p_body->>'version')::int then raise exception 'KI_STALE_DOSSIER';end if;
 perform pg_advisory_xact_lock(hashtextextended('kidflix-impact-execution',0));
 if p_action='execute' then
 if j.state<>'validated' then raise exception 'KI_STATE_INVALID';end if;
 inv:=public.ac_kidflix_impact_inventory(p_tenant,p_territory);
 for row_data in select value from jsonb_array_elements(j.payload->'rows') loop
 rid:=(row_data->>'experience_id')::uuid;
 if not exists(select 1 from jsonb_array_elements(inv) x where x->>'id'=rid::text and x->'editions'=row_data->'editions') then raise exception 'KI_TARGET_STALE';end if;
 if j.kind='historical' then
 if p_body->'attested' is distinct from 'true'::jsonb then raise exception 'KI_SOURCE_ATTESTATION_REQUIRED';end if;
 if exists(select 1 from public.ac_kidflix_historical_audience h where h.record_id=rid and h.source=row_data->>'source' and h.metric=row_data->>'metric' and (h.source_id=row_data->>'source_id' or (h.active and h.period_start<(row_data->>'period_end')::timestamptz and h.period_end>(row_data->>'period_start')::timestamptz))) then raise exception 'KI_DUPLICATE_OR_OVERLAP';end if;
 insert into public.ac_kidflix_historical_audience(job_id,record_id,source,source_id,evidence_ref,metric,language,total,period_start,period_end) values(j.id,rid,row_data->>'source',row_data->>'source_id',row_data->>'evidence_ref',row_data->>'metric',row_data->>'language',(row_data->>'count')::bigint,(row_data->>'period_start')::timestamptz,(row_data->>'period_end')::timestamptz);
 end if;
 end loop;
 update public.ac_kidflix_impact_jobs set state='completed',version=version+1,reason=v_reason,updated_at=now() where id=j.id returning * into j;
 else
 if j.state<>'completed' then raise exception 'KI_STATE_INVALID';end if;
 update public.ac_kidflix_historical_audience set active=false where job_id=j.id;
 update public.ac_kidflix_impact_jobs set state='reversed',version=version+1,reason=v_reason,updated_at=now() where id=j.id returning * into j;
 end if;
 insert into public.ac_kidflix_impact_events(job_id,actor,action,reason) values(j.id,p_actor,p_action,v_reason);
 return to_jsonb(j);
end$$;
revoke all on function public.ac_kidflix_impact_inventory(text,text) from public,anon,authenticated;
revoke all on function public.ac_kidflix_impact_command(text,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.ac_kidflix_impact_command(text,text,text,text,jsonb) to service_role;
grant execute on function public.ac_kidflix_impact_inventory(text,text) to service_role;
notify pgrst,'reload schema';
commit;
