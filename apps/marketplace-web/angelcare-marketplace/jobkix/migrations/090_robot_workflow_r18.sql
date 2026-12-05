-- R18: reuse native verification, activate only genuinely verified current revisions.
-- Deploy after 038 and the current native robot migrations. No collection or publication on install.
begin;
create or replace function public.jobkix_robot_try_activate_r18(p_recipe uuid,p_revision integer)
returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $$
declare v public.jobkix_robot_recipe_versions; r public.jobkix_robot_recipes; proof jsonb; m public.jobkix_supply_missions;
begin
 select * into v from public.jobkix_robot_recipe_versions where recipe_id=p_recipe and revision=p_revision;
 if not found or v.verified_at is null then return false; end if;
 select * into r from public.jobkix_robot_recipes where id=p_recipe for update;
 if not found or r.archived or r.current_revision<>p_revision or r.active_revision=p_revision then return false; end if;
 if exists(select 1 from jsonb_array_elements(v.definition->'rows') x where x->>'type'='recipe' and x->'data'->>'exampleOnly'='true') then return false; end if;
 for proof in
   select v.verification
   union all
   select value from jsonb_each(case when jsonb_typeof(v.verification->'sources')='object' then v.verification->'sources' else '{}'::jsonb end)
 loop
   if proof->>'hash' is distinct from v.hash then continue; end if;
   select mm.* into m from public.jobkix_supply_missions mm
   join public.jobkix_supply_sources s on s.id=mm.source_id
   where mm.id::text=proof->>'missionId' and mm.source_id::text=proof->>'sourceId'
     and mm.source_version::text=proof->>'sourceVersion' and mm.source_version=s.version
     and mm.robot_recipe_id=p_recipe and mm.robot_recipe_version=p_revision
     and mm.config_snapshot->>'test'='true' and mm.config_snapshot->>'recipeHash'=v.hash
     and mm.state='completed' and mm.accepted>0
     and s.approved and s.enabled and s.archived_at is null;
   if found then
     update public.jobkix_robot_recipes set active_revision=p_revision,version=version+1,
       updated_by=coalesce(m.created_by,r.updated_by),updated_at=now() where id=p_recipe;
     insert into public.jobkix_supply_events(actor,action,source_id,mission_id,data)
     values(coalesce(m.created_by::text,'robot-r18'),'robot.recipe.auto_activate',m.source_id,m.id,
       jsonb_build_object('recipeId',p_recipe,'revision',p_revision,'hash',v.hash,'sourceVersion',m.source_version));
     return true;
   end if;
 end loop;
 return false;
end $$;
revoke all on function public.jobkix_robot_try_activate_r18(uuid,integer) from public,anon,authenticated;
grant execute on function public.jobkix_robot_try_activate_r18(uuid,integer) to service_role;

