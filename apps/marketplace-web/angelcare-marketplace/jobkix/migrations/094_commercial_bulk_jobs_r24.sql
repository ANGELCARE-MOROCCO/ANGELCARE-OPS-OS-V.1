-- Durable canonical commercial batches. No collection is started during installation.
begin;
create table if not exists public.jobkix_commercial_jobs_r24(
 id uuid primary key default gen_random_uuid(),actor uuid not null,request_key uuid not null,
 action text not null check(action in ('assess','preview','reconcile','confirm','undo','publish')),
 payload jsonb not null default '{}',filter jsonb not null default '{}',request_hash text not null,
 state text not null default 'queued' check(state in ('queued','running','completed','completed_with_errors','cancelled')),
 total integer not null default 0,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(actor,request_key)
);
create table if not exists public.jobkix_commercial_job_items_r24(
 job_id uuid not null references public.jobkix_commercial_jobs_r24(id) on delete cascade,
 vacancy_id uuid not null,expected_version integer not null,evidence_url text not null,
 state text not null default 'queued' check(state in ('queued','running','done','failed','cancelled')),
 claim_token uuid,lease_until timestamptz,attempts integer not null default 0,
 result jsonb not null default '{}',updated_at timestamptz not null default now(),
 primary key(job_id,vacancy_id)
);
create index if not exists jobkix_commercial_job_items_queue_r24 on public.jobkix_commercial_job_items_r24(state,job_id,lease_until);
alter table public.jobkix_commercial_jobs_r24 enable row level security;
alter table public.jobkix_commercial_job_items_r24 enable row level security;
revoke all on public.jobkix_commercial_jobs_r24,public.jobkix_commercial_job_items_r24 from public,anon,authenticated;
grant select,insert,update,delete on public.jobkix_commercial_jobs_r24,public.jobkix_commercial_job_items_r24 to service_role;

