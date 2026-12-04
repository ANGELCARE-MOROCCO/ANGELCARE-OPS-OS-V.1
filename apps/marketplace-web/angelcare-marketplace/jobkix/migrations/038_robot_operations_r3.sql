begin;
-- Private robot observations, never a second public inventory.
create table if not exists public.jobkix_robot_results_r3(
 id uuid primary key default gen_random_uuid(),mission_id uuid not null references public.jobkix_supply_missions(id),
 source_id uuid not null references public.jobkix_supply_sources(id),identity text not null,content_hash text not null,
 payload jsonb not null,vacancy_id uuid references public.jobkix_supply_vacancies(id),
 verification boolean not null,observed_at timestamptz not null default now(),archived_at timestamptz,
 version integer not null default 1,unique(mission_id,identity,content_hash));
create index if not exists jobkix_robot_results_r3_vacancy on public.jobkix_robot_results_r3(vacancy_id);
create index if not exists jobkix_robot_results_r3_mission on public.jobkix_robot_results_r3(mission_id,observed_at desc);
alter table public.jobkix_robot_results_r3 enable row level security;
revoke all on public.jobkix_robot_results_r3 from public,anon,authenticated;
grant select,insert,update on public.jobkix_robot_results_r3 to service_role;
-- Backfill only demonstrably robot-collected canonical records.
insert into public.jobkix_robot_results_r3(mission_id,source_id,identity,content_hash,payload,vacancy_id,verification,observed_at)
select m.id,v.source_id,v.fingerprint,encode(sha256(convert_to(public.jobkix_robot_material(to_jsonb(v))::text,'UTF8')),'hex'),to_jsonb(v),v.id,false,v.last_seen
from public.jobkix_supply_vacancies v join public.jobkix_supply_missions m on m.id=v.mission_id
where m.robot_recipe_id is not null and m.source_id=v.source_id and coalesce(m.config_snapshot->>'test','false')<>'true'
on conflict do nothing;
do $$begin
 if to_regprocedure('public.jobkix_robot_worker_before_r3(text,jsonb,text)') is null then
 alter function public.jobkix_robot_worker(text,jsonb,text) rename to jobkix_robot_worker_before_r3;
 end if;
end$$;
-- Retention shares the existing worker's transaction, fence and idempotency checks.
create or replace function public.jobkix_robot_worker(p_action text,p_body jsonb,p_worker text)
returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare v_response jsonb; v_mission public.jobkix_supply_missions;
begin
 v_response:=public.jobkix_robot_worker_before_r3(p_action,p_body,p_worker);
 if p_action='batch' and coalesce(v_response->>'replayed','false')<>'true' then
 select * into strict v_mission from public.jobkix_supply_missions where id=(p_body->>'missionId')::uuid;
 insert into public.jobkix_robot_results_r3(mission_id,source_id,identity,content_hash,payload,vacancy_id,verification,observed_at)
 select v_mission.id,v_mission.source_id,x.item->>'fingerprint',seen.content_hash,x.item,
 case when coalesce(v_mission.config_snapshot->>'test','false')='true' then null else canon.id end,
 coalesce(v_mission.config_snapshot->>'test','false')='true',seen.created_at
 from jsonb_array_elements(p_body->'items') as x(item)
 join public.jobkix_robot_seen seen on seen.mission_id=v_mission.id and seen.identity=x.item->>'fingerprint'
 and seen.content_hash=encode(sha256(convert_to(public.jobkix_robot_material(x.item)::text,'UTF8')),'hex')
 left join lateral(select cv.id from public.jobkix_supply_vacancies cv where cv.source_id=v_mission.source_id
 and (cv.fingerprint=x.item->>'fingerprint' or (nullif(x.item->>'external_ref','') is not null and cv.external_ref=x.item->>'external_ref'))
 order by cv.first_seen limit 1) canon on true
 on conflict(mission_id,identity,content_hash) do nothing;
 end if;
 return v_response;
