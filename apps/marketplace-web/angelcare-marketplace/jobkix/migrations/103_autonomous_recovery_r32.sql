-- R32 durable inventory recovery, with R30 as the sole publication writer.
begin;
set local lock_timeout='5s';
create table if not exists public.jobkix_r32_jobs(
 id uuid primary key,actor uuid not null,mode text not null check(mode in ('assess','recover','publish','verify')),
 filter jsonb not null default '{}',state text not null default 'running' check(state in ('running','paused','cancelled','completed')),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create table if not exists public.jobkix_r32_items(
 job_id uuid not null references public.jobkix_r32_jobs(id) on delete cascade,
 vacancy_id uuid not null references public.jobkix_supply_vacancies(id) on delete cascade,
 source_id uuid not null references public.jobkix_supply_sources(id) on delete cascade,
 state text not null default 'queued' check(state in ('queued','running','retry','recovered','published','verified','assessed','unresolved','cancelled')),
 input_version integer not null default 0,attempts integer not null default 0,token uuid,lease_until timestamptz,next_at timestamptz not null default now(),
 result jsonb not null default '{}',updated_at timestamptz not null default now(),primary key(job_id,vacancy_id)
);
create unique index if not exists jobkix_r32_one_active on public.jobkix_r32_items(vacancy_id) where state in ('queued','running','retry');
create index if not exists jobkix_r32_queue on public.jobkix_r32_items(state,next_at,source_id);
create index if not exists jobkix_r32_job_status on public.jobkix_r32_items(job_id,state);
create table if not exists public.jobkix_r32_evidence(
 vacancy_id uuid not null references public.jobkix_supply_vacancies(id) on delete cascade,
 source_id uuid not null references public.jobkix_supply_sources(id) on delete cascade,
 field text not null,value text not null,evidence_url text not null,strategy text not null,
 observed_at timestamptz not null default now(),primary key(vacancy_id,field,value,evidence_url)
);
create index if not exists jobkix_r32_evidence_source on public.jobkix_r32_evidence(source_id,field,strategy);
alter table public.jobkix_r32_jobs enable row level security;
alter table public.jobkix_r32_items enable row level security;
alter table public.jobkix_r32_evidence enable row level security;
revoke all on public.jobkix_r32_jobs,public.jobkix_r32_items,public.jobkix_r32_evidence from public,anon,authenticated;
grant select,insert,update,delete on public.jobkix_r32_jobs,public.jobkix_r32_items,public.jobkix_r32_evidence to service_role;
create or replace function public.jobkix_r32_start(p_id uuid,p_actor uuid,p_mode text,p_filter jsonb default '{}')
returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare j public.jobkix_r32_jobs;n integer;lim integer;f jsonb:=coalesce(p_filter,'{}');
begin
 if p_id is null or p_actor is null or p_mode not in ('assess','recover','publish','verify') or jsonb_typeof(f)<>'object' then raise exception 'INVALID_INPUT';end if;
 lim:=case when coalesce(f->>'limit','')~'^[0-9]{1,6}$' then greatest(1,least(100000,(f->>'limit')::integer)) else 100000 end;
 perform pg_advisory_xact_lock(hashtextextended('jobkix:r32:start:'||p_id,0));
 select * into j from public.jobkix_r32_jobs where id=p_id;
 if found then
  if j.actor<>p_actor or j.mode<>p_mode or j.filter<>f then raise exception 'IDEMPOTENCY_CONFLICT';end if;
  return jsonb_build_object('id',j.id,'queued',(select count(*) from public.jobkix_r32_items where job_id=j.id),'replayed',true);
 end if;
 insert into public.jobkix_r32_jobs(id,actor,mode,filter) values(p_id,p_actor,p_mode,f);
 insert into public.jobkix_r32_items(job_id,vacancy_id,source_id,input_version)
 select p_id,v.id,v.source_id,v.version from public.jobkix_supply_vacancies v
 where (case when p_mode='verify' then v.state='published' else v.state in ('new','ready','needs_review','approved') end)
 and (nullif(f->>'sourceId','') is null or v.source_id::text=f->>'sourceId')
 and (nullif(f->>'country','') is null or v.country=f->>'country')
 and (nullif(f->>'query','') is null or position(lower(left(f->>'query',150)) in lower(coalesce(v.title,'')||' '||coalesce(v.company,'')))>0)
 and (nullif(f->>'blocker','') is null or (public.jobkix_supply_r4_assess(v.id)->'reasons')?(f->>'blocker'))
 and (coalesce(f->>'failedOnly','false')<>'true' or exists(select 1 from public.jobkix_r32_items prev where prev.vacancy_id=v.id and prev.state='unresolved'))
 and (coalesce(f->>'auto','false')<>'true' or not exists(select 1 from public.jobkix_r32_items old where old.vacancy_id=v.id and old.input_version>=v.version))
 and not exists(select 1 from public.jobkix_r32_items active where active.vacancy_id=v.id and active.state in ('queued','running','retry'))
 order by v.id limit lim on conflict do nothing;
 get diagnostics n=row_count;
 if n=0 then update public.jobkix_r32_jobs set state='completed' where id=p_id;end if;
 return jsonb_build_object('id',p_id,'queued',n,'limit',lim);
end $$;
create or replace function public.jobkix_r32_control(p_job uuid,p_actor uuid,p_action text)
returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare j public.jobkix_r32_jobs;
begin
 if p_actor is null or p_action not in ('pause','resume','cancel') then raise exception 'INVALID_INPUT';end if;
 select * into j from public.jobkix_r32_jobs where id=p_job for update;
 if not found or j.state not in ('running','paused') then raise exception 'INVALID_TRANSITION';end if;
 update public.jobkix_r32_jobs set state=case p_action when 'pause' then 'paused' when 'resume' then 'running' else 'cancelled' end,updated_at=now() where id=p_job;
 if p_action='cancel' then update public.jobkix_r32_items set state='cancelled',token=null,lease_until=null,updated_at=now() where job_id=p_job and state in ('queued','running','retry');end if;
 return jsonb_build_object('ok',true);
end $$;
create or replace function public.jobkix_r32_claim(p_limit integer default 4)
returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare out_rows jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended('jobkix:r32:claim',0));
 update public.jobkix_r32_items set state='unresolved',result=jsonb_build_object('code','LEASE_RETRY_LIMIT'),token=null,lease_until=null,updated_at=now() where state='running' and lease_until<=now() and attempts>=8;
 update public.jobkix_r32_jobs j set state='completed',updated_at=now() where j.state='running' and not exists(select 1 from public.jobkix_r32_items i where i.job_id=j.id and i.state in ('queued','running','retry'));
 with ranked as (
 select i.job_id,i.vacancy_id,row_number() over(partition by i.source_id order by i.next_at,i.vacancy_id) rn
 from public.jobkix_r32_items i join public.jobkix_r32_jobs j on j.id=i.job_id
 where j.state='running' and ((i.state in ('queued','retry') and i.next_at<=now()) or (i.state='running' and i.lease_until<=now()))
 and not exists(select 1 from public.jobkix_r32_items x where x.source_id=i.source_id and x.state='running' and x.lease_until>now())
 ),picked as (
 select i.job_id,i.vacancy_id from public.jobkix_r32_items i join ranked r using(job_id,vacancy_id)
 where r.rn=1 order by i.next_at,i.vacancy_id limit greatest(1,least(4,coalesce(p_limit,4))) for update of i skip locked
 ),changed as (
 update public.jobkix_r32_items i set state='running',attempts=i.attempts+1,token=gen_random_uuid(),lease_until=now()+interval '3 minutes',updated_at=now()
 from picked p where i.job_id=p.job_id and i.vacancy_id=p.vacancy_id returning i.*
 )
 select coalesce(jsonb_agg(to_jsonb(c)||jsonb_build_object('actor',j.actor,'mode',j.mode)),'[]') into out_rows from changed c join public.jobkix_r32_jobs j on j.id=c.job_id;
 return out_rows;