create or replace function public.jobkix_commercial_job_start_r24(
 p_actor uuid,p_key uuid,p_action text,p_payload jsonb,p_filter jsonb,p_items jsonb
) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
declare j public.jobkix_commercial_jobs_r24; h text; total_count integer;
begin
 if p_actor is null or p_key is null or p_action not in ('assess','preview','reconcile','confirm','undo','publish') then raise exception 'INVALID_INPUT';end if;
 if jsonb_typeof(p_payload) is distinct from 'object' or jsonb_typeof(p_filter) is distinct from 'object' then raise exception 'INVALID_INPUT';end if;
 if p_action in ('publish','confirm') and p_payload->>'confirmed' is distinct from 'true' then raise exception 'CONFIRMATION_REQUIRED';end if;
 if p_action='confirm' and (p_payload->>'field' not in ('country','settingId','occupationId') or nullif(btrim(p_payload->>'value'),'') is null) then raise exception 'INVALID_INPUT';end if;
 if p_items is not null and (jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)>10000) then raise exception 'INVALID_SELECTION';end if;
 h:=encode(sha256(convert_to(jsonb_build_array(p_action,p_payload,p_filter,p_items)::text,'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended('commercial-r24:'||p_actor::text||':'||p_key::text,0));
 select * into j from public.jobkix_commercial_jobs_r24 where actor=p_actor and request_key=p_key;
 if found then
  if j.request_hash<>h then raise exception 'IDEMPOTENCY_CONFLICT';end if;
  return jsonb_build_object('ok',true,'id',j.id,'total',j.total,'state',j.state,'replayed',true);
 end if;
 insert into public.jobkix_commercial_jobs_r24(actor,request_key,action,payload,filter,request_hash)
 values(p_actor,p_key,p_action,p_payload,p_filter,h) returning * into j;
 if p_action='reconcile' and nullif(p_filter->>'previewJobId','') is not null then
  if not exists(select 1 from public.jobkix_commercial_jobs_r24 p where p.id::text=p_filter->>'previewJobId' and p.actor=p_actor and p.action='preview' and p.state in ('completed','completed_with_errors')) then raise exception 'PREVIEW_NOT_AVAILABLE';end if;
  insert into public.jobkix_commercial_job_items_r24(job_id,vacancy_id,expected_version,evidence_url)
  select j.id,i.vacancy_id,i.expected_version,i.evidence_url from public.jobkix_commercial_job_items_r24 i
  where i.job_id::text=p_filter->>'previewJobId' and i.state='done';
 elsif p_items is null then
  if p_filter->>'allMatching' is distinct from 'true' then raise exception 'SELECTION_REQUIRED';end if;
  insert into public.jobkix_commercial_job_items_r24(job_id,vacancy_id,expected_version,evidence_url)
  select j.id,v.id,v.version,v.canonical_url from public.jobkix_supply_vacancies v
  where v.state in ('new','ready','needs_review','approved')
  and (coalesce(p_filter->>'q','')='' or position(lower(p_filter->>'q') in lower(v.title))>0)
  and (coalesce(p_filter->>'country','')='' or v.country::text=p_filter->>'country')
  and (coalesce(p_filter->>'sourceId','')='' or v.source_id::text=p_filter->>'sourceId');
 else
  insert into public.jobkix_commercial_job_items_r24(job_id,vacancy_id,expected_version,evidence_url)
  select j.id,v.id,(x->>'version')::integer,coalesce(x->>'evidenceUrl',v.canonical_url)
  from jsonb_array_elements(p_items) x join public.jobkix_supply_vacancies v on v.id::text=x->>'id'
  on conflict do nothing;
 end if;
 get diagnostics total_count=row_count;
 if total_count=0 then raise exception 'EMPTY_SELECTION';end if;
 update public.jobkix_commercial_jobs_r24 set total=total_count where id=j.id;
 return jsonb_build_object('ok',true,'id',j.id,'total',total_count,'state','queued');
end $$;

-- Expired claims can be recovered. A mutation and its terminal receipt share one transaction.
create or replace function public.jobkix_commercial_job_claim_r24(p_limit integer default 8)
returns table(job_id uuid,vacancy_id uuid,expected_version integer,evidence_url text,claim_token uuid,actor uuid,action text,payload jsonb)
language plpgsql security invoker set search_path=pg_catalog,public as $$
begin
 if p_limit not between 1 and 20 then raise exception 'INVALID_LIMIT';end if;
 return query
 with picked as (
  select i.job_id,i.vacancy_id from public.jobkix_commercial_job_items_r24 i
  join public.jobkix_commercial_jobs_r24 j on j.id=i.job_id
  where j.state in ('queued','running') and (i.state='queued' or (i.state='running' and i.lease_until<now()))
  order by j.created_at,i.vacancy_id for update of i skip locked limit p_limit
 ), claimed as (
  update public.jobkix_commercial_job_items_r24 i set state='running',claim_token=gen_random_uuid(),lease_until=now()+interval '2 minutes',attempts=i.attempts+1,updated_at=now()
  from picked p where i.job_id=p.job_id and i.vacancy_id=p.vacancy_id
  returning i.*
 )
 select i.job_id,i.vacancy_id,i.expected_version,i.evidence_url,i.claim_token,j.actor,j.action,j.payload
 from claimed i join public.jobkix_commercial_jobs_r24 j on j.id=i.job_id;
end $$;

create or replace function public.jobkix_commercial_job_finish_r24(
 p_job uuid,p_vacancy uuid,p_token uuid,p_patch jsonb default '{}',p_country text default null,p_suggestions jsonb default '[]',p_error text default null
) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
declare j public.jobkix_commercial_jobs_r24; i public.jobkix_commercial_job_items_r24; v public.jobkix_supply_vacancies; v_result jsonb; final_state text:='done'; receipt_key uuid;
begin
 -- Serialize only the short per-item final transaction for a job.
 select * into strict j from public.jobkix_commercial_jobs_r24 where id=p_job for update;
 select * into strict i from public.jobkix_commercial_job_items_r24 where job_id=p_job and vacancy_id=p_vacancy for update;
 if i.state<>'running' or i.claim_token is distinct from p_token or i.lease_until<now() then raise exception 'LEASE_LOST';end if;
 if j.state='cancelled' then
  update public.jobkix_commercial_job_items_r24 set state='cancelled',claim_token=null,lease_until=null,updated_at=now() where job_id=p_job and vacancy_id=p_vacancy;
  return jsonb_build_object('ok',true,'cancelled',true);
 end if;
 begin
  if p_error is not null then raise exception '%',left(p_error,300);end if;
  select * into strict v from public.jobkix_supply_vacancies where id=p_vacancy for update;
  if v.version<>i.expected_version then raise exception 'VERSION_CONFLICT';end if;
  if v.state not in ('new','ready','needs_review','approved') then raise exception 'INVALID_TRANSITION';end if;
  case j.action
   when 'assess' then v_result:=public.jobkix_supply_r4_assess(v.id);
   when 'preview' then v_result:=jsonb_build_object('ok',true,'patch',p_patch,'country',p_country,'ruleSuggestions',p_suggestions,'version',v.version);
   when 'reconcile' then v_result:=public.jobkix_commercial_reconcile_r24(v.id,v.version,j.actor,p_patch,p_country);
   when 'confirm' then v_result:=public.jobkix_commercial_confirm_r24(v.id,v.version,j.actor,j.payload->>'field',j.payload->>'value',i.evidence_url,coalesce((j.payload->>'remember')::boolean,false));
   when 'undo' then v_result:=public.jobkix_commercial_undo_r24(v.id,v.version,j.actor);
   when 'publish' then
    receipt_key:=md5(p_job::text||':'||p_vacancy::text)::uuid;
    v_result:=public.jobkix_robot_approve_publish(v.id,v.version,j.actor,receipt_key,null,null);
    if v_result->>'ok' is distinct from 'true' then final_state:='failed';end if;
  end case;
  v_result:=coalesce(v_result,'{}')||jsonb_build_object('title',v.title);
 exception when others then
  final_state:='failed';v_result:=jsonb_build_object('ok',false,'code',SQLSTATE,'message',left(SQLERRM,300),'title',v.title);
 end;
 update public.jobkix_commercial_job_items_r24 set state=final_state,result=coalesce(v_result,'{}'),claim_token=null,lease_until=null,updated_at=now() where job_id=p_job and vacancy_id=p_vacancy;
 update public.jobkix_commercial_jobs_r24 set state=case
  when exists(select 1 from public.jobkix_commercial_job_items_r24 x where x.job_id=p_job and x.state in ('queued','running')) then 'running'
  when exists(select 1 from public.jobkix_commercial_job_items_r24 x where x.job_id=p_job and x.state='failed') then 'completed_with_errors'
  else 'completed' end,updated_at=now() where id=p_job;
 return jsonb_build_object('ok',true,'state',final_state,'result',v_result);
end $$;

create or replace function public.jobkix_commercial_job_cancel_r24(p_job uuid,p_actor uuid)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
begin
 if p_actor is null then raise exception 'OPERATOR_ID_REQUIRED';end if;
 update public.jobkix_commercial_jobs_r24 set state='cancelled',updated_at=now() where id=p_job and state in ('queued','running');
 if not found then raise exception 'INVALID_TRANSITION';end if;
 update public.jobkix_commercial_job_items_r24 set state='cancelled',claim_token=null,lease_until=null,updated_at=now() where job_id=p_job and state in ('queued','running');
 return jsonb_build_object('ok',true);
end $$;

create or replace function public.jobkix_commercial_job_retry_r24(p_job uuid,p_actor uuid)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
declare n integer;
begin
 if p_actor is null then raise exception 'OPERATOR_ID_REQUIRED';end if;
 perform 1 from public.jobkix_commercial_jobs_r24 where id=p_job and state='completed_with_errors' for update;
 if not found then raise exception 'INVALID_TRANSITION';end if;
 -- Do not silently refresh expected versions: concurrent editorial changes need new selection.
 update public.jobkix_commercial_job_items_r24 i set state='queued',result='{}',claim_token=null,lease_until=null,updated_at=now()
 from public.jobkix_supply_vacancies v where i.job_id=p_job and i.state='failed' and v.id=i.vacancy_id and v.version=i.expected_version;
 get diagnostics n=row_count;
 if n=0 then raise exception 'NO_RETRYABLE_ITEMS';end if;
 update public.jobkix_commercial_jobs_r24 set state='queued',updated_at=now() where id=p_job;
 return jsonb_build_object('ok',true,'requeued',n);
end $$;
create or replace view public.jobkix_commercial_job_summary_r24 with(security_invoker=true) as
select j.*,c.done,c.failed,c.running,c.queued,c.cancelled
from public.jobkix_commercial_jobs_r24 j
cross join lateral(select count(*) filter(where i.state='done') done,count(*) filter(where i.state='failed') failed,count(*) filter(where i.state='running') running,count(*) filter(where i.state='queued') queued,count(*) filter(where i.state='cancelled') cancelled
 from public.jobkix_commercial_job_items_r24 i where i.job_id=j.id)c;
revoke all on public.jobkix_commercial_job_summary_r24 from public,anon,authenticated;
grant select on public.jobkix_commercial_job_summary_r24 to service_role;
do $$declare f record;begin
 for f in select p.oid::regprocedure signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname in ('jobkix_commercial_job_start_r24','jobkix_commercial_job_claim_r24','jobkix_commercial_job_finish_r24','jobkix_commercial_job_cancel_r24','jobkix_commercial_job_retry_r24')
 loop execute format('revoke all on function %s from public,anon,authenticated',f.signature);
 execute format('grant execute on function %s to service_role',f.signature);end loop;
end $$;
notify pgrst,'reload schema';
commit;
