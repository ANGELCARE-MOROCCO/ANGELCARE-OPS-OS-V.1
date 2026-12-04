-- AngelCare Marketplace X-Ray R13. Transactional, additive, no history rewrite.
-- Install on the Marketplace database as database owner before deploying R13.
begin;
set local lock_timeout = '5s';
create table if not exists public.angelcare_xray_page_counts_r13 (
  bucket timestamptz not null,
  country text not null check (country ~ '^[A-Z]{2}$' or country = '??'),
  page_signals bigint not null default 0 check (page_signals >= 0),
  primary key (bucket, country)
);
alter table public.angelcare_xray_page_counts_r13 enable row level security;
revoke all on table public.angelcare_xray_page_counts_r13 from public, anon, authenticated;
grant select, insert, update on table public.angelcare_xray_page_counts_r13 to service_role;
create or replace function public.angelcare_xray_page_signal_r13(p_country text)
returns void language sql security invoker set search_path = public, pg_temp as $$
  insert into public.angelcare_xray_page_counts_r13(bucket, country, page_signals)
  values (date_trunc('minute', now()), case when upper(coalesce(p_country,'')) ~ '^[A-Z]{2}$' then upper(p_country) else '??' end, 1)
  on conflict (bucket,country) do update set page_signals = angelcare_xray_page_counts_r13.page_signals + 1;
$$;
revoke all on function public.angelcare_xray_page_signal_r13(text) from public, anon, authenticated;
grant execute on function public.angelcare_xray_page_signal_r13(text) to service_role;
create index if not exists ac_xray_r13_event_time_id_idx
  on public.angelcare_marketplace_live_experience_interactions (created_at desc, id desc)
  where event_type like 'xray_%';
create or replace function public.angelcare_xray_health_r13(p_minutes integer)
returns jsonb language sql stable security invoker set search_path = public, pg_temp as $$
  with params as (select now() as t, greatest(5,least(1440,coalesce(p_minutes,30))) as mins),
  recent as materialized (
    select e.created_at, e.id, e.event_type, e.session_key,
      case when upper(coalesce(e.metadata #>> '{network,countryCode}','')) ~ '^[A-Z]{2}$' then upper(e.metadata #>> '{network,countryCode}') else '??' end as country
    from public.angelcare_marketplace_live_experience_interactions e,params p
    where e.event_type like 'xray_%' and e.created_at >= p.t - interval '24 hours' and e.created_at <= p.t
  ), scoped as materialized (select r.* from recent r,params p where r.created_at >= p.t - p.mins * interval '1 minute'),
  live_latest as (select distinct on (session_key) session_key,event_type,country from recent,params where session_key is not null and session_key <> '' and created_at >= t - interval '90 seconds' order by session_key,created_at desc,id desc),
  countries as (select country,count(*) as events,count(distinct nullif(session_key,'')) as sessions from scoped group by country),
  page_scope as (select a.country,a.bucket,a.page_signals from public.angelcare_xray_page_counts_r13 a,params p where a.bucket >= date_trunc('minute',p.t - p.mins * interval '1 minute') and a.bucket <= p.t),
  page_countries as (select country,sum(page_signals) as signals from page_scope group by country),
  timeline as (select date_trunc('hour',bucket) as bucket,sum(page_signals) as signals from page_scope group by 1)
  select jsonb_build_object(
    'events24h',(select count(*) from recent),
    'events5m',(select count(*) from recent,params where created_at >= t - interval '5 minutes'),
    'eventsWindow',(select count(*) from scoped),
    'sessionsWindow',(select count(distinct nullif(session_key,'')) from scoped),
    'activeSessions',(select count(*) from live_latest where event_type <> 'xray_exit'),
    'lastEventAt',(select max(created_at) from recent),
    'lastPageSignalAt',(select max(bucket) from page_scope),
    'pageSignals',(select coalesce(sum(page_signals),0) from page_scope),
    'countries',(select coalesce(jsonb_agg(jsonb_build_object('code',country,'events',events,'sessions',sessions) order by events desc),'[]'::jsonb) from countries),
    'pageCountries',(select coalesce(jsonb_agg(jsonb_build_object('code',country,'signals',signals) order by signals desc),'[]'::jsonb) from page_countries),
    'timeline',(select coalesce(jsonb_agg(jsonb_build_object('bucket',bucket,'signals',signals) order by bucket),'[]'::jsonb) from timeline)
  );
$$;
revoke all on function public.angelcare_xray_health_r13(integer) from public, anon, authenticated;
grant execute on function public.angelcare_xray_health_r13(integer) to service_role;
notify pgrst, 'reload schema';
commit;
