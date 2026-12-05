-- R24: retain exact source revision history while separating technical compatibility.
-- No historic fingerprint is invented for an unobserved past source version.
begin;
create table if not exists public.jobkix_robot_source_fingerprints_r24(
 source_id uuid not null references public.jobkix_supply_sources(id) on delete cascade,
 version integer not null,execution_hash text not null,observed_at timestamptz not null default now(),
 primary key(source_id,version)
);
alter table public.jobkix_robot_source_fingerprints_r24 enable row level security;
revoke all on public.jobkix_robot_source_fingerprints_r24 from public,anon,authenticated;
grant select,insert,update,delete on public.jobkix_robot_source_fingerprints_r24 to service_role;

create or replace function public.jobkix_robot_source_hash_r24(s public.jobkix_supply_sources)
returns text language sql immutable security invoker set search_path=pg_catalog,public as $$
 select encode(sha256(convert_to(jsonb_build_object(
 'kind',s.kind,'endpoint',s.endpoint,'country',s.country,
 'credentialCipher',s.credential_cipher,'credentialHeader',s.credential_header,
 'config',(coalesce(s.config,'{}'::jsonb)-array['rightsReference','collectionApproval','officialApplyHosts','notes','description','controls'])
  ||jsonb_build_object('controls',(case when jsonb_typeof(s.config->'controls')='object' then s.config->'controls' else '{}'::jsonb end)-array['maxMinutes','maxPages','maxResults','sliceSeconds','retryLimit','backoffSeconds','actionTimeoutMs','browserSlots','httpSlots','perDomainSlots','globalPause','leaseSeconds','heartbeatSeconds','paceMs','evidenceDays','evidenceLimitMB','duplicateThreshold','screenshotOnError'])
 )::text,'UTF8')),'hex')
$$;
insert into public.jobkix_robot_source_fingerprints_r24(source_id,version,execution_hash)
select s.id,s.version,public.jobkix_robot_source_hash_r24(s) from public.jobkix_supply_sources s where s.kind='browser'
on conflict(source_id,version) do nothing;

create or replace function public.jobkix_robot_capture_source_fingerprint_r24()
returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $$
begin
 if new.kind='browser' then
  insert into public.jobkix_robot_source_fingerprints_r24(source_id,version,execution_hash)
  values(new.id,new.version,public.jobkix_robot_source_hash_r24(new))
  on conflict(source_id,version) do nothing;
  if not exists(select 1 from public.jobkix_robot_source_fingerprints_r24 where source_id=new.id and version=new.version and execution_hash=public.jobkix_robot_source_hash_r24(new)) then
   raise exception 'SOURCE_VERSION_REQUIRED_FOR_MATERIAL_CHANGE';
  end if;
 end if;
 return new;
end $$;
drop trigger if exists jobkix_robot_capture_source_fingerprint_r24 on public.jobkix_supply_sources;
create trigger jobkix_robot_capture_source_fingerprint_r24 after insert or update on public.jobkix_supply_sources
for each row execute function public.jobkix_robot_capture_source_fingerprint_r24();

create or replace function public.jobkix_robot_source_compatible_r24(p_source uuid,p_version integer)
returns boolean language sql stable security invoker set search_path=pg_catalog,public as $$
 select exists(select 1 from public.jobkix_supply_sources s
 left join public.jobkix_robot_source_fingerprints_r24 old on old.source_id=s.id and old.version=p_version
 where s.id=p_source and s.kind='browser' and
 (s.version=p_version or old.execution_hash=public.jobkix_robot_source_hash_r24(s)))
$$;

