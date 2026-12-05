-- R14 online indexes. Run in autocommit mode, not inside BEGIN/COMMIT.
create index concurrently if not exists ac_xray_r14_session_time_idx on public.angelcare_marketplace_live_experience_interactions(session_key,created_at desc,id desc) where event_type like 'xray_%';
create index concurrently if not exists ac_xray_r14_country_time_idx on public.angelcare_marketplace_live_experience_interactions((coalesce(metadata #>> '{network,countryCode}','??')),created_at desc,id desc) where event_type like 'xray_%';
