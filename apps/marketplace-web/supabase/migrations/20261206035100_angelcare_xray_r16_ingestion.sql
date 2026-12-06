-- X-Ray R16: idempotent anonymous page receipts and fair observed-session sampling.
-- Apply before deploying the paired application. Existing R14 tables and history are preserved.
begin;
create table if not exists public.ac_xray_r16_page_receipts (
  receipt uuid primary key,
  received_at timestamptz not null default now()
);
alter table public.ac_xray_r16_page_receipts enable row level security;
revoke all on public.ac_xray_r16_page_receipts from public,anon,authenticated;
grant select,insert,delete on public.ac_xray_r16_page_receipts to service_role;
create index if not exists ac_xray_r16_page_receipts_time_idx on public.ac_xray_r16_page_receipts(received_at);
create or replace function public.angelcare_xray_page_receipt_r16(p_receipt uuid,p_country text)
returns void language plpgsql security invoker set search_path=pg_catalog,public as $$
begin
  insert into public.ac_xray_r16_page_receipts(receipt) values(p_receipt) on conflict do nothing;
  if found then
    perform public.angelcare_xray_page_signal_r14(p_country);
    if random()<0.01 then
      delete from public.ac_xray_r16_page_receipts where receipt in
        (select receipt from public.ac_xray_r16_page_receipts where received_at < now()-interval '1 hour' order by received_at limit 1000);
    end if;
  end if;
end;
$$;
create index if not exists ac_xray_r16_session_events_idx
  on public.angelcare_marketplace_live_experience_interactions(session_key,created_at desc,id desc)
  where event_type like 'xray_%';
create or replace function public.angelcare_xray_snapshot_fair_r16(p_since timestamptz,p_as_of timestamptz)
returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $$
  with candidates as (
    select session_key,last_seen from public.ac_xray_r14_sessions
    where last_seen>=greatest(p_since,p_as_of-interval '24 hours') and first_seen<=p_as_of
    order by last_seen desc,session_key desc limit 300
  ), per_session as (
    select e.*,row_number() over(partition by e.session_key order by e.created_at desc,e.id desc) as priority
    from candidates c cross join lateral (
      select id,event_type,session_key,customer_account_id,pathname,locale,device_class,metadata,ip_hash,user_agent,created_at
      from public.angelcare_marketplace_live_experience_interactions
      where session_key=c.session_key and event_type like 'xray_%'
        and created_at>=greatest(p_since,p_as_of-interval '24 hours') and created_at<=p_as_of
      order by created_at desc,id desc limit 40
    ) e
  ), picked as (
    select * from per_session order by priority,created_at desc,id desc limit 1000
  )
  select coalesce(jsonb_agg(to_jsonb(picked)-'priority' order by created_at desc,id desc),'[]'::jsonb) from picked;
$$;
revoke all on function public.angelcare_xray_page_receipt_r16(uuid,text),public.angelcare_xray_snapshot_fair_r16(timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.angelcare_xray_page_receipt_r16(uuid,text),public.angelcare_xray_snapshot_fair_r16(timestamptz,timestamptz) to service_role;
notify pgrst,'reload schema';
commit;