end $$;
create or replace function public.jobkix_r32_apply(p_id uuid,p_version integer,p_actor uuid,p_patch jsonb)
returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare v public.jobkix_supply_vacancies;s public.jobkix_supply_sources;n jsonb;e record;changed boolean:=false;val text;
begin
 select * into v from public.jobkix_supply_vacancies where id=p_id for update;
 if not found or v.version<>p_version or v.state not in ('new','ready','needs_review','approved') then return jsonb_build_object('ok',false,'code','VERSION_CONFLICT');end if;
 select * into s from public.jobkix_supply_sources where id=v.source_id for share;
 if not found or s.approved is distinct from true or s.enabled is distinct from true or s.archived_at is not null or s.publication_mode not in ('full','metadata') then return jsonb_build_object('ok',false,'code','SOURCE_UNAUTHORIZED');end if;
 if p_actor is null or p_patch->>'evidenceUrl' is distinct from v.canonical_url or not public.jobkix_r3_https_url(v.canonical_url) then return jsonb_build_object('ok',false,'code','EVIDENCE_MISMATCH');end if;
 n:=coalesce(v.normalized,'{}');
 for e in select * from jsonb_each_text(coalesce(p_patch->'fields','{}')) loop
  val:=btrim(e.value);
  if val='' or lower(val) in ('unknown','n/a','null','confidential','undisclosed','not specified') then continue;end if;
  if e.key='company' and length(btrim(coalesce(v.company,'')))<2 and length(val) between 2 and 240 then v.company:=val;
  elsif e.key='title' and length(btrim(coalesce(v.title,'')))<3 and length(val) between 3 and 240 then v.title:=val;
  elsif e.key='country' and n->>'countryEvidence' is distinct from 'source' and val~'^[A-Z]{2}$' then v.country:=val;n:=n||jsonb_build_object('countryEvidence','source');
  elsif e.key='city' and coalesce(v.city,'')='' and length(val)<=160 then v.city:=val;
  elsif e.key in ('settingId','occupationId') and coalesce(n->>e.key,'') in ('','unknown')
   and exists(select 1 from public.jobkix_taxonomy where key=val and status='published' and kind=case e.key when 'settingId' then 'setting' else 'occupation' end)
   then n:=n||jsonb_build_object(e.key,val);
  else continue;end if;
  changed:=true;
  insert into public.jobkix_r32_evidence(vacancy_id,source_id,field,value,evidence_url,strategy)
  values(v.id,v.source_id,e.key,val,v.canonical_url,left(coalesce(p_patch->>'strategy','unknown'),80)) on conflict do nothing;
 end loop;
 if changed then
  update public.jobkix_supply_vacancies set title=v.title,company=v.company,country=v.country,city=v.city,normalized=n,version=version+1,updated_at=now() where id=p_id;
  insert into public.jobkix_supply_events(actor,action,source_id,mission_id,vacancy_id,data)
  values(p_actor::text,'vacancy.reconciled.r32',v.source_id,v.mission_id,v.id,jsonb_build_object('strategy',p_patch->>'strategy','evidenceUrl',v.canonical_url));
 end if;
 return jsonb_build_object('ok',true,'changed',changed);