-- Patch exact installed native function bodies, preserving all other authority and fencing.
-- Abort the entire migration on an unexpected production function shape.
do $$declare p record; fn text; changed text;begin
 for p in select * from (values
 ('public.jobkix_robot_command(text,jsonb,uuid,uuid)',
 $p$(coalesce(rev.verification->'sources'->s.id::text,rev.verification)->>'sourceVersion')::integer is distinct from s.version$p$,
 $p$not public.jobkix_robot_source_compatible_r24(s.id,(coalesce(rev.verification->'sources'->s.id::text,rev.verification)->>'sourceVersion')::integer)$p$),
 ('public.jobkix_robot_command(text,jsonb,uuid,uuid)',
 $p$(coalesce(v.verification->'sources'->ss.id::text,v.verification)->>'sourceVersion')::integer=ss.version$p$,
 $p$public.jobkix_robot_source_compatible_r24(ss.id,(coalesce(v.verification->'sources'->ss.id::text,v.verification)->>'sourceVersion')::integer)$p$),
 ('public.jobkix_robot_command(text,jsonb,uuid,uuid)',
 $p$update public.jobkix_supply_missions set source_version=s.version where id=m.id;$p$,
 $p$if not public.jobkix_robot_source_compatible_r24(s.id,m.source_version) then raise exception 'SOURCE_REVERIFICATION_REQUIRED';end if;
    update public.jobkix_supply_missions set source_version=s.version where id=m.id;$p$),
 ('public.jobkix_robot_claim(text)',$p$s.version<>m.source_version$p$,$p$not public.jobkix_robot_source_compatible_r24(s.id,m.source_version)$p$),
 ('public.jobkix_robot_claim(text)',$p$s.version=m.source_version$p$,$p$public.jobkix_robot_source_compatible_r24(s.id,m.source_version)$p$),
 ('public.jobkix_robot_worker_before_r3(text,jsonb,text)',$p$s.version<>m.source_version$p$,$p$not public.jobkix_robot_source_compatible_r24(s.id,m.source_version)$p$),
 ('public.jobkix_robot_promote_r3(uuid,integer,uuid)',$p$v_source.version<>v_mission.source_version$p$,$p$not public.jobkix_robot_source_compatible_r24(v_source.id,v_mission.source_version)$p$),
 ('public.jobkix_robot_try_activate_r18(uuid,integer)',$p$mm.source_version=s.version$p$,$p$public.jobkix_robot_source_compatible_r24(s.id,mm.source_version)$p$),
 ('public.jobkix_robot_verified_activate_trigger_r18()',$p$mm.source_version=ss.version$p$,$p$public.jobkix_robot_source_compatible_r24(ss.id,mm.source_version)$p$),
 ('public.jobkix_robot_retain_qualified_r24()',$p$s.version=mm.source_version$p$,$p$public.jobkix_robot_source_compatible_r24(s.id,mm.source_version)$p$),
 ('public.jobkix_robot_retain_qualified_r24()',$p$new.verification->>'sourceVersion'=s.version::text$p$,$p$new.verification->>'sourceVersion'=mm.source_version::text$p$)
 ) x(signature,old_text,new_text)
 loop
  if to_regprocedure(p.signature) is null then raise exception 'R24_NATIVE_FUNCTION_MISSING: %',p.signature;end if;
  fn:=pg_get_functiondef(to_regprocedure(p.signature));
  -- Check new text first for idempotent reinstallation.
  if strpos(fn,p.new_text)>0 then continue;end if;
  if strpos(fn,p.old_text)=0 then raise exception 'R24_NATIVE_FUNCTION_SHAPE_CHANGED: %',p.signature;end if;
  changed:=replace(fn,p.old_text,p.new_text);
  execute changed;
 end loop;
end $$;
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
 or not public.jobkix_robot_source_compatible_r24(s.id,(coalesce(v.verification->'sources'->s.id::text,v.verification)->>'sourceVersion')::integer)
 or coalesce(v.verification->'sources'->s.id::text,v.verification)->>'hash' is distinct from v.hash then 'reverification_required'
 when r.active_revision is distinct from v.revision then 'verified_draft'
 else 'production_ready' end as lifecycle
from pairs p join public.jobkix_robot_recipes r on r.id=p.recipe_id
join public.jobkix_robot_recipe_versions v on v.recipe_id=r.id and v.revision=r.current_revision
join public.jobkix_supply_sources s on s.id=p.source_id
where not r.archived;
do $$declare f record;begin
 for f in select p.oid::regprocedure signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname in ('jobkix_robot_source_hash_r24','jobkix_robot_capture_source_fingerprint_r24','jobkix_robot_source_compatible_r24')
 loop execute format('revoke all on function %s from public,anon,authenticated',f.signature);
 execute format('grant execute on function %s to service_role',f.signature);end loop;
end $$;
notify pgrst,'reload schema';
commit;
