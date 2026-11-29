-- JobKix Supply Robot R1. Additive, human-controlled collection authority.
begin;
create table if not exists public.jobkix_robot_recipes(
 id uuid primary key default gen_random_uuid(),key text not null unique,name text not null,
 version integer not null default 1,current_revision integer not null default 1,active_revision integer,
 archived boolean not null default false,created_by uuid not null,updated_by uuid not null,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table if not exists public.jobkix_robot_recipe_versions(
 id uuid primary key default gen_random_uuid(),recipe_id uuid not null references public.jobkix_robot_recipes(id),revision integer not null,
 definition jsonb not null,hash text not null check(hash~'^[0-9a-f]{64}$'),verified_at timestamptz,verification jsonb,
 created_by uuid not null,created_at timestamptz not null default now(),unique(recipe_id,revision),check(definition->>'schema'='jobkix.robot.recipe/1'));
create table if not exists public.jobkix_robot_receipts(
 actor text not null,key uuid not null,action text not null,payload_hash text not null,result jsonb not null,created_at timestamptz not null default now(),primary key(actor,key));
create table if not exists public.jobkix_robot_control(
 id integer primary key check(id=1),version integer not null default 1,settings jsonb not null,updated_by uuid,updated_at timestamptz not null default now());
insert into public.jobkix_robot_control(id,settings) values(1,'{"globalPause":true,"browserSlots":1,"httpSlots":2,"perDomainSlots":1,"leaseSeconds":90,"heartbeatSeconds":10}') on conflict do nothing;
create table if not exists public.jobkix_robot_profiles(
 id uuid primary key default gen_random_uuid(),name text not null,source_id uuid not null references public.jobkix_supply_sources(id),config jsonb not null default '{}',
 version integer not null default 1,created_by uuid not null,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table if not exists public.jobkix_robot_sessions(
 id uuid primary key default gen_random_uuid(),actor uuid not null,source_id uuid not null references public.jobkix_supply_sources(id),profile_id uuid references public.jobkix_robot_profiles(id),
 recipe_id uuid references public.jobkix_robot_recipes(id),mission_id uuid references public.jobkix_supply_missions(id),
 state text not null default 'opening' check(state in('opening','active','paused','closed','failed')),config jsonb not null default '{}',error_code text,
 version integer not null default 1,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),expires_at timestamptz not null);
create unique index if not exists jobkix_robot_profile_lease on public.jobkix_robot_sessions(profile_id) where profile_id is not null and state in('opening','active','paused');
create table if not exists public.jobkix_robot_evidence(
 id uuid primary key,mission_id uuid references public.jobkix_supply_missions(id),session_id uuid references public.jobkix_robot_sessions(id),step_id text,
 url text not null,mime text not null,bytes bigint not null check(bytes>=0),sha256 text not null check(sha256~'^[0-9a-f]{64}$'),object_key text not null unique,
 redacted boolean not null default true,expires_at timestamptz not null,created_at timestamptz not null default now());
create table if not exists public.jobkix_robot_proposals(
 id uuid primary key default gen_random_uuid(),vacancy_id uuid not null references public.jobkix_supply_vacancies(id),content_hash text not null,payload jsonb not null,
 version integer not null default 1,state text not null default 'needs_review' check(state in('needs_review','approved','rejected','superseded')),
 created_at timestamptz not null default now(),reviewed_by uuid,reviewed_at timestamptz,unique(vacancy_id,content_hash));
create table if not exists public.jobkix_robot_publications(
 vacancy_id uuid primary key references public.jobkix_supply_vacancies(id),content_hash text not null,snapshot jsonb not null,
 approved_by uuid,approved_at timestamptz not null default now(),legacy boolean not null default false);
create table if not exists public.jobkix_robot_publication_history(
 id uuid primary key default gen_random_uuid(),vacancy_id uuid not null references public.jobkix_supply_vacancies(id),version integer not null,
 content_hash text not null,snapshot jsonb not null,approved_by uuid,approved_at timestamptz not null default now(),legacy boolean not null default false,unique(vacancy_id,version));
create table if not exists public.jobkix_robot_labels(
 key text primary key,name text not null,version integer not null default 1,created_by uuid not null,created_at timestamptz not null default now());
create table if not exists public.jobkix_robot_dictionaries(
 key text primary key,name text not null,entries jsonb not null default '{}',version integer not null default 1,created_by uuid not null,updated_at timestamptz not null default now());
create table if not exists public.jobkix_robot_seen(
 mission_id uuid not null references public.jobkix_supply_missions(id),identity text not null,content_hash text not null,
 created_at timestamptz not null default now(),primary key(mission_id,identity,content_hash));
create table if not exists public.jobkix_robot_duplicates(
 id uuid primary key default gen_random_uuid(),left_id uuid not null references public.jobkix_supply_vacancies(id),right_id uuid not null references public.jobkix_supply_vacancies(id),
 score integer not null check(score between 0 and 100),reason jsonb not null default '{}',state text not null default 'pending' check(state in('pending','linked','dismissed')),
 version integer not null default 1,reviewed_by uuid,created_at timestamptz not null default now(),unique(left_id,right_id),check(left_id<>right_id));
create table if not exists public.jobkix_robot_schedules(
 id uuid primary key default gen_random_uuid(),source_id uuid not null references public.jobkix_supply_sources(id),recipe_id uuid not null references public.jobkix_robot_recipes(id),
 revision integer not null,name text not null,enabled boolean not null default false,spec jsonb not null,variables jsonb not null default '{}',controls jsonb not null default '{}',
 profile_id uuid references public.jobkix_robot_profiles(id),priority integer not null default 50,next_due_at timestamptz,last_due_at timestamptz,last_status text,last_mission_id uuid,
 version integer not null default 1,created_by uuid not null,updated_at timestamptz not null default now());
alter table public.jobkix_robot_schedules add column if not exists failure_streak integer not null default 0;
create index if not exists jobkix_robot_schedule_due on public.jobkix_robot_schedules(next_due_at) where enabled;

alter table public.jobkix_supply_sources drop constraint if exists jobkix_supply_sources_kind_check;
alter table public.jobkix_supply_sources add constraint jobkix_supply_sources_kind_check check(kind in('api','scrapy','jobspy','browser'));
alter table public.jobkix_supply_sources alter column country drop not null;
alter table public.jobkix_supply_vacancies alter column country drop not null;
alter table public.jobkix_supply_missions alter column country drop not null;
alter table public.jobkix_supply_missions drop constraint if exists jobkix_supply_missions_state_check;
alter table public.jobkix_supply_missions add constraint jobkix_supply_missions_state_check check(state in('queued','running','pausing','paused','intervention_required','blocked','cancelling','cancelled','completed','partial','failed'));
alter table public.jobkix_supply_missions add column if not exists robot_recipe_id uuid references public.jobkix_robot_recipes(id);
alter table public.jobkix_supply_missions add column if not exists robot_recipe_version integer;
alter table public.jobkix_supply_missions add column if not exists robot_plan jsonb;
alter table public.jobkix_supply_missions add column if not exists robot_recoveries integer not null default 0;
alter table public.jobkix_supply_missions add column if not exists robot_controls jsonb not null default '{}';
alter table public.jobkix_supply_missions add column if not exists robot_variables jsonb not null default '{}';
alter table public.jobkix_supply_missions add column if not exists robot_checkpoint jsonb not null default '{}';
alter table public.jobkix_supply_missions add column if not exists robot_progress jsonb not null default '{}';
alter table public.jobkix_supply_missions add column if not exists robot_priority integer not null default 50;
alter table public.jobkix_supply_missions add column if not exists robot_fence bigint not null default 0;
alter table public.jobkix_supply_missions add column if not exists robot_due_at timestamptz not null default now();
alter table public.jobkix_supply_missions add column if not exists robot_version integer not null default 1;
alter table public.jobkix_supply_missions add column if not exists robot_profile_id uuid references public.jobkix_robot_profiles(id);
create index if not exists jobkix_robot_queue on public.jobkix_supply_missions(robot_due_at,robot_priority desc,created_at) where robot_recipe_id is not null and state in('queued','running');

do $$declare t record;begin
 for t in select tablename from pg_tables where schemaname='public' and tablename like 'jobkix_robot_%' loop
  execute format('alter table public.%I enable row level security',t.tablename);
  execute format('revoke all on public.%I from public,anon,authenticated',t.tablename);
  execute format('grant all on public.%I to service_role',t.tablename);
 end loop;
end $$;
create or replace function public.jobkix_robot_material(v jsonb) returns jsonb language sql immutable as $$
 select jsonb_build_object('title',v->'title','company',v->'company','country',v->'country','city',v->'city','canonical_url',v->'canonical_url',
 'description',v->'description','salary_text',v->'salary_text','work_mode',v->'work_mode','posted_at',v->'posted_at','normalized',v->'normalized');
$$;
insert into public.jobkix_robot_publications(vacancy_id,content_hash,snapshot,approved_by,legacy)
 select id,encode(digest(public.jobkix_robot_material(to_jsonb(v))::text,'sha256'),'hex'),to_jsonb(v),published_by,true from public.jobkix_supply_vacancies v where state='published' on conflict do nothing;
insert into public.jobkix_robot_publication_history(vacancy_id,version,content_hash,snapshot,approved_by,legacy)
 select vacancy_id,(snapshot->>'version')::integer,content_hash,snapshot,approved_by,legacy from public.jobkix_robot_publications on conflict do nothing;

create or replace function public.jobkix_robot_merge(n jsonb,old_n jsonb,protect boolean,url text) returns jsonb language plpgsql immutable as $$
declare result jsonb:=n;overrides jsonb:='{}';k text;editorial jsonb;scope jsonb;
begin
 foreach k in array array['settingId','occupationId','workSchedule','contractType','sponsorship','relocation'] loop
  if jsonb_typeof(old_n->'manualOverrides'->k)='string' then overrides:=overrides||jsonb_build_object(k,old_n->'manualOverrides'->k);
  elsif protect and coalesce(old_n->>k,'')<>'' then overrides:=overrides||jsonb_build_object(k,old_n->k);end if;
 end loop;
 result:=result||overrides||jsonb_build_object('manualOverrides',overrides);editorial:=old_n->'editorialOverrides';scope:=old_n->'nicheReview';
 if editorial->>'evidenceUrl'=url and old_n->>'editorialEvidenceUrl'=url and url like 'https://%' then
  result:=result||jsonb_build_object('duties',editorial->'duties','requirements',editorial->'requirements','editorialOverrides',editorial,'editorialEvidenceUrl',url);
 end if;
 if scope->>'evidenceUrl'=url and scope->'settingId'=result->'settingId' and scope->'occupationId'=result->'occupationId' then result:=result||jsonb_build_object('nicheReview',scope);end if;
 return result;
end $$;
create or replace function public.jobkix_robot_preserve_live() returns trigger language plpgsql as $$
declare incoming jsonb;h text;seen_at timestamptz;begin
 if old.state='published' and new.state='published' and current_setting('jobkix.robot.editorial',true) is distinct from 'yes'
 and public.jobkix_robot_material(to_jsonb(old))<>public.jobkix_robot_material(to_jsonb(new)) then
  incoming:=to_jsonb(new);h:=encode(digest(public.jobkix_robot_material(incoming)::text,'sha256'),'hex');seen_at:=new.last_seen;
  insert into public.jobkix_robot_proposals(vacancy_id,content_hash,payload) values(old.id,h,incoming) on conflict do nothing;
  new:=old;new.last_seen:=greatest(old.last_seen,seen_at);new.version:=old.version+1;new.updated_at:=now();
 end if;return new;
end $$;
drop trigger if exists jobkix_robot_preserve_live on public.jobkix_supply_vacancies;
create trigger jobkix_robot_preserve_live before update on public.jobkix_supply_vacancies for each row execute function public.jobkix_robot_preserve_live();

do $$begin
 if to_regprocedure('public.jobkix_supply_r4_decide_before_robot(uuid,integer,text,text,uuid,boolean)') is null then
  alter function public.jobkix_supply_r4_decide(uuid,integer,text,text,uuid,boolean) rename to jobkix_supply_r4_decide_before_robot;
 end if;
end $$;
create or replace function public.jobkix_supply_r4_decide(p_id uuid,p_version integer,p_action text,p_actor text,p_key uuid,p_automatic boolean default false)
 returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare result jsonb;v jsonb;h text;begin
 if p_automatic then return jsonb_build_object('ok',false,'code','EDITORIAL_APPROVAL_REQUIRED');end if;
 result:=public.jobkix_supply_r4_decide_before_robot(p_id,p_version,p_action,p_actor,p_key,false);
 if result->>'ok'='true' and p_action='published' then
  select to_jsonb(x) into v from public.jobkix_supply_vacancies x where id=p_id;
  h:=encode(digest(public.jobkix_robot_material(v)::text,'sha256'),'hex');
  insert into public.jobkix_robot_publications(vacancy_id,content_hash,snapshot,approved_by,legacy) values(p_id,h,v,p_actor::uuid,false)
  on conflict(vacancy_id) do update set content_hash=excluded.content_hash,snapshot=excluded.snapshot,approved_by=excluded.approved_by,approved_at=now(),legacy=false;
  insert into public.jobkix_robot_publication_history(vacancy_id,version,content_hash,snapshot,approved_by) values(p_id,(v->>'version')::integer,h,v,p_actor::uuid) on conflict do nothing;
 end if;return result;
end $$;
revoke all on function public.jobkix_supply_r4_decide_before_robot(uuid,integer,text,text,uuid,boolean) from public,anon,authenticated;
revoke all on function public.jobkix_supply_r4_decide(uuid,integer,text,text,uuid,boolean) from public,anon,authenticated;
grant execute on function public.jobkix_supply_r4_decide(uuid,integer,text,text,uuid,boolean) to service_role;

drop function if exists public.jobkix_robot_approve_publish(uuid,integer,uuid,uuid,uuid);
create or replace function public.jobkix_robot_approve_publish(p_id uuid,p_version integer,p_actor uuid,p_key uuid,p_proposal uuid default null,p_proposal_version integer default null)
 returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare prior public.jobkix_robot_receipts;v public.jobkix_supply_vacancies;proposal public.jobkix_robot_proposals;result jsonb;h text;failure jsonb;
begin
 h:=encode(digest(jsonb_build_array(p_id,p_version,p_proposal,p_proposal_version)::text,'sha256'),'hex');perform pg_advisory_xact_lock(hashtextextended(p_actor::text||':'||p_key::text,0));
 select * into prior from public.jobkix_robot_receipts where actor=p_actor::text and key=p_key;
 if found then if prior.action<>'approve_publish' or prior.payload_hash<>h then return jsonb_build_object('ok',false,'code','IDEMPOTENCY_CONFLICT');end if;return prior.result||'{"replayed":true}'::jsonb;end if;
 select * into v from public.jobkix_supply_vacancies where id=p_id for update;
 if not found then return jsonb_build_object('ok',false,'code','NOT_FOUND');end if;
 if v.version<>p_version then return jsonb_build_object('ok',false,'code','VERSION_CONFLICT');end if;
 begin
  perform set_config('jobkix.robot.editorial','yes',true);
  if p_proposal is not null then
   select * into proposal from public.jobkix_robot_proposals where id=p_proposal and vacancy_id=p_id and state='needs_review' for update;
   if not found then return jsonb_build_object('ok',false,'code','PROPOSAL_UNAVAILABLE');end if;if proposal.version is distinct from p_proposal_version then return jsonb_build_object('ok',false,'code','VERSION_CONFLICT');end if;
   update public.jobkix_supply_vacancies set title=proposal.payload->>'title',company=coalesce(proposal.payload->>'company',''),country=proposal.payload->>'country',city=coalesce(proposal.payload->>'city',''),canonical_url=proposal.payload->>'canonical_url',description=coalesce(proposal.payload->>'description',''),salary_text=coalesce(proposal.payload->>'salary_text',''),work_mode=coalesce(proposal.payload->>'work_mode',''),posted_at=proposal.payload->>'posted_at',normalized=proposal.payload->'normalized',raw=proposal.payload->'raw',quality_score=coalesce((proposal.payload->>'quality_score')::integer,0),state='approved',approved_by=p_actor,version=version+1 where id=p_id returning * into v;
  elsif v.state in('new','ready','needs_review') then
   if v.state='new' then update public.jobkix_supply_vacancies set state='needs_review' where id=p_id;end if;
   result:=public.jobkix_supply_r4_decide(p_id,v.version,'approved',p_actor::text,gen_random_uuid(),false);
   if result->>'ok'<>'true' then failure:=result;raise exception 'ROBOT_APPROVAL_FAILED';end if;
   select * into v from public.jobkix_supply_vacancies where id=p_id;
  end if;
  result:=public.jobkix_supply_r4_decide(p_id,v.version,'published',p_actor::text,gen_random_uuid(),false);
  if result->>'ok'<>'true' then failure:=result;raise exception 'ROBOT_PUBLICATION_FAILED';end if;
  if p_proposal is not null then update public.jobkix_robot_proposals set state=case when id=p_proposal then 'approved' else 'superseded' end,reviewed_by=p_actor,reviewed_at=now(),version=version+1 where vacancy_id=p_id and state='needs_review';end if;
  insert into public.jobkix_robot_receipts(actor,key,action,payload_hash,result) values(p_actor::text,p_key,'approve_publish',h,result);
  perform set_config('jobkix.robot.editorial','no',true);return result;
 exception when raise_exception then
  perform set_config('jobkix.robot.editorial','no',true);if failure is not null then return failure;end if;raise;
 end;
end $$;

create or replace function public.jobkix_robot_command(p_action text,p_body jsonb,p_actor uuid,p_key uuid)
 returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare prior public.jobkix_robot_receipts;h text;result jsonb;r public.jobkix_robot_recipes;rev public.jobkix_robot_recipe_versions;
 m public.jobkix_supply_missions;s public.jobkix_supply_sources;rid uuid;next_revision integer;definition jsonb;expected integer;src jsonb;cfg jsonb;
begin
 if p_actor is null or p_key is null then raise exception 'INVALID_INPUT';end if;
 h:=encode(digest(p_body::text,'sha256'),'hex');perform pg_advisory_xact_lock(hashtextextended(p_actor::text||':'||p_key::text,0));
 select * into prior from public.jobkix_robot_receipts where actor=p_actor::text and key=p_key;
 if found then if prior.action<>p_action or prior.payload_hash<>h then raise exception 'IDEMPOTENCY_CONFLICT';end if;return prior.result||'{"replayed":true}'::jsonb;end if;
 if p_action='recipe.save' then
  definition:=p_body->'definition';if definition->>'schema'<>'jobkix.robot.recipe/1' or jsonb_typeof(definition->'rows')<>'array' then raise exception 'RECIPE_INVALID';end if;
  if p_body->>'id' is not null then
   select * into r from public.jobkix_robot_recipes where id=(p_body->>'id')::uuid for update;
   if not found then raise exception 'NOT_FOUND';end if;if r.version<>(p_body->>'version')::integer then raise exception 'VERSION_CONFLICT';end if;
   if r.key<>definition->>'key' then raise exception 'RECIPE_KEY_IMMUTABLE';end if;rid:=r.id;next_revision:=r.current_revision+1;
   update public.jobkix_robot_recipes set current_revision=next_revision,name=p_body->>'name',version=version+1,updated_by=p_actor,updated_at=now() where id=rid;
  else rid:=gen_random_uuid();next_revision:=1;insert into public.jobkix_robot_recipes(id,key,name,created_by,updated_by) values(rid,definition->>'key',p_body->>'name',p_actor,p_actor);end if;
  insert into public.jobkix_robot_recipe_versions(recipe_id,revision,definition,hash,created_by) values(rid,next_revision,definition,p_body->>'hash',p_actor);
  result:=jsonb_build_object('id',rid,'revision',next_revision,'version',coalesce(r.version,0)+1,'disabled',true);
 elsif p_action in('recipe.promote','recipe.archive','recipe.restore') then
  select * into r from public.jobkix_robot_recipes where id=(p_body->>'id')::uuid for update;
  if not found then raise exception 'NOT_FOUND';end if;if r.version<>(p_body->>'version')::integer then raise exception 'VERSION_CONFLICT';end if;
  if p_action='recipe.promote' then
   select * into rev from public.jobkix_robot_recipe_versions where recipe_id=r.id and revision=(p_body->>'revision')::integer;
   if not found or rev.verified_at is null then raise exception 'VERIFICATION_REQUIRED';end if;
   update public.jobkix_robot_recipes set active_revision=rev.revision,archived=false,version=version+1,updated_by=p_actor,updated_at=now() where id=r.id;
  else update public.jobkix_robot_recipes set archived=p_action='recipe.archive',version=version+1,updated_by=p_actor,updated_at=now() where id=r.id;end if;result:=jsonb_build_object('id',r.id,'version',r.version+1);
 elsif p_action='source.save' then
  src:=p_body->'source';
  if src->>'id' is not null then
   select * into s from public.jobkix_supply_sources where id=(src->>'id')::uuid for update;
   if not found or s.version<>(src->>'expectedVersion')::integer then raise exception 'VERSION_CONFLICT';end if;
   update public.jobkix_supply_sources set name=src->>'name',kind=src->>'kind',country=nullif(src->>'country',''),endpoint=src->>'endpoint',config=src->'config',enabled=(src->>'enabled')::boolean,approved=(src->>'approved')::boolean,publication_mode=src->>'publicationMode',updated_by=p_actor,updated_at=now(),version=version+1 where id=s.id returning id,version into rid,expected;
  else
   insert into public.jobkix_supply_sources(name,kind,country,endpoint,config,approved,enabled,publication_mode,created_by,updated_by) values(src->>'name',src->>'kind',nullif(src->>'country',''),src->>'endpoint',src->'config',(src->>'approved')::boolean,(src->>'enabled')::boolean,src->>'publicationMode',p_actor,p_actor) returning id,version into rid,expected;
  end if;result:=jsonb_build_object('id',rid,'version',expected);
 elsif p_action='mission.launch' then
  select * into s from public.jobkix_supply_sources where id=(p_body->>'sourceId')::uuid for share;
  if not found or not s.approved or not s.enabled or s.archived_at is not null then raise exception 'SOURCE_UNAUTHORIZED';end if;
  select * into r from public.jobkix_robot_recipes where id=(p_body->>'recipeId')::uuid for share;
  if not found or r.archived then raise exception 'RECIPE_UNAVAILABLE';end if;
  select * into rev from public.jobkix_robot_recipe_versions where recipe_id=r.id and revision=(p_body->>'revision')::integer;
  if not found then raise exception 'NOT_FOUND';end if;
  if not coalesce((p_body->>'test')::boolean,false) and (rev.verified_at is null or r.active_revision is distinct from rev.revision or coalesce(rev.verification->'sources'->s.id::text,rev.verification)->>'sourceId' is distinct from s.id::text or (coalesce(rev.verification->'sources'->s.id::text,rev.verification)->>'sourceVersion')::integer is distinct from s.version) then raise exception 'VERIFICATION_REQUIRED';end if;
  if exists(select 1 from jsonb_array_elements(rev.definition->'rows') x where x->>'type'='recipe' and coalesce((x->'data'->>'exampleOnly')::boolean,false)) then raise exception 'EXAMPLE_ONLY';end if;
  if p_body->>'profileId' is not null and not exists(select 1 from public.jobkix_robot_profiles where id=(p_body->>'profileId')::uuid and source_id=s.id) then raise exception 'PROFILE_SCOPE_INVALID';end if;
  rid:=gen_random_uuid();insert into public.jobkix_supply_missions(id,source_id,country,config_snapshot,source_version,created_by,robot_recipe_id,robot_recipe_version,robot_plan,robot_controls,robot_variables,robot_priority,robot_due_at,robot_profile_id)
   values(rid,s.id,null,jsonb_build_object('protocol','jobkix.robot.worker/1','test',coalesce((p_body->>'test')::boolean,false),'recipeHash',rev.hash,'publication_mode',s.publication_mode),s.version,p_actor,r.id,rev.revision,rev.definition,p_body->'controls',coalesce(p_body->'variables','{}'),coalesce((p_body->>'priority')::integer,50),coalesce((p_body->>'dueAt')::timestamptz,now()),nullif(p_body->>'profileId','')::uuid);
  result:=jsonb_build_object('id',rid,'state','queued','version',1);
 elsif p_action in('mission.pause','mission.resume','mission.cancel','mission.retry','mission.configure') then
  select * into m from public.jobkix_supply_missions where id=(p_body->>'id')::uuid and robot_recipe_id is not null for update;
  if not found then raise exception 'NOT_FOUND';end if;if m.robot_version<>(p_body->>'version')::integer then raise exception 'VERSION_CONFLICT';end if;
  if p_action='mission.configure' then
   if m.state in('running','pausing','cancelling') then raise exception 'PAUSE_BEFORE_CONFIGURE';end if;
   update public.jobkix_supply_missions set robot_controls=p_body->'controls',robot_priority=coalesce((p_body->>'priority')::integer,robot_priority),robot_version=robot_version+1,updated_at=now() where id=m.id;
  else
   if p_action in('mission.resume','mission.retry') then
    select * into s from public.jobkix_supply_sources where id=m.source_id for share;
    select * into rev from public.jobkix_robot_recipe_versions where recipe_id=m.robot_recipe_id and revision=m.robot_recipe_version;
    if not s.approved or not s.enabled or s.archived_at is not null or not coalesce((m.config_snapshot->>'test')::boolean,false) and (coalesce(rev.verification->'sources'->s.id::text,rev.verification)->>'sourceId' is distinct from s.id::text or (coalesce(rev.verification->'sources'->s.id::text,rev.verification)->>'sourceVersion')::integer is distinct from s.version) then raise exception 'SOURCE_REVERIFICATION_REQUIRED';end if;
    update public.jobkix_supply_missions set source_version=s.version where id=m.id;
   end if;
   if p_action='mission.pause' and m.state not in('queued','running') or p_action='mission.resume' and m.state not in('paused','intervention_required','blocked','partial') or p_action='mission.retry' and m.state not in('failed','partial','blocked') or p_action='mission.cancel' and m.state in('completed','cancelled') then raise exception 'INVALID_TRANSITION';end if;
   update public.jobkix_supply_missions set state=case when p_action='mission.pause' then case when m.state='running' then 'pausing' else 'paused' end when p_action='mission.cancel' then case when m.state='running' then 'cancelling' else 'cancelled' end else 'queued' end,robot_version=robot_version+1,robot_due_at=now(),robot_recoveries=0,error_message=null,updated_at=now(),ended_at=null where id=m.id;
  end if;result:=jsonb_build_object('id',m.id,'version',m.robot_version+1);
 elsif p_action='controls.save' then
  select version into expected from public.jobkix_robot_control where id=1 for update;if expected<>(p_body->>'version')::integer then raise exception 'VERSION_CONFLICT';end if;
  update public.jobkix_robot_control set settings=p_body->'settings',version=version+1,updated_by=p_actor,updated_at=now() where id=1;
  update public.jobkix_supply_r3_control set global_pause=coalesce((p_body->'settings'->>'globalPause')::boolean,true),updated_by=p_actor::text,updated_at=now() where id=1;
  result:=jsonb_build_object('version',expected+1);
 elsif p_action='profile.save' then
  if p_body->>'id' is null then insert into public.jobkix_robot_profiles(name,source_id,config,created_by) values(p_body->>'name',(p_body->>'sourceId')::uuid,p_body->'config',p_actor) returning id,version into rid,expected;
  else update public.jobkix_robot_profiles set name=p_body->>'name',config=p_body->'config',version=version+1,updated_at=now() where id=(p_body->>'id')::uuid and version=(p_body->>'version')::integer returning id,version into rid,expected;if not found then raise exception 'VERSION_CONFLICT';end if;end if;result:=jsonb_build_object('id',rid,'version',expected);
 elsif p_action='label.save' then
  insert into public.jobkix_robot_labels(key,name,created_by) values(p_body->>'key',p_body->>'name',p_actor) on conflict(key) do update set name=excluded.name,version=jobkix_robot_labels.version+1;result:=jsonb_build_object('key',p_body->>'key');
 elsif p_action='dictionary.save' then
  if p_body->>'version' is not null then select version into expected from public.jobkix_robot_dictionaries where key=p_body->>'key' for update;if expected is distinct from (p_body->>'version')::integer then raise exception 'VERSION_CONFLICT';end if;end if;
  insert into public.jobkix_robot_dictionaries(key,name,entries,created_by) values(p_body->>'key',p_body->>'name',p_body->'entries',p_actor) on conflict(key) do update set name=excluded.name,entries=excluded.entries,version=jobkix_robot_dictionaries.version+1,updated_at=now();result:=jsonb_build_object('key',p_body->>'key');
 elsif p_action='schedule.save' then
  if coalesce((p_body->>'enabled')::boolean,false) and not exists(select 1 from public.jobkix_robot_recipe_versions v join public.jobkix_robot_recipes rr on rr.id=v.recipe_id join public.jobkix_supply_sources ss on ss.id=(p_body->>'sourceId')::uuid where v.recipe_id=(p_body->>'recipeId')::uuid and v.revision=(p_body->>'revision')::integer and v.verified_at is not null and rr.active_revision=v.revision and not rr.archived and ss.approved and ss.enabled and ss.archived_at is null and coalesce(v.verification->'sources'->ss.id::text,v.verification)->>'sourceId'=ss.id::text and (coalesce(v.verification->'sources'->ss.id::text,v.verification)->>'sourceVersion')::integer=ss.version) then raise exception 'VERIFICATION_REQUIRED';end if;
  if p_body->>'id' is null then
   insert into public.jobkix_robot_schedules(source_id,recipe_id,revision,name,enabled,spec,variables,controls,profile_id,priority,next_due_at,created_by) values((p_body->>'sourceId')::uuid,(p_body->>'recipeId')::uuid,(p_body->>'revision')::integer,p_body->>'name',(p_body->>'enabled')::boolean,p_body->'spec',p_body->'variables',p_body->'controls',nullif(p_body->>'profileId','')::uuid,coalesce((p_body->>'priority')::integer,50),(p_body->>'nextDueAt')::timestamptz,p_actor) returning id,version into rid,expected;
  else update public.jobkix_robot_schedules set source_id=(p_body->>'sourceId')::uuid,recipe_id=(p_body->>'recipeId')::uuid,revision=(p_body->>'revision')::integer,profile_id=nullif(p_body->>'profileId','')::uuid,name=p_body->>'name',enabled=(p_body->>'enabled')::boolean,spec=p_body->'spec',variables=p_body->'variables',controls=p_body->'controls',priority=(p_body->>'priority')::integer,next_due_at=(p_body->>'nextDueAt')::timestamptz,failure_streak=0,version=version+1,updated_at=now() where id=(p_body->>'id')::uuid and version=(p_body->>'version')::integer returning id,version into rid,expected;if not found then raise exception 'VERSION_CONFLICT';end if;end if;result:=jsonb_build_object('id',rid,'version',expected);
 elsif p_action='offer.prepare' then
  if p_body->>'proposalId' is not null then
   select version into expected from public.jobkix_robot_proposals where id=(p_body->>'proposalId')::uuid and vacancy_id=(p_body->>'id')::uuid and state='needs_review' for update;
   if expected is null or expected is distinct from (p_body->>'proposalVersion')::integer then raise exception 'VERSION_CONFLICT';end if;
   update public.jobkix_robot_proposals set payload=(payload||(p_body->'record')),version=version+1 where id=(p_body->>'proposalId')::uuid;
   result:=jsonb_build_object('id',p_body->>'id','proposalId',p_body->>'proposalId','version',expected+1);
  else
   select version into expected from public.jobkix_supply_vacancies where id=(p_body->>'id')::uuid and state not in('published','withdrawn') for update;
   if expected is null or expected is distinct from (p_body->>'version')::integer then raise exception 'VERSION_CONFLICT';end if;
   src:=p_body->'record';
   update public.jobkix_supply_vacancies set title=src->>'title',company=coalesce(src->>'company',''),country=nullif(src->>'country',''),city=coalesce(src->>'city',''),description=coalesce(src->>'description',''),salary_text=coalesce(src->>'salary_text',''),work_mode=coalesce(src->>'work_mode',''),normalized=src->'normalized',raw=src->'raw',quality_score=(src->>'quality_score')::integer,review_notes=coalesce(p_body->>'notes','Source-confirmed preparation'),state='needs_review',version=version+1,updated_at=now() where id=(p_body->>'id')::uuid;
   result:=jsonb_build_object('id',p_body->>'id','version',expected+1);
  end if;
 elsif p_action='proposal.reject' then
  update public.jobkix_robot_proposals set state='rejected',reviewed_by=p_actor,reviewed_at=now(),version=version+1 where id=(p_body->>'id')::uuid and version=(p_body->>'version')::integer and state='needs_review' returning id,version into rid,expected;if not found then raise exception 'VERSION_CONFLICT';end if;result:=jsonb_build_object('id',rid,'version',expected);
 elsif p_action='duplicate.resolve' then
  if p_body->>'state' not in('linked','dismissed') then raise exception 'INVALID_INPUT';end if;
  update public.jobkix_robot_duplicates set state=p_body->>'state',reviewed_by=p_actor,version=version+1 where id=(p_body->>'id')::uuid and version=(p_body->>'version')::integer returning id,version into rid,expected;if not found then raise exception 'VERSION_CONFLICT';end if;result:=jsonb_build_object('id',rid,'version',expected);
 else raise exception 'ACTION_UNSUPPORTED';end if;
 insert into public.jobkix_supply_events(actor,action,data) values(p_actor::text,'robot.'||p_action,p_body-'definition'-'variables'||jsonb_build_object('result',result));
 insert into public.jobkix_robot_receipts(actor,key,action,payload_hash,result) values(p_actor::text,p_key,p_action,h,result);return result||'{"ok":true}'::jsonb;
end $$;

create or replace function public.jobkix_robot_mode(p_plan jsonb) returns text language sql immutable security invoker set search_path=pg_catalog,public as $$
 select coalesce((select value->'data'->>'mode' from jsonb_array_elements(p_plan->'rows') where value->>'type'='recipe' limit 1),'browser');
$$;
create or replace function public.jobkix_robot_claim(p_worker text) returns setof public.jobkix_supply_missions language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare rid uuid;c jsonb;begin
 if p_worker!~'^[A-Za-z0-9_-]{4,128}$' then raise exception 'INVALID_WORKER';end if;
 perform pg_advisory_xact_lock(915202637);select settings into c from public.jobkix_robot_control where id=1;if coalesce((c->>'globalPause')::boolean,true) then return;end if;
 update public.jobkix_supply_missions m set state='blocked',error_message='SOURCE_REVERIFICATION_REQUIRED',robot_version=robot_version+1,updated_at=now() from public.jobkix_supply_sources s where m.source_id=s.id and m.robot_recipe_id is not null and m.state='queued' and (not s.approved or not s.enabled or s.archived_at is not null or s.version<>m.source_version);
 update public.jobkix_robot_sessions set state='closed',updated_at=now() where expires_at<now() and state in('opening','active','paused');
 update public.jobkix_supply_missions set state=case when state='pausing' then 'paused' when state='cancelling' then 'cancelled' else 'blocked' end,worker_id=null,lease_until=null,robot_version=robot_version+1,error_message='LEASE_RECOVERY_LIMIT',updated_at=now()
 where robot_recipe_id is not null and lease_until<now() and (state in('pausing','cancelling') or state='running' and robot_recoveries>=coalesce((c->>'retryLimit')::integer,3));
 select m.id into rid from public.jobkix_supply_missions m join public.jobkix_supply_sources s on s.id=m.source_id
 where m.robot_recipe_id is not null and s.approved and s.enabled and s.archived_at is null and s.version=m.source_version and (m.state='queued' or m.state='running' and m.lease_until<now()) and m.robot_due_at<=now()
 and (select count(*) from public.jobkix_supply_missions other where other.id<>m.id and other.robot_recipe_id is not null and other.state in('running','pausing','cancelling') and other.lease_until>now() and public.jobkix_robot_mode(other.robot_plan)=public.jobkix_robot_mode(m.robot_plan))
   +(case when public.jobkix_robot_mode(m.robot_plan)='browser' then (select count(*) from public.jobkix_robot_sessions bs where bs.mission_id is null and bs.state in('opening','active','paused') and bs.expires_at>now()) else 0 end)
   <case when public.jobkix_robot_mode(m.robot_plan)='http' then coalesce((c->>'httpSlots')::integer,2) else coalesce((c->>'browserSlots')::integer,1) end
 and (select count(*) from public.jobkix_supply_missions other join public.jobkix_supply_sources os on os.id=other.source_id where other.id<>m.id and other.robot_recipe_id is not null and other.state in('running','pausing','cancelling') and other.lease_until>now() and lower(split_part(split_part(os.endpoint,'://',2),'/',1))=lower(split_part(split_part(s.endpoint,'://',2),'/',1)))<coalesce((c->>'perDomainSlots')::integer,1)
 and not exists(select 1 from public.jobkix_robot_sessions bs where m.robot_profile_id is not null and bs.profile_id=m.robot_profile_id and bs.state in('opening','active','paused') and bs.expires_at>now())
 order by m.robot_priority+least(100,extract(epoch from(now()-m.created_at))/300) desc,m.created_at for update of m skip locked limit 1;
 if rid is null then return;end if;
 update public.jobkix_supply_missions set robot_recoveries=robot_recoveries+case when state='running' then 1 else 0 end,state='running',worker_id=p_worker,robot_fence=robot_fence+1,started_at=coalesce(started_at,now()),lease_until=now()+make_interval(secs=>coalesce((c->>'leaseSeconds')::integer,90)),attempts=attempts+1,robot_version=robot_version+1,updated_at=now() where id=rid;
 insert into public.jobkix_robot_sessions(id,actor,source_id,profile_id,recipe_id,mission_id,expires_at)
  select id,created_by,source_id,robot_profile_id,robot_recipe_id,id,lease_until from public.jobkix_supply_missions where id=rid
  on conflict(id) do update set state='opening',expires_at=excluded.expires_at,updated_at=now();
 return query select * from public.jobkix_supply_missions where id=rid;
end $$;

-- Portable token similarity; suggestions never merge or remove offers automatically.
create or replace function public.jobkix_robot_similarity(p_left text,p_right text) returns integer language sql immutable security invoker set search_path=pg_catalog,public as $$
 with a as(select distinct unnest(regexp_split_to_array(lower(trim(coalesce(p_left,''))),'[^[:alnum:]]+')) t),
 b as(select distinct unnest(regexp_split_to_array(lower(trim(coalesce(p_right,''))),'[^[:alnum:]]+')) t),
 u as(select t from a where t<>'' union select t from b where t<>''),i as(select t from a where t<>'' intersect select t from b where t<>'')
 select case when (select count(*) from u)=0 then 0 else ((select count(*) from i)*100/(select count(*) from u))::integer end;
$$;
create index if not exists jobkix_robot_duplicate_company_country on public.jobkix_supply_vacancies(lower(company),country) where state not in('rejected','withdrawn');

create or replace function public.jobkix_robot_worker(p_action text,p_body jsonb,p_worker text) returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare m public.jobkix_supply_missions;s public.jobkix_supply_sources;v jsonb;existing public.jobkix_supply_vacancies;result jsonb;h text;prior public.jobkix_robot_receipts;c jsonb;
 n_accepted integer:=0;n_duplicate integer:=0;next_state text;eid uuid;
begin
 select * into m from public.jobkix_supply_missions where id=(p_body->>'missionId')::uuid for update;
 if not found or m.robot_recipe_id is null or m.worker_id is distinct from p_worker or m.robot_fence is distinct from (p_body->>'fence')::bigint or m.lease_until<now() or m.state not in('running','pausing','cancelling') then raise exception 'LEASE_LOST';end if;
 select * into s from public.jobkix_supply_sources where id=m.source_id for share;select settings into c from public.jobkix_robot_control where id=1;
 if p_action='heartbeat' then
  update public.jobkix_supply_missions set robot_progress=coalesce(p_body->'progress',robot_progress),lease_until=now()+make_interval(secs=>coalesce((c->>'leaseSeconds')::integer,90)),updated_at=now() where id=m.id;
  update public.jobkix_robot_sessions set expires_at=now()+make_interval(secs=>coalesce((c->>'leaseSeconds')::integer,90)),updated_at=now() where id=m.id;
  return jsonb_build_object('state',case when not s.approved or not s.enabled or s.archived_at is not null or s.version<>m.source_version then 'blocked' when coalesce((c->>'globalPause')::boolean,true) then 'pausing' else m.state end);
 elsif p_action='checkpoint' then
  update public.jobkix_supply_missions set robot_checkpoint=p_body->'checkpoint',robot_progress=coalesce(p_body->'progress',robot_progress),updated_at=now() where id=m.id;return '{"saved":true}'::jsonb;
 elsif p_action='session.started' then update public.jobkix_robot_sessions set state='active',updated_at=now() where id=m.id;return '{"ok":true}'::jsonb;
 elsif p_action='evidence' then
  v:=p_body->'evidence';insert into public.jobkix_robot_evidence(id,mission_id,session_id,step_id,url,mime,bytes,sha256,object_key,redacted,expires_at)
   values((v->>'id')::uuid,m.id,m.id,v->>'stepId',v->>'url',v->>'mime',(v->>'bytes')::bigint,v->>'sha256',v->>'objectKey',true,(v->>'expiresAt')::timestamptz) on conflict do nothing;return jsonb_build_object('id',v->>'id');
 elsif p_action='finish' then
  next_state:=p_body->>'state';if next_state not in('completed','partial','paused','intervention_required','blocked','cancelled','failed','queued') then raise exception 'INVALID_TRANSITION';end if;
  if m.state='cancelling' then next_state:='cancelled';elsif m.state='pausing' then next_state:='paused';end if;if not s.approved or not s.enabled or s.archived_at is not null or s.version<>m.source_version then next_state:='blocked';end if;
  update public.jobkix_supply_missions set state=next_state,robot_checkpoint=coalesce(p_body->'checkpoint',robot_checkpoint),robot_progress=coalesce(p_body->'progress',robot_progress),error_message=left(p_body->>'error',450),lease_until=null,worker_id=null,robot_version=robot_version+1,ended_at=case when next_state='queued' then null else now() end,updated_at=now() where id=m.id;
  update public.jobkix_robot_sessions set state='closed',updated_at=now() where id=m.id;
  if next_state='completed' and coalesce((m.config_snapshot->>'test')::boolean,false) and m.accepted>0 and coalesce((p_body->>'assertionsPassed')::boolean,false) then
   update public.jobkix_robot_recipe_versions set verified_at=now(),verification=coalesce(verification,'{}')||jsonb_build_object('missionId',m.id,'sourceId',m.source_id,'sourceVersion',m.source_version,'progress',p_body->'progress','hash',m.config_snapshot->>'recipeHash','sources',coalesce(verification->'sources','{}')||jsonb_build_object(m.source_id::text,jsonb_build_object('missionId',m.id,'sourceId',m.source_id,'sourceVersion',m.source_version,'hash',m.config_snapshot->>'recipeHash'))) where recipe_id=m.robot_recipe_id and revision=m.robot_recipe_version and hash=m.config_snapshot->>'recipeHash';
  end if;
  insert into public.jobkix_supply_events(actor,action,mission_id,source_id,data) values(p_worker,'robot.mission.'||next_state,m.id,m.source_id,p_body-'checkpoint');return jsonb_build_object('state',next_state);
 end if;
 if p_action<>'batch' then raise exception 'ACTION_UNSUPPORTED';end if;
 if not s.approved or not s.enabled or s.archived_at is not null or s.version<>m.source_version or coalesce((c->>'globalPause')::boolean,true) or m.state<>'running' then raise exception 'SOURCE_UNAUTHORIZED';end if;
 h:=encode(digest((p_body->'items')::text,'sha256'),'hex');select * into prior from public.jobkix_robot_receipts where actor=p_worker and key=(p_body->>'key')::uuid;
 if found then if prior.payload_hash<>h or prior.action<>'batch:'||m.id::text then raise exception 'IDEMPOTENCY_CONFLICT';end if;return prior.result||'{"replayed":true}'::jsonb;end if;
 if jsonb_typeof(p_body->'items')<>'array' or jsonb_array_length(p_body->'items')>40 then raise exception 'BATCH_INVALID';end if;
 for v in select value from jsonb_array_elements(p_body->'items') loop
  insert into public.jobkix_robot_seen(mission_id,identity,content_hash) values(m.id,v->>'fingerprint',encode(digest(public.jobkix_robot_material(v)::text,'sha256'),'hex')) on conflict do nothing;
  if not found then n_duplicate:=n_duplicate+1;continue;end if;
  if not coalesce((m.config_snapshot->>'test')::boolean,false) then
   select * into existing from public.jobkix_supply_vacancies where source_id=m.source_id and ((nullif(v->>'external_ref','') is not null and external_ref=v->>'external_ref') or fingerprint=v->>'fingerprint') order by first_seen limit 1 for update;
   if existing.id is null then
    insert into public.jobkix_supply_vacancies(source_id,mission_id,fingerprint,external_ref,title,company,country,city,canonical_url,description,salary_text,work_mode,posted_at,raw,normalized,state,quality_score)
     values(m.source_id,m.id,v->>'fingerprint',v->>'external_ref',v->>'title',coalesce(v->>'company',''),nullif(v->>'country',''),coalesce(v->>'city',''),v->>'canonical_url',coalesce(v->>'description',''),coalesce(v->>'salary_text',''),coalesce(v->>'work_mode',''),v->>'posted_at',coalesce(v->'raw','{}'),coalesce(v->'normalized','{}'),'needs_review',(v->>'quality_score')::integer) returning id into eid;
   else
    eid:=existing.id;update public.jobkix_supply_vacancies set mission_id=m.id,title=v->>'title',company=coalesce(v->>'company',''),country=nullif(v->>'country',''),city=coalesce(v->>'city',''),canonical_url=v->>'canonical_url',description=coalesce(v->>'description',''),salary_text=coalesce(v->>'salary_text',''),work_mode=coalesce(v->>'work_mode',''),posted_at=v->>'posted_at',raw=coalesce(v->'raw','{}'),normalized=public.jobkix_robot_merge(coalesce(v->'normalized','{}'),existing.normalized,existing.review_notes<>'' or existing.state in('approved','published'),v->>'canonical_url'),last_seen=now(),quality_score=(v->>'quality_score')::integer,state=case when state in('published','rejected','withdrawn') then state else 'needs_review' end,version=version+1,updated_at=now() where id=existing.id;
   end if;
   insert into public.jobkix_robot_duplicates(left_id,right_id,score,reason)
    select least(eid,other.id),greatest(eid,other.id),public.jobkix_robot_similarity(other.title,v->>'title'),jsonb_build_object('match','similar title, same employer and country across sources','threshold',coalesce((c->>'duplicateThreshold')::integer,92)) from public.jobkix_supply_vacancies other
    where other.id<>eid and other.source_id<>m.source_id and public.jobkix_robot_similarity(other.title,v->>'title')>=coalesce((c->>'duplicateThreshold')::integer,92) and lower(other.company)=lower(v->>'company') and other.company<>'' and other.country is not distinct from nullif(v->>'country','') and other.state not in('rejected','withdrawn') on conflict do nothing;
  end if;n_accepted:=n_accepted+1;
 end loop;
 update public.jobkix_supply_missions set processed=processed+n_accepted+n_duplicate+coalesce((p_body->>'rejected')::integer,0),accepted=accepted+n_accepted,rejected=rejected+coalesce((p_body->>'rejected')::integer,0),updated_at=now() where id=m.id;
 result:=jsonb_build_object('accepted',n_accepted,'duplicates',n_duplicate,'test',coalesce((m.config_snapshot->>'test')::boolean,false));insert into public.jobkix_robot_receipts(actor,key,action,payload_hash,result) values(p_worker,(p_body->>'key')::uuid,'batch:'||m.id::text,h,result);return result;
end $$;

create or replace function public.jobkix_robot_schedule_dispatch(p_id uuid,p_due timestamptz,p_next timestamptz,p_skip boolean default false) returns jsonb
 language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare s public.jobkix_robot_schedules;result jsonb;c jsonb;begin
 select * into s from public.jobkix_robot_schedules where id=p_id for update;
 if not found or not s.enabled or s.next_due_at is distinct from p_due or s.next_due_at>now() then return '{"skipped":true}'::jsonb;end if;
 select settings into c from public.jobkix_robot_control where id=1;if coalesce((c->>'globalPause')::boolean,true) then return '{"paused":true}'::jsonb;end if;
 if p_skip or exists(select 1 from public.jobkix_supply_missions m where m.robot_recipe_id=s.recipe_id and m.source_id=s.source_id and m.state in('queued','running','pausing','cancelling')) then
  update public.jobkix_robot_schedules set next_due_at=p_next,last_due_at=p_due,last_status=case when p_skip then 'missed' when s.spec->>'overlap'='skip' then 'overlap_skipped' else 'overlap_coalesced' end,updated_at=now() where id=p_id;return '{"skipped":true}'::jsonb;
 end if;
 result:=public.jobkix_robot_command('mission.launch',jsonb_build_object('sourceId',s.source_id,'recipeId',s.recipe_id,'revision',s.revision,'profileId',s.profile_id,'controls',s.controls,'variables',s.variables,'priority',s.priority),s.created_by,gen_random_uuid());
 update public.jobkix_robot_schedules set next_due_at=p_next,last_due_at=p_due,last_status='queued',failure_streak=0,last_mission_id=(result->>'id')::uuid,updated_at=now() where id=p_id;
 return result;
end $$;

create or replace function public.jobkix_robot_schedule_failure(p_id uuid,p_due timestamptz,p_code text) returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare s public.jobkix_robot_schedules;c jsonb;n integer;blocked boolean;begin
 select * into s from public.jobkix_robot_schedules where id=p_id for update;
 if not found or not s.enabled or s.next_due_at is distinct from p_due then return '{"skipped":true}'::jsonb;end if;
 select settings into c from public.jobkix_robot_control where id=1;n:=s.failure_streak+1;blocked:=n>coalesce((s.spec->>'retryLimit')::integer,2);
 update public.jobkix_robot_schedules set failure_streak=n,enabled=not blocked,last_status=case when blocked then 'blocked:' else 'retry:' end||left(p_code,100),next_due_at=case when blocked then null else now()+make_interval(secs=>coalesce((c->>'backoffSeconds')::integer,30)*power(2,n-1)::integer) end,updated_at=now() where id=p_id;
 insert into public.jobkix_supply_events(actor,action,source_id,data) values('jobkix-robot-scheduler','robot.schedule.failure',s.source_id,jsonb_build_object('id',s.id,'attempt',n,'code',left(p_code,100),'blocked',blocked));
 return jsonb_build_object('blocked',blocked,'attempt',n);
end $$;

-- Legacy collectors never claim plans they do not understand.
create or replace function public.jobkix_supply_claim(p_worker text) returns setof public.jobkix_supply_missions language plpgsql security definer set search_path=public as $$
declare row_id uuid;begin
 if length(p_worker)<4 or length(p_worker)>128 then raise exception 'INVALID_WORKER';end if;
 update public.jobkix_supply_missions set state='failed',ended_at=now(),error_message='Worker lease exhausted after 3 attempts',updated_at=now() where robot_recipe_id is null and state='running' and lease_until<now() and attempts>=3;
 select id into row_id from public.jobkix_supply_missions where robot_recipe_id is null and (state='queued' or state='running' and lease_until<now() and attempts<3) order by created_at asc for update skip locked limit 1;
 if row_id is null then return;end if;
 return query update public.jobkix_supply_missions set state='running',worker_id=p_worker,started_at=now(),updated_at=now(),attempts=attempts+1,lease_until=now()+interval '15 minutes' where id=row_id returning *;
end $$;
do $$declare f record;begin
 for f in select p.oid::regprocedure signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'jobkix_robot_%' loop
  execute format('revoke all on function %s from public,anon,authenticated',f.signature);execute format('grant execute on function %s to service_role',f.signature);
 end loop;
end $$;
insert into public.jobkix_schema_versions(version) values(37) on conflict do nothing;
commit;
