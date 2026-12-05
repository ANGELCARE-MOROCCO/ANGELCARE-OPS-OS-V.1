-- R24 foundation: durable source identity and single-pass qualification.
-- Run after corrected 090. Existing missions, recipes and source versions remain unchanged.
begin;
create table if not exists public.jobkix_robot_bindings_r24(
 recipe_id uuid primary key references public.jobkix_robot_recipes(id),
 source_id uuid not null references public.jobkix_supply_sources(id),
 origin text not null check(origin in ('automatic','operator')),
 bound_at timestamptz not null default now(),
 bound_by uuid
);
alter table public.jobkix_robot_bindings_r24 enable row level security;
revoke all on public.jobkix_robot_bindings_r24 from public,anon,authenticated;
grant select,insert,update,delete on public.jobkix_robot_bindings_r24 to service_role;

-- Only use an exact, unique primary host for automatic initial binding.
create or replace view public.jobkix_robot_domain_candidates_r24 with(security_invoker=true) as
select r.id recipe_id,s.id source_id
from public.jobkix_robot_recipes r
join public.jobkix_robot_recipe_versions v on v.recipe_id=r.id and v.revision=r.current_revision
cross join lateral(select x->'data'->'allowedDomains'->>0 host from jsonb_array_elements(v.definition->'rows') x where x->>'type'='recipe' limit 1) meta
join public.jobkix_supply_sources s on s.kind='browser' and s.archived_at is null
 and lower(substring(s.endpoint from '^https?://([^/:?#]+)'))=lower(meta.host)
where not r.archived;
revoke all on public.jobkix_robot_domain_candidates_r24 from public,anon,authenticated;
grant select on public.jobkix_robot_domain_candidates_r24 to service_role;

create or replace function public.jobkix_robot_sync_bindings_r24()
returns integer language plpgsql security invoker set search_path=pg_catalog,public as $$
declare n integer;
begin
 insert into public.jobkix_robot_bindings_r24(recipe_id,source_id,origin)
 select d.recipe_id,(array_agg(d.source_id))[1],'automatic'
 from public.jobkix_robot_domain_candidates_r24 d
 group by d.recipe_id having count(*)=1
 on conflict(recipe_id) do nothing;
 get diagnostics n=row_count;
 return n;
end $$;
select public.jobkix_robot_sync_bindings_r24();

create or replace function public.jobkix_robot_sync_binding_trigger_r24()
returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $$
begin
 perform public.jobkix_robot_sync_bindings_r24();
 return new;
end $$;
drop trigger if exists jobkix_robot_sync_revision_r24 on public.jobkix_robot_recipe_versions;
create trigger jobkix_robot_sync_revision_r24 after insert on public.jobkix_robot_recipe_versions
 for each statement execute function public.jobkix_robot_sync_binding_trigger_r24();
drop trigger if exists jobkix_robot_sync_source_r24 on public.jobkix_supply_sources;
create trigger jobkix_robot_sync_source_r24 after insert or update of endpoint,kind,archived_at on public.jobkix_supply_sources
 for each statement execute function public.jobkix_robot_sync_binding_trigger_r24();

-- Explicit reassignment: keep one default source per recipe, many recipes per source.
create or replace function public.jobkix_robot_bind_r24(p_recipe uuid,p_source uuid,p_actor uuid)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
begin
 if p_actor is null then raise exception 'OPERATOR_ID_REQUIRED'; end if;
 perform pg_advisory_xact_lock(hashtextextended('jobkix-r24-binding:'||p_recipe::text,0));
 if not exists(select 1 from public.jobkix_robot_domain_candidates_r24 where recipe_id=p_recipe and source_id=p_source) then
  raise exception 'SOURCE_SCOPE_INVALID';
 end if;
 if exists(select 1 from public.jobkix_supply_missions where robot_recipe_id=p_recipe and state in ('queued','running','pausing','cancelling','paused','blocked','intervention_required')) then
  raise exception 'ACTIVE_WORK_PRESERVED';
 end if;
 insert into public.jobkix_robot_bindings_r24(recipe_id,source_id,origin,bound_by)
 values(p_recipe,p_source,'operator',p_actor)
 on conflict(recipe_id) do update set source_id=excluded.source_id,origin='operator',bound_by=p_actor,bound_at=now();
 insert into public.jobkix_supply_events(actor,action,source_id,data)
 values(p_actor::text,'robot.recipe.binding.r24',p_source,jsonb_build_object('recipeId',p_recipe));
 return jsonb_build_object('ok',true,'recipeId',p_recipe,'sourceId',p_source);
end $$;