end $$;
create or replace function public.jobkix_r32_finish(p_job uuid,p_vacancy uuid,p_token uuid,p_version integer,p_patch jsonb default '{}',p_error text default null,p_retry boolean default false)
returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare j public.jobkix_r32_jobs;i public.jobkix_r32_items;v public.jobkix_supply_vacancies;v_result jsonb;a jsonb;applied jsonb;st text;wait_seconds integer;
begin
 select * into j from public.jobkix_r32_jobs where id=p_job for update;
 select * into i from public.jobkix_r32_items where job_id=p_job and vacancy_id=p_vacancy for update;
 if not found or i.state<>'running' or i.token is distinct from p_token or i.lease_until<=now() then return jsonb_build_object('ok',false,'code','LEASE_LOST');end if;
 if j.state<>'running' then
  update public.jobkix_r32_items set state=case when j.state='paused' then 'retry' else 'cancelled' end,token=null,lease_until=null,next_at=now(),updated_at=now() where job_id=p_job and vacancy_id=p_vacancy;
  return jsonb_build_object('ok',true,'state',j.state);
 end if;
 select * into v from public.jobkix_supply_vacancies where id=p_vacancy for update;
 if j.filter->>'auto'='true' and not exists(select 1 from public.jobkix_supply_sources s where s.id=v.source_id and s.approved and s.enabled and s.archived_at is null and s.publication_mode in ('full','metadata') and s.config->>'r32AutoRecover'='true' and (j.mode<>'publish' or s.config->>'r32AutoPublish'='true')) then st:='cancelled';v_result:=jsonb_build_object('code','AUTO_AUTHORITY_REVOKED');
 elsif v.state in ('withdrawn','rejected') then st:='cancelled';v_result:=jsonb_build_object('code','VACANCY_WITHDRAWN_OR_REJECTED');
 elsif j.mode='verify' then
  st:=case when public.jobkix_r3_external_public_vacancy(v.id) is not null then 'verified' else 'unresolved' end;
  v_result:=jsonb_build_object('publicContractVisible',st='verified','liveHttpVerified',false);
 elsif j.mode='assess' then st:='assessed';v_result:=public.jobkix_supply_r4_assess(v.id);
 elsif v.state='published' then st:=case when public.jobkix_r3_external_visible(v.id) then 'published' else 'unresolved' end;v_result:=public.jobkix_supply_r4_assess(v.id);
 elsif v.version<>p_version then st:='retry';v_result:=jsonb_build_object('code','VERSION_CONFLICT');
 else
  perform public.jobkix_r31_repair(v.id,j.actor);
  select * into v from public.jobkix_supply_vacancies where id=p_vacancy;
  if jsonb_typeof(p_patch->'fields')='object' and p_patch->'fields'<>'{}'::jsonb then
   applied:=public.jobkix_r32_apply(v.id,v.version,j.actor,p_patch);
   select * into v from public.jobkix_supply_vacancies where id=p_vacancy;
  end if;
  a:=public.jobkix_supply_r4_assess(v.id);
  v_result:=jsonb_build_object('assessment',a,'repair',applied,'recoveryError',p_error);
  if a->>'eligible'='true' then
   if j.mode='publish' then
    v_result:=public.jobkix_robot_approve_publish(v.id,v.version,j.actor,md5(j.id::text||':'||v.id::text||':'||v.version::text)::uuid,null,null);
    st:=case when v_result->>'ok'='true' and public.jobkix_r3_external_visible(v.id) then 'published' else 'unresolved' end;
   else st:='recovered';end if;
  elsif p_retry and not exists(select 1 from jsonb_array_elements_text(coalesce(a->'reasons','[]')) b(code) where b.code not in ('IDENTITY_INCOMPLETE','SOURCE_COUNTRY_REQUIRED','CHILD_SECTOR_EVIDENCE_REQUIRED','SOURCE_OBSERVATION_STALE','APPLICATION_DESTINATION_REQUIRED')) then st:='retry';
  else st:='unresolved';end if;
 end if;
 if st='retry' and i.attempts>=8 then st:='unresolved';v_result:=coalesce(v_result,'{}')||jsonb_build_object('code','RETRY_LIMIT');end if;
 wait_seconds:=least(3600,30*(2^least(7,i.attempts))::integer);
 update public.jobkix_r32_items set state=st,input_version=(select version from public.jobkix_supply_vacancies where id=p_vacancy),result=coalesce(v_result,'{}'),token=null,lease_until=null,next_at=now()+make_interval(secs=>wait_seconds),updated_at=now() where job_id=p_job and vacancy_id=p_vacancy;
 if not exists(select 1 from public.jobkix_r32_items where job_id=p_job and state in ('queued','running','retry')) then update public.jobkix_r32_jobs set state='completed',updated_at=now() where id=p_job;end if;
 return jsonb_build_object('ok',true,'state',st,'result',v_result);
