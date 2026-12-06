-- R17 additive read authority. No deletion or rewriting of R14 history.
begin;
set local lock_timeout = '3s';
create or replace function public.angelcare_xray_snapshot_fair_r17(p_since timestamptz,p_as_of timestamptz,p_country text default '')
returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $$
 with latest as (
  select distinct on(session_key) session_key,created_at,id,coalesce(metadata #>> '{network,countryCode}','??') country
  from public.angelcare_marketplace_live_experience_interactions
  where event_type like 'xray_%' and nullif(session_key,'') is not null
    and created_at>=greatest(p_since,p_as_of-interval '24 hours') and created_at<=p_as_of
  order by session_key,created_at desc,id desc
 ), candidates as (
  select session_key from latest where coalesce(p_country,'')='' or country=p_country
  order by created_at desc,id desc limit 300
 ), per_session as (
  select e.*,row_number() over(partition by e.session_key order by e.created_at desc,e.id desc) priority
  from candidates c cross join lateral (
   select id,event_type,session_key,customer_account_id,pathname,locale,device_class,metadata,ip_hash,user_agent,created_at
   from public.angelcare_marketplace_live_experience_interactions
   where session_key=c.session_key and event_type like 'xray_%'
     and created_at>=greatest(p_since,p_as_of-interval '24 hours') and created_at<=p_as_of
   order by created_at desc,id desc limit 120
  ) e
 ), picked as (select * from per_session order by priority,created_at desc,id desc limit 1000)
 select coalesce(jsonb_agg(to_jsonb(picked)-'priority' order by created_at desc,id desc),'[]'::jsonb) from picked;
$$;
create or replace function public.angelcare_xray_session_detail_r17(p_session text,p_minutes integer)
returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $$
 select coalesce(jsonb_agg(to_jsonb(e) order by created_at desc,id desc),'[]'::jsonb)
 from (select id,event_type,session_key,customer_account_id,pathname,locale,device_class,metadata,ip_hash,user_agent,created_at
 from public.angelcare_marketplace_live_experience_interactions
 where session_key=p_session and event_type like 'xray_%'
 and created_at>=now()-greatest(5,least(1440,coalesce(p_minutes,30)))*interval '1 minute' and created_at<=now()
 order by created_at desc,id desc limit 5000) e;
$$;
-- Same ledger wire contract: anonymous aggregate rows use a deterministic UUID solely
-- as a pagination key, never as a session or visitor identity.
create or replace function public.angelcare_xray_ledger_r17(p_minutes integer,p_mode text,p_before_at timestamptz,p_before_id text,p_country text,p_session text,p_kind text)
returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,public as $$
declare t timestamptz:=now(); start_at timestamptz:=case when p_minutes=0 then '-infinity'::timestamptz else now()-greatest(5,least(129600,coalesce(p_minutes,30)))*interval '1 minute' end; result jsonb;
begin
 if p_mode='sessions' then
  with scoped as (
   select created_at as at,id,session_key,coalesce(metadata #>> '{network,countryCode}','??') country,split_part(pathname,'?',1) route,coalesce(device_class,'unknown') device,event_type kind
   from public.angelcare_marketplace_live_experience_interactions where event_type like 'xray_%' and nullif(session_key,'') is not null
    and created_at>=start_at and created_at<=t and (coalesce(p_session,'')='' or session_key=p_session)
  ), latest as (
   select distinct on(session_key) at,session_key as id,session_key,country,route,device,kind,count(*) over(partition by session_key) n
   from scoped order by session_key,at desc,scoped.id desc
  ), picked as (
   select * from latest where (coalesce(p_country,'')='' or country=p_country) and (coalesce(p_kind,'')='' or kind='xray_'||p_kind)
   and (p_before_at is null or (at,id)<(p_before_at,p_before_id))
   order by at desc,id desc limit 101
  ) select coalesce(jsonb_agg(to_jsonb(picked) order by at desc,id desc),'[]'::jsonb) into result from picked;
 else
  with raw as (
   select created_at as at,id::text id,session_key,coalesce(metadata #>> '{network,countryCode}','??') country,split_part(pathname,'?',1) route,coalesce(device_class,'unknown') device,event_type kind,1::bigint n
   from public.angelcare_marketplace_live_experience_interactions where event_type like 'xray_%' and created_at>=start_at and created_at<=t
    and (coalesce(p_country,'')='' or coalesce(metadata #>> '{network,countryCode}','??')=p_country)
    and (coalesce(p_session,'')='' or session_key=p_session) and (coalesce(p_kind,'')='' or event_type='xray_'||p_kind)
    and (p_before_at is null or (created_at,id)<(p_before_at,p_before_id::uuid))
   order by created_at desc,id desc limit 101
  ), aggregate_rows as (
   select bucket as at,country,channel,sum(n)::bigint n from (
    select bucket,country,channel,n from public.ac_xray_r14_pages
      where bucket>=date_trunc('minute',start_at) and bucket<=least(t,coalesce(p_before_at,t))
      and coalesce(p_session,'')='' and (coalesce(p_country,'')='' or country=p_country)
    union all
    select bucket,country,'browser'::text,page_signals from public.angelcare_xray_page_counts_r13
      where bucket>=date_trunc('minute',start_at) and bucket<=least(t,coalesce(p_before_at,t)) and coalesce(p_session,'')='' and (coalesce(p_country,'')='' or country=p_country)
   ) all_pages where coalesce(p_session,'')='' group by bucket,country,channel
  ), aggregate_ids as (
   select at,md5('xray-aggregate-r17:'||extract(epoch from at)::text||':'||country||':'||channel)::uuid::text id,
     null::text session_key,country,'—'::text route,'—'::text device,
     case when channel='origin' then 'xray_origin_document' else 'xray_aggregate_page' end kind,n
   from aggregate_rows
  ), combined as (
   select * from raw union all select * from aggregate_ids
   where (coalesce(p_kind,'')='' or kind='xray_'||p_kind) and (p_before_at is null or (at,id)<(p_before_at,p_before_id))
  ), picked as (select * from combined order by at desc,id desc limit 101)
  select coalesce(jsonb_agg(to_jsonb(picked) order by at desc,id desc),'[]'::jsonb) into result from picked;
 end if;
 return jsonb_build_object('rows',result,'coverageSince',(select min(created_at) from public.angelcare_marketplace_live_experience_interactions where event_type like 'xray_%'));
end; $$;
-- Short-lived, non-identifying receipts; deterministic bounded cleanup on every new signal.
create or replace function public.angelcare_xray_page_receipt_r16(p_receipt uuid,p_country text)
returns void language plpgsql security invoker set search_path=pg_catalog,public as $$
begin
 insert into public.ac_xray_r16_page_receipts(receipt) values(p_receipt) on conflict do nothing;
 if found then
  perform public.angelcare_xray_page_signal_r14(p_country);
  delete from public.ac_xray_r16_page_receipts where receipt in
   (select receipt from public.ac_xray_r16_page_receipts where received_at<now()-interval '1 hour' order by received_at limit 16 for update skip locked);
 end if;
end; $$;
revoke all on function public.angelcare_xray_snapshot_fair_r17(timestamptz,timestamptz,text),public.angelcare_xray_session_detail_r17(text,integer),public.angelcare_xray_ledger_r17(integer,text,timestamptz,text,text,text,text) from public,anon,authenticated;
grant execute on function public.angelcare_xray_snapshot_fair_r17(timestamptz,timestamptz,text),public.angelcare_xray_session_detail_r17(text,integer),public.angelcare_xray_ledger_r17(integer,text,timestamptz,text,text,text,text) to service_role;
notify pgrst,'reload schema';
commit;