-- Replace the existing read model in place; use domain candidates only for unbound recipes.
-- A bound source remains visible when disabled or archived; never silently substitute it.
create or replace view public.jobkix_robot_pair_candidates_r18 with(security_invoker=true) as
with pairs as (
 select recipe_id,source_id from public.jobkix_robot_bindings_r24
 union all
 select d.recipe_id,d.source_id from public.jobkix_robot_domain_candidates_r24 d
 where not exists(select 1 from public.jobkix_robot_bindings_r24 b where b.recipe_id=d.recipe_id)
)
select s.id as source_id,s.name as source_name,s.version as source_version,
 r.id as recipe_id,r.key as recipe_key,r.name as recipe_name,v.revision,r.version as recipe_version,r.active_revision,
 case when not s.approved or not s.enabled or s.archived_at is not null or s.kind<>'browser' then 'source_disabled'
 when exists(select 1 from jsonb_array_elements(v.definition->'rows') x where x->>'type'='recipe' and x->'data'->>'exampleOnly'='true') then 'template_incomplete'
 when not exists(select 1 from public.jobkix_robot_domain_candidates_r24 d where d.recipe_id=r.id and d.source_id=s.id) then 'binding_scope_changed'
 when v.verified_at is null then 'verification_required'
 when coalesce(v.verification->'sources'->s.id::text,v.verification)->>'sourceId' is distinct from s.id::text
 or coalesce(v.verification->'sources'->s.id::text,v.verification)->>'sourceVersion' is distinct from s.version::text
 or coalesce(v.verification->'sources'->s.id::text,v.verification)->>'hash' is distinct from v.hash then 'reverification_required'
 when r.active_revision is distinct from v.revision then 'verified_draft'
 else 'production_ready' end as lifecycle
from pairs p join public.jobkix_robot_recipes r on r.id=p.recipe_id
join public.jobkix_robot_recipe_versions v on v.recipe_id=r.id and v.revision=r.current_revision
join public.jobkix_supply_sources s on s.id=p.source_id
where not r.archived;

-- One collection pass for new smart launches: retain verification observations after
-- genuine native success instead of launching a redundant full second crawl.
-- Existing R18 missions retain their original continuation behavior.
create or replace function public.jobkix_robot_launch_once_r24(p_body jsonb,p_actor uuid,p_key uuid)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
declare result jsonb;
begin
 result:=public.jobkix_robot_launch_once_r18(p_body,p_actor,p_key);
 if coalesce(result->>'existing','false')<>'true'
 and coalesce(result->>'replayed','false')<>'true'
 and p_body->>'test'='true' then
  update public.jobkix_supply_missions
  set config_snapshot=(config_snapshot-'r18_continue_after_verification')||'{"r24_single_pass":true}'::jsonb
  where id::text=result->>'id' and state='queued';
 end if;
 return result;
end $$;

create or replace function public.jobkix_robot_retain_qualified_r24()
returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $$
declare m public.jobkix_supply_missions; rr record; result jsonb; n integer:=0; failed integer:=0;
begin
 select mm.* into m from public.jobkix_supply_missions mm
 join public.jobkix_supply_sources s on s.id=mm.source_id
 where mm.id::text=new.verification->>'missionId'
 and mm.config_snapshot->>'r24_single_pass'='true'
 and mm.config_snapshot->>'test'='true' and mm.state='completed' and mm.accepted>0
 and mm.robot_recipe_id=new.recipe_id and mm.robot_recipe_version=new.revision
 and mm.config_snapshot->>'recipeHash'=new.hash
 and s.approved and s.enabled and s.archived_at is null
 and s.version=mm.source_version
 and new.verification->>'sourceId'=s.id::text
 and new.verification->>'sourceVersion'=s.version::text
 and new.verification->>'hash'=new.hash;
 if not found then return new; end if;
 for rr in select id,version from public.jobkix_robot_results_r3
 where mission_id=m.id and vacancy_id is null and archived_at is null
 loop
  begin
   result:=public.jobkix_robot_promote_r3(rr.id,rr.version,m.created_by);
   n:=n+1;
  exception when others then
   failed:=failed+1;
   insert into public.jobkix_supply_events(actor,action,source_id,mission_id,data)
   values(m.created_by::text,'robot.r24.retain_failed',m.source_id,m.id,
    jsonb_build_object('resultId',rr.id,'code',SQLSTATE,'message',left(SQLERRM,300)));
  end;
 end loop;
 insert into public.jobkix_supply_events(actor,action,source_id,mission_id,data)
 values(m.created_by::text,'robot.r24.single_pass_retained',m.source_id,m.id,
 jsonb_build_object('retained',n,'failed',failed));
 return new;
end $$;
drop trigger if exists jobkix_robot_retain_qualified_r24 on public.jobkix_robot_recipe_versions;
create trigger jobkix_robot_retain_qualified_r24
 after update of verified_at,verification on public.jobkix_robot_recipe_versions
 for each row when(new.verified_at is not null and (old.verified_at is distinct from new.verified_at or old.verification is distinct from new.verification))
 execute function public.jobkix_robot_retain_qualified_r24();

do $$declare f record; begin
 for f in select p.oid::regprocedure signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname in ('jobkix_robot_sync_bindings_r24','jobkix_robot_sync_binding_trigger_r24','jobkix_robot_bind_r24','jobkix_robot_launch_once_r24','jobkix_robot_retain_qualified_r24')
 loop execute format('revoke all on function %s from public,anon,authenticated',f.signature);
 execute format('grant execute on function %s to service_role',f.signature); end loop;
end $$;
notify pgrst,'reload schema';
commit;
