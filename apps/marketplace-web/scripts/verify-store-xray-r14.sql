-- Read-only R14 verification; does not simulate traffic or certify load capacity.
begin read only;
select current_database() as database_name, current_user as database_role;
do $$
begin
 if to_regclass('public.angelcare_xray_page_counts_r13') is null or to_regprocedure('public.angelcare_xray_health_r13(integer)') is null or to_regprocedure('public.angelcare_xray_page_signal_r13(text)') is null then raise exception 'R13 prerequisite authority missing'; end if;
 if (select count(*) from pg_index i join pg_class c on c.oid=i.indexrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and i.indisvalid and i.indisready and c.relname in ('ac_xray_r13_event_time_id_idx','ac_xray_r14_session_time_idx','ac_xray_r14_country_time_idx','ac_xray_r14_sessions_time_idx','ac_xray_r14_sessions_country_idx')) <> 5 then raise exception 'X-Ray indexes missing or invalid'; end if;
 if not exists(select 1 from pg_trigger where tgrelid='public.angelcare_marketplace_live_experience_interactions'::regclass and tgname='ac_xray_rollup_r14' and tgenabled in ('O','A')) then raise exception 'R14 rollup trigger missing or disabled'; end if;
end; $$;
select to_regprocedure('public.angelcare_xray_health_r13(integer)') as r13_health_authority;
select jsonb_pretty(public.angelcare_xray_health_r13(30)) as r13_health;
select c.relname,i.indisvalid,i.indisready from pg_index i join pg_class c on c.oid=i.indexrelid where c.relname in ('ac_xray_r13_event_time_id_idx','ac_xray_r14_session_time_idx','ac_xray_r14_country_time_idx','ac_xray_r14_sessions_time_idx','ac_xray_r14_sessions_country_idx');
select tgname,tgenabled from pg_trigger where tgrelid='public.angelcare_marketplace_live_experience_interactions'::regclass and tgname='ac_xray_rollup_r14';
select installed_at from public.ac_xray_r14_epoch;
select has_function_privilege('service_role','public.angelcare_xray_origin_signal_r14(text)','execute') as origin_allowed,
has_function_privilege('service_role','public.angelcare_xray_page_signal_r14(text)','execute') as ingest_allowed,
has_function_privilege('service_role','public.angelcare_xray_health_r14(integer)','execute') as health_allowed,
has_function_privilege('service_role','public.angelcare_xray_ledger_r14(integer,text,timestamptz,text,text,text,text)','execute') as ledger_allowed,
not has_function_privilege('anon','public.angelcare_xray_ledger_r14(integer,text,timestamptz,text,text,text,text)','execute') as anon_denied,
not has_function_privilege('authenticated','public.angelcare_xray_ledger_r14(integer,text,timestamptz,text,text,text,text)','execute') as authenticated_denied;
select jsonb_pretty(public.angelcare_xray_health_r14(30)) as health;
select jsonb_array_length(public.angelcare_xray_ledger_r14(30,'events',null,null,'','','')->'rows') as page_rows;
select 'PASS: X-Ray R13/R14 read-only authority checks completed' as result;
rollback;
