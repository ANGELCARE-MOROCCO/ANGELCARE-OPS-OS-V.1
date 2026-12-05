-- R14 native incremental telemetry projection; no historical rewrite.
begin;
set local lock_timeout='5s';
create table if not exists public.ac_xray_r14_epoch (singleton boolean primary key default true check(singleton), installed_at timestamptz not null default now());
insert into public.ac_xray_r14_epoch(singleton) values(true) on conflict do nothing;
create table if not exists public.ac_xray_r14_pages (bucket timestamptz not null,country text not null,shard smallint not null,channel text not null default 'browser' check(channel in ('browser','origin')),n bigint not null default 0,primary key(bucket,country,shard,channel));
create table if not exists public.ac_xray_r14_events (bucket timestamptz not null,country text not null,shard smallint not null,n bigint not null,last_event timestamptz not null,primary key(bucket,country,shard));
create table if not exists public.ac_xray_r14_sessions (session_key text primary key,first_seen timestamptz not null,last_seen timestamptz not null,last_id uuid not null,kind text not null,country text not null,route text not null,device text not null,n bigint not null);
create index if not exists ac_xray_r14_sessions_time_idx on public.ac_xray_r14_sessions(last_seen desc,session_key desc);
create index if not exists ac_xray_r14_sessions_country_idx on public.ac_xray_r14_sessions(country,last_seen desc,session_key desc);
alter table public.ac_xray_r14_epoch enable row level security;
alter table public.ac_xray_r14_pages enable row level security;
alter table public.ac_xray_r14_events enable row level security;
alter table public.ac_xray_r14_sessions enable row level security;
revoke all on public.ac_xray_r14_epoch,public.ac_xray_r14_pages,public.ac_xray_r14_events,public.ac_xray_r14_sessions from public,anon,authenticated;
grant select on public.ac_xray_r14_epoch to service_role;
grant select,insert,update on public.ac_xray_r14_pages,public.ac_xray_r14_events,public.ac_xray_r14_sessions to service_role;
create or replace function public.angelcare_xray_page_signal_r14(p_country text)
returns void language sql security invoker set search_path=pg_catalog,public as $$
 insert into public.ac_xray_r14_pages as p(bucket,country,shard,n)
 values(date_trunc('minute',now()),case when upper(coalesce(p_country,'')) ~ '^[A-Z]{2}$' then upper(p_country) else '??' end,floor(random()*64)::smallint,1)
 on conflict(bucket,country,shard,channel) do update set n=p.n+1;
$$;
create or replace function public.angelcare_xray_origin_signal_r14(p_country text)
returns void language sql security invoker set search_path=pg_catalog,public as $$
 insert into public.ac_xray_r14_pages as p(bucket,country,shard,channel,n)
 values(date_trunc('minute',now()),case when upper(coalesce(p_country,'')) ~ '^[A-Z]{2}$' then upper(p_country) else '??' end,floor(random()*64)::smallint,'origin',1)
 on conflict(bucket,country,shard,channel) do update set n=p.n+1;
