-- Standalone psql/SQL execution, outside transaction, before R16 migration if not already indexed.
-- Check pg_index.indisvalid before and after. Do not remove a valid existing index.
create index concurrently if not exists ac_xray_r16_session_events_idx
on public.angelcare_marketplace_live_experience_interactions(session_key,created_at desc,id desc)
where event_type like 'xray_%';
select c.relname,i.indisvalid,i.indisready from pg_index i join pg_class c on c.oid=i.indexrelid where c.relname='ac_xray_r16_session_events_idx';