create or replace function public.jobkix_robot_verified_activate_trigger_r18()
returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $$
declare m public.jobkix_supply_missions; launched jsonb;
begin
 if new.verified_at is not null then
   begin
     perform public.jobkix_robot_try_activate_r18(new.recipe_id,new.revision);
     select mm.* into m from public.jobkix_supply_missions mm
       join public.jobkix_robot_recipes r on r.id=mm.robot_recipe_id
       join public.jobkix_supply_sources ss on ss.id=mm.source_id
       where mm.id::text=new.verification->>'missionId'
       and mm.source_id::text=new.verification->>'sourceId'
       and mm.source_version::text=new.verification->>'sourceVersion'
       and mm.source_version=ss.version and ss.approved and ss.enabled and ss.archived_at is null
       and mm.robot_recipe_id=new.recipe_id and mm.robot_recipe_version=new.revision
       and mm.state='completed' and mm.accepted>0 and mm.created_by is not null
       and mm.config_snapshot->>'test'='true'
       and mm.config_snapshot->>'r18_continue_after_verification'='true'
       and mm.config_snapshot->>'recipeHash'=new.hash and new.verification->>'hash'=new.hash
       and r.current_revision=new.revision and r.active_revision=new.revision and not r.archived;
     if found then
       begin
         if not pg_try_advisory_xact_lock(hashtextextended('jobkix-r18:'||m.source_id::text||':'||m.robot_recipe_id::text,0)) then raise exception 'PAIR_START_IN_PROGRESS'; end if;
         launched:=public.jobkix_robot_launch_once_r18(jsonb_build_object(
           'sourceId',m.source_id,'recipeId',m.robot_recipe_id,'revision',m.robot_recipe_version,
           'profileId',m.robot_profile_id,'controls',m.robot_controls,'variables',m.robot_variables,
           'priority',m.robot_priority,'test',false),m.created_by,md5('jobkix-r18-followup:'||m.id::text)::uuid);
         insert into public.jobkix_supply_events(actor,action,source_id,mission_id,data)
         values(m.created_by::text,'robot.recipe.production_continuation',m.source_id,m.id,launched);
       exception when others then
         -- Verification and activation remain valid even when the next launch needs attention.
         insert into public.jobkix_supply_events(actor,action,source_id,mission_id,data)
         values(m.created_by::text,'robot.recipe.continuation_failed',m.source_id,m.id,
           jsonb_build_object('code',SQLSTATE,'message',left(SQLERRM,300)));
       end;
     end if;
   exception when others then
     raise warning 'R18 activation deferred: %',SQLSTATE;
   end;
 end if;
 return new;
end $$;
revoke all on function public.jobkix_robot_verified_activate_trigger_r18() from public,anon,authenticated;
grant execute on function public.jobkix_robot_verified_activate_trigger_r18() to service_role;
drop trigger if exists jobkix_robot_verified_activate_r18 on public.jobkix_robot_recipe_versions;
create trigger jobkix_robot_verified_activate_r18
after update of verified_at,verification on public.jobkix_robot_recipe_versions
for each row when (new.verified_at is not null and (old.verified_at is distinct from new.verified_at or old.verification is distinct from new.verification))
execute function public.jobkix_robot_verified_activate_trigger_r18();

-- Existing verified drafts: only the native completed mission receipt can activate them.
do $$declare rr record; begin
 for rr in select id,current_revision from public.jobkix_robot_recipes where not archived and active_revision is distinct from current_revision
 loop perform public.jobkix_robot_try_activate_r18(rr.id,rr.current_revision); end loop;
end $$;

-- Serialized launch for R18 callers. Reuse open mission rather than duplicate it.
create or replace function public.jobkix_robot_launch_once_r18(p_body jsonb,p_actor uuid,p_key uuid)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
declare existing public.jobkix_supply_missions; launched jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended('jobkix-r18:'||(p_body->>'sourceId')||':'||(p_body->>'recipeId'),0));
 select * into existing from public.jobkix_supply_missions
 where source_id=(p_body->>'sourceId')::uuid and robot_recipe_id=(p_body->>'recipeId')::uuid
 and state in('queued','running','pausing','cancelling','paused','intervention_required','blocked')
 order by created_at desc limit 1;
 if found then return jsonb_build_object('id',existing.id,'state',existing.state,'existing',true); end if;
 launched:=public.jobkix_robot_command('mission.launch',p_body,p_actor,p_key);
 if p_body->>'test'='true' and coalesce(launched->>'replayed','false')<>'true' then
   update public.jobkix_supply_missions set config_snapshot=config_snapshot||'{"r18_continue_after_verification":true}'::jsonb
   where id::text=launched->>'id' and state='queued';
 end if;
 return launched;
