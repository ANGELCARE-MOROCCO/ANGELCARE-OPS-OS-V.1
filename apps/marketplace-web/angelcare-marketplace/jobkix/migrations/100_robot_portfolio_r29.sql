-- One durable orchestration queue, reusing native mission, recipe, schedule and source authorities.
-- No new inventory, publication authority or execution engine.
begin;
create table if not exists public.jobkix_robot_portfolio_items_r29(
 portfolio_id uuid not null, position integer not null, created_by uuid not null,
 request_hash text not null, strategy text not null, source_id uuid, website text,
 recurrence_minutes integer not null default 0 check(recurrence_minutes in (0,1440,10080)),
 state text not null default 'queued' check(state in ('queued','running','done','failed','cancelled')),
 attempts integer not null default 0, claim_token uuid, lease_until timestamptz, result jsonb,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 primary key(portfolio_id,position),
 check((source_id is not null) <> (website is not null))
);
alter table public.jobkix_robot_portfolio_items_r29 enable row level security;
revoke all on public.jobkix_robot_portfolio_items_r29 from public,anon,authenticated;
grant select,insert,update on public.jobkix_robot_portfolio_items_r29 to service_role;
create index if not exists jobkix_r29_portfolio_claim on public.jobkix_robot_portfolio_items_r29(state,created_at,position) where state in ('queued','running');
create or replace view public.jobkix_robot_portfolios_r29 with(security_invoker=true) as
select portfolio_id as id,created_by,strategy,recurrence_minutes,
 count(*)::integer total,count(*) filter(where state='queued')::integer queued,
 count(*) filter(where state='running')::integer running,count(*) filter(where state='done')::integer done,
 count(*) filter(where state='failed')::integer failed,count(*) filter(where state='cancelled')::integer cancelled,
 min(created_at) created_at,max(updated_at) updated_at
from public.jobkix_robot_portfolio_items_r29 group by portfolio_id,created_by,strategy,recurrence_minutes;
revoke all on public.jobkix_robot_portfolios_r29 from public,anon,authenticated;
grant select on public.jobkix_robot_portfolios_r29 to service_role;

create or replace function public.jobkix_robot_portfolio_start_r29(p_id uuid,p_actor uuid,p_strategy text,p_sources uuid[],p_url text,p_recurrence integer)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
declare h text;n integer;prior public.jobkix_robot_portfolio_items_r29;
begin
 n:=coalesce(cardinality(p_sources),0)+case when p_url is null then 0 else 1 end;
 if p_id is null or p_actor is null or p_strategy is null or length(p_strategy)>100 or n<1 or n>1000
  or p_recurrence is null or p_recurrence not in (0,1440,10080)
  or (p_url is not null and (n<>1 or length(p_url)>1400 or p_url !~ '^https?://'))
  or array_position(p_sources,null) is not null then raise exception 'BATCH_INVALID';end if;
 h:=md5(jsonb_build_object('strategy',p_strategy,'sources',p_sources,'url',p_url,'recurrence',p_recurrence)::text);
 perform pg_advisory_xact_lock(hashtextextended('jobkix-r29-portfolio:'||p_id::text,0));
 select * into prior from public.jobkix_robot_portfolio_items_r29 where portfolio_id=p_id limit 1;
 if found then
  if prior.created_by<>p_actor or prior.request_hash<>h then raise exception 'IDEMPOTENCY_CONFLICT';end if;
  return jsonb_build_object('id',p_id,'total',n,'replayed',true);
 end if;
 if p_url is not null then
  insert into public.jobkix_robot_portfolio_items_r29(portfolio_id,position,created_by,request_hash,strategy,website,recurrence_minutes)
  values(p_id,1,p_actor,h,p_strategy,p_url,p_recurrence);
 else
  insert into public.jobkix_robot_portfolio_items_r29(portfolio_id,position,created_by,request_hash,strategy,source_id,recurrence_minutes)
  select p_id,min(i)::integer,p_actor,h,p_strategy,s,p_recurrence from unnest(p_sources) with ordinality t(s,i) group by s;
 end if;
 return jsonb_build_object('id',p_id,'total',(select count(*) from public.jobkix_robot_portfolio_items_r29 where portfolio_id=p_id));
end $$;

create or replace function public.jobkix_robot_portfolio_claim_r29(p_limit integer default 4)
returns setof public.jobkix_robot_portfolio_items_r29 language plpgsql security invoker set search_path=pg_catalog,public as $$
begin
 update public.jobkix_robot_portfolio_items_r29 set state='failed',result='{"code":"PORTFOLIO_RETRY_EXHAUSTED"}'::jsonb,claim_token=null,lease_until=null,updated_at=now()
 where state='running' and lease_until<now() and attempts>=5;
 return query with candidates as (
 select portfolio_id,position from public.jobkix_robot_portfolio_items_r29
 where state='queued' or state='running' and lease_until<now() and attempts<5
 order by created_at,position for update skip locked limit greatest(1,least(8,p_limit))
 )
 update public.jobkix_robot_portfolio_items_r29 t set state='running',attempts=t.attempts+1,
 claim_token=gen_random_uuid(),lease_until=now()+interval '5 minutes',updated_at=now()
 from candidates c where t.portfolio_id=c.portfolio_id and t.position=c.position returning t.*;
end $$;

create or replace function public.jobkix_robot_portfolio_finish_r29(p_id uuid,p_position integer,p_token uuid,p_ok boolean,p_result jsonb)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
begin
 update public.jobkix_robot_portfolio_items_r29 set state=case when p_ok then 'done' else 'failed' end,result=p_result,claim_token=null,lease_until=null,updated_at=now()
 where portfolio_id=p_id and position=p_position and claim_token=p_token and state='running' and lease_until>now();
 if not found then raise exception 'LEASE_LOST';end if;
 return jsonb_build_object('id',p_id,'position',p_position,'ok',true);
end $$;
create or replace function public.jobkix_robot_portfolio_control_r29(p_id uuid,p_actor uuid,p_operation text)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
declare n integer;
begin
 if p_actor is null or not exists(select 1 from public.jobkix_robot_portfolio_items_r29 where portfolio_id=p_id) then raise exception 'NOT_FOUND';end if;
 if p_operation='cancel' then
  update public.jobkix_robot_portfolio_items_r29 set state='cancelled',updated_at=now() where portfolio_id=p_id and state='queued';
 elsif p_operation='retry' then
  update public.jobkix_robot_portfolio_items_r29 set state='queued',attempts=0,result=null,updated_at=now() where portfolio_id=p_id and state='failed';
 else raise exception 'INVALID_INPUT';end if;
 get diagnostics n=row_count;
 return jsonb_build_object('id',p_id,'affected',n);
end $$;
do $$declare f record;begin
 for f in select p.oid::regprocedure signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('jobkix_robot_portfolio_start_r29','jobkix_robot_portfolio_claim_r29','jobkix_robot_portfolio_finish_r29','jobkix_robot_portfolio_control_r29') loop
 execute format('revoke all on function %s from public,anon,authenticated',f.signature);
 execute format('grant execute on function %s to service_role',f.signature);
 end loop;
end $$;
notify pgrst,'reload schema';
commit;