$$;
create or replace function public.angelcare_xray_rollup_r14()
returns trigger language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 insert into public.ac_xray_r14_events as e(bucket,country,shard,n,last_event)
 select date_trunc('minute',created_at),coalesce(metadata #>> '{network,countryCode}','??'),(hashtextextended(coalesce(session_key,id::text),0)&63)::smallint,count(*),max(created_at)
 from xray_inserted where event_type like 'xray_%' group by 1,2,3 order by 1,2,3
 on conflict(bucket,country,shard) do update set n=e.n+excluded.n,last_event=greatest(e.last_event,excluded.last_event);
 insert into public.ac_xray_r14_sessions as s(session_key,first_seen,last_seen,last_id,kind,country,route,device,n)
 select distinct on(session_key) session_key,min(created_at) over(partition by session_key),created_at,id,event_type,coalesce(metadata #>> '{network,countryCode}','??'),split_part(pathname,'?',1),coalesce(device_class,'unknown'),count(*) over(partition by session_key)
 from xray_inserted where event_type like 'xray_%' and nullif(session_key,'') is not null
 order by session_key,created_at desc,id desc
 on conflict(session_key) do update set first_seen=least(s.first_seen,excluded.first_seen),n=s.n+excluded.n,
 kind=case when (excluded.last_seen,excluded.last_id)>(s.last_seen,s.last_id) then excluded.kind else s.kind end,
 country=case when (excluded.last_seen,excluded.last_id)>(s.last_seen,s.last_id) then excluded.country else s.country end,
 route=case when (excluded.last_seen,excluded.last_id)>(s.last_seen,s.last_id) then excluded.route else s.route end,
 device=case when (excluded.last_seen,excluded.last_id)>(s.last_seen,s.last_id) then excluded.device else s.device end,
 last_id=case when (excluded.last_seen,excluded.last_id)>(s.last_seen,s.last_id) then excluded.last_id else s.last_id end,
 last_seen=greatest(s.last_seen,excluded.last_seen);
 return null;
end $$;
drop trigger if exists ac_xray_rollup_r14 on public.angelcare_marketplace_live_experience_interactions;
create trigger ac_xray_rollup_r14 after insert on public.angelcare_marketplace_live_experience_interactions referencing new table as xray_inserted for each statement execute function public.angelcare_xray_rollup_r14();
create or replace function public.angelcare_xray_health_r14(p_minutes integer)
returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,public as $$
declare t timestamptz:=now(); m integer:=greatest(5,least(1440,coalesce(p_minutes,30))); start_at timestamptz; epoch timestamptz; h jsonb; pages jsonb;
begin
 start_at:=date_trunc('minute',t-m*interval '1 minute');
 select installed_at into epoch from public.ac_xray_r14_epoch where singleton;
 if epoch>t-interval '24 hours' then
   h:=public.angelcare_xray_health_r13(m)||jsonb_build_object('summaryMode','legacy','coverageSince',epoch);
 else
   select jsonb_build_object('events24h',coalesce(sum(n),0),'events5m',coalesce(sum(n) filter(where bucket>=date_trunc('minute',t-interval '5 minutes')),0),
    'eventsWindow',coalesce(sum(n) filter(where bucket>=start_at),0),'lastEventAt',max(last_event),'summaryMode','minute_rollup','coverageSince',epoch)
   into h from public.ac_xray_r14_events where bucket>=date_trunc('minute',t-interval '24 hours');
   h:=h||jsonb_build_object('sessionsWindow',(select count(*) from public.ac_xray_r14_sessions where last_seen>=start_at),
    'activeSessions',(select count(*) from public.ac_xray_r14_sessions where last_seen>=t-interval '90 seconds' and kind<>'xray_exit'),
    'countries',coalesce((select jsonb_agg(jsonb_build_object('code',country,'events',events,'sessions',sessions) order by events desc) from
     (select e.country,sum(e.n) events,(select count(*) from public.ac_xray_r14_sessions s where s.country=e.country and s.last_seen>=start_at) sessions
      from public.ac_xray_r14_events e where e.bucket>=start_at group by e.country) x),'[]'::jsonb));
 end if;
 with signals as (
   select bucket,country,page_signals as n from public.angelcare_xray_page_counts_r13 where bucket>=start_at
   union all select bucket,country,n from public.ac_xray_r14_pages where bucket>=start_at and channel='browser'
 ), countries as (select country,sum(n) n from signals group by country),
 hours as (select date_trunc('hour',bucket) bucket,sum(n) n from signals group by 1)
 select jsonb_build_object('pageSignals',(select coalesce(sum(n),0) from signals),'lastPageSignalAt',(select max(bucket) from signals),
 'pageCountries',coalesce((select jsonb_agg(jsonb_build_object('code',country,'signals',n) order by n desc) from countries),'[]'::jsonb),
 'timeline',coalesce((select jsonb_agg(jsonb_build_object('bucket',bucket,'signals',n) order by bucket) from hours),'[]'::jsonb)) into pages;
 return h||pages||jsonb_build_object('originRequests',(select coalesce(sum(n),0) from public.ac_xray_r14_pages where bucket>=start_at and channel='origin'),'originCountries',coalesce((select jsonb_agg(jsonb_build_object('code',country,'signals',n) order by n desc) from (select country,sum(n) n from public.ac_xray_r14_pages where bucket>=start_at and channel='origin' group by country) q),'[]'::jsonb));
end $$;
create or replace function public.angelcare_xray_ledger_r14(p_minutes integer,p_mode text,p_before_at timestamptz,p_before_id text,p_country text,p_session text,p_kind text)
returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,public as $$
declare start_at timestamptz:=case when p_minutes=0 then '-infinity'::timestamptz else now()-greatest(5,least(129600,p_minutes))*interval '1 minute' end; result jsonb;
begin
 if p_mode='sessions' then
  with picked as (select last_seen as at,session_key as id,session_key,country,route,device,kind,n from public.ac_xray_r14_sessions
   where last_seen>=start_at and (coalesce(p_country,'')='' or country=p_country) and (coalesce(p_session,'')='' or session_key=p_session)
   and (coalesce(p_kind,'')='' or kind='xray_'||p_kind)
   and (p_before_at is null or (last_seen,session_key)<(p_before_at,p_before_id))
   order by last_seen desc,session_key desc limit 101)
  select coalesce(jsonb_agg(to_jsonb(picked) order by at desc,id desc),'[]'::jsonb) into result from picked;
 else
  with picked as (select created_at as at,id::text as id,session_key,coalesce(metadata #>> '{network,countryCode}','??') as country,split_part(pathname,'?',1) as route,coalesce(device_class,'unknown') device,event_type kind,1 as n
   from public.angelcare_marketplace_live_experience_interactions where event_type like 'xray_%' and created_at>=start_at
   and (coalesce(p_country,'')='' or coalesce(metadata #>> '{network,countryCode}','??')=p_country)
   and (coalesce(p_session,'')='' or session_key=p_session) and (coalesce(p_kind,'')='' or event_type='xray_'||p_kind)
   and (p_before_at is null or (created_at,id)<(p_before_at,p_before_id::uuid))
   order by created_at desc,id desc limit 101)
  select coalesce(jsonb_agg(to_jsonb(picked) order by at desc,id desc),'[]'::jsonb) into result from picked;
 end if;
 return jsonb_build_object('rows',result,'coverageSince',(select installed_at from public.ac_xray_r14_epoch where singleton));
end $$;
revoke all on function public.angelcare_xray_page_signal_r14(text),public.angelcare_xray_origin_signal_r14(text),public.angelcare_xray_rollup_r14(),public.angelcare_xray_health_r14(integer),public.angelcare_xray_ledger_r14(integer,text,timestamptz,text,text,text,text) from public,anon,authenticated;
grant execute on function public.angelcare_xray_page_signal_r14(text),public.angelcare_xray_origin_signal_r14(text),public.angelcare_xray_rollup_r14(),public.angelcare_xray_health_r14(integer),public.angelcare_xray_ledger_r14(integer,text,timestamptz,text,text,text,text) to service_role;
notify pgrst,'reload schema';
commit;