end $$;
revoke all on function public.jobkix_robot_launch_once_r18(jsonb,uuid,uuid) from public,anon,authenticated;
grant execute on function public.jobkix_robot_launch_once_r18(jsonb,uuid,uuid) to service_role;
-- Explicit association read model: exact current primary-domain candidates, never guesses.
create or replace view public.jobkix_robot_pair_candidates_r18 with(security_invoker=true) as
select s.id as source_id,s.name as source_name,s.version as source_version,
 r.id as recipe_id,r.key as recipe_key,r.name as recipe_name,v.revision,r.version as recipe_version,r.active_revision,
 case when not s.approved or not s.enabled then 'source_disabled'
 when v.verified_at is null then 'verification_required'
 when coalesce(v.verification->'sources'->s.id::text,v.verification)->>'sourceId' is distinct from s.id::text
 or coalesce(v.verification->'sources'->s.id::text,v.verification)->>'sourceVersion' is distinct from s.version::text
 or coalesce(v.verification->'sources'->s.id::text,v.verification)->>'hash' is distinct from v.hash then 'reverification_required'
 when r.active_revision is distinct from v.revision then 'verified_draft'
 else 'production_ready' end as lifecycle
from public.jobkix_robot_recipes r
join public.jobkix_robot_recipe_versions v on v.recipe_id=r.id and v.revision=r.current_revision
cross join lateral(select x->'data'->'allowedDomains'->>0 as host from jsonb_array_elements(v.definition->'rows') x where x->>'type'='recipe' limit 1) meta
join public.jobkix_supply_sources s on s.kind='browser' and s.archived_at is null and
 lower(substring(s.endpoint from '^https?://([^/:?#]+)'))=lower(meta.host)
where not r.archived;
revoke all on public.jobkix_robot_pair_candidates_r18 from public,anon,authenticated;
grant select on public.jobkix_robot_pair_candidates_r18 to service_role;

-- Preserve every source config field and rights reference on availability changes.
create or replace function public.jobkix_robot_source_lifecycle_r18(p_id uuid,p_version integer,p_operation text,p_actor uuid)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
declare s public.jobkix_supply_sources; new_enabled boolean; new_archived timestamptz; new_version integer;
begin
 if p_actor is null or p_operation not in ('enable','disable','archive','restore') then raise exception 'INVALID_INPUT'; end if;
 select * into s from public.jobkix_supply_sources where id=p_id and kind='browser' for update;
 if not found then raise exception 'NOT_FOUND'; end if;
 if s.version is distinct from p_version then raise exception 'VERSION_CONFLICT'; end if;
 new_enabled:=s.enabled;new_archived:=s.archived_at;
 case p_operation
 when 'enable' then
   if s.archived_at is not null or not s.approved or nullif(btrim(s.config->>'rightsReference'),'') is null then raise exception 'SOURCE_UNAUTHORIZED'; end if;
   new_enabled:=true;
 when 'disable' then new_enabled:=false;
 when 'archive' then new_enabled:=false;new_archived:=coalesce(s.archived_at,now());
 when 'restore' then
   if s.archived_at is not null then new_enabled:=false;new_archived:=null; end if;
 end case;
 if new_enabled is not distinct from s.enabled and new_archived is not distinct from s.archived_at then
   return jsonb_build_object('ok',true,'id',s.id,'version',s.version,'enabled',s.enabled,'archived_at',s.archived_at,'unchanged',true);
 end if;
 update public.jobkix_supply_sources set enabled=new_enabled,archived_at=new_archived,version=version+1,updated_at=now(),updated_by=p_actor
 where id=s.id returning version into new_version;
 insert into public.jobkix_supply_events(actor,action,source_id,data)
 values(p_actor::text,'robot.source.'||p_operation,s.id,jsonb_build_object('version',new_version,'enabled',new_enabled,'archived_at',new_archived));
 return jsonb_build_object('ok',true,'id',s.id,'version',new_version,'enabled',new_enabled,'archived_at',new_archived);
end $$;
revoke all on function public.jobkix_robot_source_lifecycle_r18(uuid,integer,text,uuid) from public,anon,authenticated;
grant execute on function public.jobkix_robot_source_lifecycle_r18(uuid,integer,text,uuid) to service_role;

notify pgrst,'reload schema';
commit;
