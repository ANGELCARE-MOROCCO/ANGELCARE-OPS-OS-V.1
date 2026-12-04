-- Native page-request totals, separate from consented subjects and historical estimates.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
create table if not exists public.ac_kidflix_page_requests_r2(
 record_id uuid primary key references public.ac_dce_records(id) on delete cascade,
 total bigint not null default 0 check(total>=0),
 first_at timestamptz not null default now(),
 last_at timestamptz not null default now()
);
alter table public.ac_kidflix_page_requests_r2 enable row level security;
revoke all on public.ac_kidflix_page_requests_r2 from public,anon,authenticated;
-- Preserve every existing action in the current check constraint.
do $$
declare predicate text;
begin
 select pg_get_expr(conbin,conrelid) into predicate from pg_constraint
 where conrelid='public.ac_dce_activity_v2'::regclass and conname='ac_dce_activity_v2_action_check' and contype='c';
 if predicate is null then raise exception 'KIDFLIX_ACTIVITY_CONSTRAINT_REQUIRED';end if;
 if position('card_open' in predicate)=0 then
  alter table public.ac_dce_activity_v2 drop constraint ac_dce_activity_v2_action_check;
  execute format('alter table public.ac_dce_activity_v2 add constraint ac_dce_activity_v2_action_check check ((%s) or action=''card_open'')',predicate);
 end if;
end $$;
create or replace function public.ac_kidflix_record_page_request_r2(p_release_id uuid) returns boolean
language plpgsql security definer set search_path=public,pg_temp as $$
declare v_record uuid;
begin
 select r.id into v_record from public.ac_dce_releases z join public.ac_dce_editions e on e.record_id=z.record_id and e.active_release_id=z.id join public.ac_dce_records r on r.id=z.record_id
 where z.id=p_release_id and z.state='published' and r.kind in ('experience','bundle') and r.lifecycle<>'archived' limit 1;
 if v_record is null then return false;end if;
 insert into public.ac_kidflix_page_requests_r2 as t(record_id,total) values(v_record,1)
 on conflict(record_id) do update set total=t.total+1,last_at=now();
 return true;
end $$;
create or replace function public.ac_kidflix_public_traffic_r2(p_release_id uuid) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare v_record uuid; v_requests bigint; v_first timestamptz; v_last timestamptz; v_clicks bigint; v_subjects bigint;
begin
 select r.id into v_record from public.ac_dce_releases z join public.ac_dce_editions e on e.record_id=z.record_id and e.active_release_id=z.id join public.ac_dce_records r on r.id=z.record_id
 where z.id=p_release_id and z.state='published' and r.kind in ('experience','bundle') and r.lifecycle<>'archived' limit 1;
 if v_record is null then return null;end if;
 select total,first_at,last_at into v_requests,v_first,v_last from public.ac_kidflix_page_requests_r2 where record_id=v_record;
 select count(*),count(distinct subject_key) into v_clicks,v_subjects from public.ac_dce_activity_v2 where record_id=v_record and environment='production' and action='card_open';
 return jsonb_build_object('basis','origin_page_requests','pageRequests',coalesce(v_requests,0),'firstAt',v_first,'lastAt',v_last,'cardClicks',case when v_subjects>=5 then v_clicks else null end,'clickBasis','consented_card_open_events','clickThreshold',5);
end $$;
revoke all on function public.ac_kidflix_record_page_request_r2(uuid),public.ac_kidflix_public_traffic_r2(uuid) from public,anon,authenticated;
grant execute on function public.ac_kidflix_record_page_request_r2(uuid),public.ac_kidflix_public_traffic_r2(uuid) to service_role;
commit;
notify pgrst,'reload schema';
