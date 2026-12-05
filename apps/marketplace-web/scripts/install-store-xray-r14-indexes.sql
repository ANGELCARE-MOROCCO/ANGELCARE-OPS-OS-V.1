-- R14 SQL Editor compatible indexes; may block ledger writes during index creation.
begin;
set local lock_timeout = '5s';
create index if not exists ac_xray_r14_session_time_idx on public.angelcare_marketplace_live_experience_interactions(session_key,created_at desc,id desc) where event_type like 'xray_%';
create index if not exists ac_xray_r14_country_time_idx on public.angelcare_marketplace_live_experience_interactions((coalesce(metadata #>> '{network,countryCode}','??')),created_at desc,id desc) where event_type like 'xray_%';
create index if not exists ac_xray_r13_event_time_id_idx on public.angelcare_marketplace_live_experience_interactions (created_at desc,id desc) where event_type like 'xray_%';
commit;