end $$;
create or replace function public.jobkix_r32_dashboard()
returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $$
 with recent as (select * from public.jobkix_r32_jobs order by created_at desc limit 15),
 counts as (select j.id,coalesce(jsonb_object_agg(c.state,c.n) filter(where c.state is not null),'{}') counts,coalesce(sum(c.n),0) total from recent j left join lateral(select state,count(*) n from public.jobkix_r32_items where job_id=j.id group by state)c on true group by j.id),
 learned as (select source_id,field,strategy,count(distinct vacancy_id) observations from public.jobkix_r32_evidence group by source_id,field,strategy order by observations desc limit 50)
 select jsonb_build_object('jobs',coalesce((select jsonb_agg(to_jsonb(j)||jsonb_build_object('counts',c.counts,'total',c.total) order by j.created_at desc) from recent j join counts c using(id)),'[]'),
 'learning',coalesce((select jsonb_agg(to_jsonb(l)) from learned l),'[]'),
 'recentFailures',coalesce((select jsonb_agg(to_jsonb(x)) from (select i.vacancy_id,v.title,i.result,i.attempts from public.jobkix_r32_items i join public.jobkix_supply_vacancies v on v.id=i.vacancy_id where i.state='unresolved' order by i.updated_at desc limit 30)x),'[]'))
