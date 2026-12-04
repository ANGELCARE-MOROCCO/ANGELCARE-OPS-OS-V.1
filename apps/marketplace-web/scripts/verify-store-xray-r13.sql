-- Read-only verification. Zero means zero observations, not confirmed zero visitors.
begin read only;
select current_database() as database_name,
  to_regclass('public.angelcare_marketplace_live_experience_interactions') as existing_ledger,
  to_regclass('public.angelcare_xray_page_counts_r13') as aggregate_ledger,
  to_regprocedure('public.angelcare_xray_page_signal_r13(text)') as aggregate_ingest,
  to_regprocedure('public.angelcare_xray_health_r13(integer)') as health_rpc;
select has_function_privilege('service_role','public.angelcare_xray_page_signal_r13(text)','execute') as service_ingest,
  has_function_privilege('service_role','public.angelcare_xray_health_r13(integer)','execute') as service_read,
  not has_function_privilege('anon','public.angelcare_xray_page_signal_r13(text)','execute') as anon_denied,
  not has_function_privilege('authenticated','public.angelcare_xray_health_r13(integer)','execute') as authenticated_denied;
select jsonb_pretty(public.angelcare_xray_health_r13(1440)) as xray_last_24h;
rollback;