end$$;
revoke all on function public.jobkix_robot_worker_before_r3(text,jsonb,text),public.jobkix_robot_worker(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.jobkix_robot_worker_before_r3(text,jsonb,text),public.jobkix_robot_worker(text,jsonb,text) to service_role;
create or replace view public.jobkix_robot_results_view_r3 with(security_invoker=true) as
select rr.id,rr.mission_id,rr.source_id,rr.vacancy_id,rr.verification,rr.observed_at,rr.version as result_version,rr.archived_at,rr.payload,ss.name as source_name,
 m.state as mission_state,m.robot_recipe_id,coalesce(v.title,rr.payload->>'title','') as title,
 coalesce(v.company,rr.payload->>'company','') as company,coalesce(v.country::text,rr.payload->>'country','') as country,
 coalesce(v.city,rr.payload->>'city','') as city,coalesce(v.canonical_url,rr.payload->>'canonical_url','') as canonical_url,
 coalesce(v.normalized,rr.payload->'normalized','{}'::jsonb) as normalized,
 coalesce(v.quality_score,(rr.payload->>'quality_score')::integer,0) as quality_score,v.version as vacancy_version,ss.publication_mode,
 case when rr.archived_at is not null then 'archived' when rr.vacancy_id is null then 'verification' else v.state end as state
from public.jobkix_robot_results_r3 rr join public.jobkix_supply_missions m on m.id=rr.mission_id and m.robot_recipe_id is not null
join public.jobkix_supply_sources ss on ss.id=rr.source_id left join public.jobkix_supply_vacancies v on v.id=rr.vacancy_id;
create or replace view public.jobkix_robot_inventory_r3 with(security_invoker=true) as
select distinct on(coalesce(vacancy_id,id)) * from public.jobkix_robot_results_view_r3
order by coalesce(vacancy_id,id),(archived_at is null) desc,observed_at desc,id;
revoke all on public.jobkix_robot_results_view_r3,public.jobkix_robot_inventory_r3 from public,anon,authenticated;
grant select on public.jobkix_robot_results_view_r3,public.jobkix_robot_inventory_r3 to service_role;
create or replace function public.jobkix_robot_promote_r3(p_id uuid,p_version integer,p_actor uuid)
returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare v_row public.jobkix_robot_results_r3;v_mission public.jobkix_supply_missions;v_source public.jobkix_supply_sources;v_data jsonb;v_id uuid;
begin
 select * into v_row from public.jobkix_robot_results_r3 where id=p_id for update;
 if not found then raise exception 'NOT_FOUND';end if;
 if v_row.archived_at is not null then raise exception 'RESULT_ARCHIVED';end if;
 if v_row.vacancy_id is not null then return jsonb_build_object('ok',true,'id',v_row.vacancy_id,'replayed',true);end if;
 if v_row.version<>p_version then raise exception 'VERSION_CONFLICT';end if;
 select * into strict v_mission from public.jobkix_supply_missions where id=v_row.mission_id and robot_recipe_id is not null;
 select * into strict v_source from public.jobkix_supply_sources where id=v_row.source_id for share;
 if v_mission.state not in('completed','partial') or not v_source.approved or not v_source.enabled or v_source.archived_at is not null or v_source.version<>v_mission.source_version then raise exception 'SOURCE_REVERIFICATION_REQUIRED';end if;
 v_data:=v_row.payload;
 perform pg_advisory_xact_lock(hashtextextended(v_row.identity,0));
 select cv.id into v_id from public.jobkix_supply_vacancies cv where cv.source_id=v_row.source_id
 and (cv.fingerprint=v_row.identity or (nullif(v_data->>'external_ref','') is not null and cv.external_ref=v_data->>'external_ref')) order by cv.first_seen limit 1;
 if v_id is null then
 insert into public.jobkix_supply_vacancies(source_id,mission_id,fingerprint,external_ref,title,company,country,city,canonical_url,description,salary_text,work_mode,posted_at,raw,normalized,state,quality_score,first_seen,last_seen)
 values(v_row.source_id,v_row.mission_id,v_row.identity,v_data->>'external_ref',v_data->>'title',coalesce(v_data->>'company',''),nullif(v_data->>'country',''),coalesce(v_data->>'city',''),v_data->>'canonical_url',coalesce(v_data->>'description',''),coalesce(v_data->>'salary_text',''),coalesce(v_data->>'work_mode',''),v_data->>'posted_at',coalesce(v_data->'raw','{}'),coalesce(v_data->'normalized','{}'),'needs_review',(v_data->>'quality_score')::integer,v_row.observed_at,v_row.observed_at)
 on conflict(fingerprint) do nothing returning id into v_id;
 if v_id is null then select cv.id into strict v_id from public.jobkix_supply_vacancies cv where cv.fingerprint=v_row.identity and cv.source_id=v_row.source_id;end if;
 end if;
 update public.jobkix_robot_results_r3 set vacancy_id=v_id,version=version+1 where id=p_id;
 insert into public.jobkix_supply_events(actor,action,source_id,mission_id,vacancy_id,data) values(p_actor::text,'robot.result.promoted',v_row.source_id,v_row.mission_id,v_id,jsonb_build_object('resultId',p_id));
 return jsonb_build_object('ok',true,'id',v_id);
end$$;
create or replace function public.jobkix_robot_archive_r3(p_id uuid,p_version integer,p_actor uuid,p_archive boolean)
returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare v_row public.jobkix_robot_results_r3;
begin
 select * into v_row from public.jobkix_robot_results_r3 where id=p_id for update;
 if not found then raise exception 'NOT_FOUND';end if;
 if v_row.version<>p_version then raise exception 'VERSION_CONFLICT';end if;
 if p_archive and exists(select 1 from public.jobkix_supply_vacancies cv where cv.id=v_row.vacancy_id and cv.state='published') then raise exception 'WITHDRAW_BEFORE_ARCHIVE';end if;
 update public.jobkix_robot_results_r3 set archived_at=case when p_archive then now() else null end,version=version+1 where id=p_id or (v_row.vacancy_id is not null and vacancy_id=v_row.vacancy_id);
 insert into public.jobkix_supply_events(actor,action,source_id,mission_id,vacancy_id,data) values(p_actor::text,case when p_archive then 'robot.result.archived' else 'robot.result.restored' end,v_row.source_id,v_row.mission_id,v_row.vacancy_id,jsonb_build_object('resultId',p_id));
 return jsonb_build_object('ok',true);
end$$;
revoke all on function public.jobkix_robot_promote_r3(uuid,integer,uuid),public.jobkix_robot_archive_r3(uuid,integer,uuid,boolean) from public,anon,authenticated;
grant execute on function public.jobkix_robot_promote_r3(uuid,integer,uuid),public.jobkix_robot_archive_r3(uuid,integer,uuid,boolean) to service_role;

create or replace view public.jobkix_robot_sources_view_r3 with(security_invoker=true) as select distinct source_id,source_name from public.jobkix_robot_results_view_r3;
create or replace view public.jobkix_robot_countries_view_r3 with(security_invoker=true) as select distinct country from public.jobkix_robot_results_view_r3 where country<>'';
revoke all on public.jobkix_robot_sources_view_r3,public.jobkix_robot_countries_view_r3 from public,anon,authenticated;
grant select on public.jobkix_robot_sources_view_r3,public.jobkix_robot_countries_view_r3 to service_role;
-- Proposal and duplicate review must never include other acquisition channels.
create or replace view public.jobkix_robot_proposals_view_r3 with(security_invoker=true) as
select p.* from public.jobkix_robot_proposals p where exists(select 1 from public.jobkix_robot_results_r3 r where r.vacancy_id=p.vacancy_id);
create or replace view public.jobkix_robot_duplicates_view_r3 with(security_invoker=true) as
select d.* from public.jobkix_robot_duplicates d
where exists(select 1 from public.jobkix_robot_results_r3 r where r.vacancy_id=d.left_id)
and exists(select 1 from public.jobkix_robot_results_r3 r where r.vacancy_id=d.right_id);
revoke all on public.jobkix_robot_proposals_view_r3,public.jobkix_robot_duplicates_view_r3 from public,anon,authenticated;
grant select on public.jobkix_robot_proposals_view_r3,public.jobkix_robot_duplicates_view_r3 to service_role;
-- Existing canonical draft preparation is version-bound and does not refresh observation dates.
create or replace function public.jobkix_robot_auto_prepare_r3(p_id uuid,p_version integer,p_actor uuid,p_normalized jsonb,p_country text,p_quality integer)
returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare v_row public.jobkix_supply_vacancies;v_normalized jsonb;
begin
 select * into v_row from public.jobkix_supply_vacancies where id=p_id for update;
 if not found or not exists(select 1 from public.jobkix_robot_results_r3 rr where rr.vacancy_id=p_id and rr.archived_at is null) then raise exception 'SOURCE_SCOPE_INVALID';end if;
 if v_row.version<>p_version then raise exception 'VERSION_CONFLICT';end if;
 if v_row.state not in('new','ready','needs_review','approved') then raise exception 'INVALID_TRANSITION';end if;
 if jsonb_typeof(p_normalized)<>'object' or p_quality not between 0 and 100 then raise exception 'INVALID_INPUT';end if;
 v_normalized:=public.jobkix_robot_merge(p_normalized,v_row.normalized,v_row.review_notes<>'' or v_row.state='approved',v_row.canonical_url);
 if v_normalized is not distinct from v_row.normalized and p_country is not distinct from v_row.country::text and p_quality=v_row.quality_score then return jsonb_build_object('ok',true,'id',p_id,'version',v_row.version,'unchanged',true);end if;
 update public.jobkix_supply_vacancies set normalized=v_normalized,country=nullif(p_country,''),quality_score=p_quality,state='needs_review',version=version+1,updated_at=now() where id=p_id;
 insert into public.jobkix_supply_events(actor,action,source_id,mission_id,vacancy_id,data) values(p_actor::text,'robot.offer.auto_prepared',v_row.source_id,v_row.mission_id,p_id,jsonb_build_object('version',v_row.version+1));
 return jsonb_build_object('ok',true,'id',p_id,'version',v_row.version+1);
end$$;
revoke all on function public.jobkix_robot_auto_prepare_r3(uuid,integer,uuid,jsonb,text,integer) from public,anon,authenticated;
grant execute on function public.jobkix_robot_auto_prepare_r3(uuid,integer,uuid,jsonb,text,integer) to service_role;
notify pgrst,'reload schema';
commit;