$$;
revoke all on function public.jobkix_r32_start(uuid,uuid,text,jsonb),public.jobkix_r32_control(uuid,uuid,text),public.jobkix_r32_claim(integer),public.jobkix_r32_apply(uuid,integer,uuid,jsonb),public.jobkix_r32_finish(uuid,uuid,uuid,integer,jsonb,text,boolean),public.jobkix_r32_dashboard() from public,anon,authenticated;
grant execute on function public.jobkix_r32_start(uuid,uuid,text,jsonb),public.jobkix_r32_control(uuid,uuid,text),public.jobkix_r32_claim(integer),public.jobkix_r32_apply(uuid,integer,uuid,jsonb),public.jobkix_r32_finish(uuid,uuid,uuid,integer,jsonb,text,boolean),public.jobkix_r32_dashboard() to service_role;

-- Explicit source-level opt-in provides continuous recovery without a new admin approval.
create or replace function public.jobkix_r32_auto_enqueue()
returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare s record;n integer:=0;res jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended('jobkix:r32:auto',0));
 for s in select x.id,coalesce(x.updated_by,x.created_by) actor,x.config
 from public.jobkix_supply_sources x
 where x.approved and x.enabled and x.archived_at is null and x.publication_mode in ('full','metadata')
 and x.config->>'r32AutoRecover'='true' and coalesce(x.updated_by,x.created_by) is not null
 and not exists(select 1 from public.jobkix_r32_jobs j where j.state in ('running','paused') and j.filter->>'sourceId'=x.id::text and j.filter->>'auto'='true')
 and exists(select 1 from public.jobkix_supply_vacancies v where v.source_id=x.id and v.state in ('new','ready','needs_review','approved')
   and not exists(select 1 from public.jobkix_r32_items i where i.vacancy_id=v.id and (i.input_version>=v.version or i.state in ('queued','running','retry'))))
 order by x.id limit 4
 loop
  res:=public.jobkix_r32_start(gen_random_uuid(),s.actor,case when s.config->>'r32AutoPublish'='true' then 'publish' else 'recover' end,jsonb_build_object('auto',true,'sourceId',s.id,'limit',1000));
  n:=n+coalesce((res->>'queued')::integer,0);
 end loop;
 return jsonb_build_object('queued',n);
end $$;

-- Persist observations from conservative API mapping fallback, without overwriting
-- the connector's operator-configured mapping or copying one vacancy into another.
create or replace function public.jobkix_r32_record_mapping()
returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $$
declare e record;val text;kind text;
begin
 if jsonb_typeof(new.raw->'_r32_mapping') is distinct from 'object' or new.raw->>'url' is distinct from new.canonical_url then return new;end if;
 select s.kind into kind from public.jobkix_supply_sources s where s.id=new.source_id;
 if kind is distinct from 'api' then return new;end if;
 for e in select * from jsonb_each_text(new.raw->'_r32_mapping') loop
  val:=case e.key when 'title' then new.title when 'company' then new.company when 'country' then new.country::text else null end;
  if val is null or val='' or e.value not in ('jobTitle','position.title','hiringOrganization.name','company.name','employer.name','jobLocation.address.addressCountry','location.countryCode','location.country') then continue;end if;
  insert into public.jobkix_r32_evidence(vacancy_id,source_id,field,value,evidence_url,strategy)
  values(new.id,new.source_id,e.key,val,new.canonical_url,'api-map:'||e.value) on conflict do nothing;
 end loop;
 return new;
end $$;
drop trigger if exists jobkix_r32_record_mapping on public.jobkix_supply_vacancies;
create trigger jobkix_r32_record_mapping after insert or update of raw on public.jobkix_supply_vacancies for each row execute function public.jobkix_r32_record_mapping();
revoke all on function public.jobkix_r32_auto_enqueue(),public.jobkix_r32_record_mapping() from public,anon,authenticated;
grant execute on function public.jobkix_r32_auto_enqueue(),public.jobkix_r32_record_mapping() to service_role;

insert into public.jobkix_schema_versions(version) values(103) on conflict do nothing;
notify pgrst,'reload schema';
commit;
