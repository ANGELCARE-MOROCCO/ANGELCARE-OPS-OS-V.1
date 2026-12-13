-- Read-only verification after migration and scheduler.
SELECT to_regclass('public.angelcare_xray_events_r18')AS events,to_regclass('public.angelcare_xray_buckets_r18')AS aggregates;
SELECT world,hostname,kind,count(*)AS retained_events,max(received_at)AS last_received FROM public.angelcare_xray_events_r18 GROUP BY world,hostname,kind ORDER BY world,hostname,kind;
SELECT public.angelcare_xray_snapshot_r18(1440)AS exact_last_24_hours;
SELECT count(*)AS child_identity_violations FROM public.angelcare_xray_events_r18 WHERE world='kidflix'AND(session_key IS NOT NULL OR visitor_key IS NOT NULL);
SELECT * FROM public.angelcare_xray_diagnostics_r18 ORDER BY bucket DESC LIMIT 20;
SELECT * FROM public.angelcare_xray_maintenance_r18;
SELECT has_function_privilege('anon','public.angelcare_xray_snapshot_r18(integer,text,text,text,text,timestamptz,uuid)','EXECUTE')AS anon_must_be_false,has_table_privilege('authenticated','public.angelcare_xray_events_r18','SELECT')AS authenticated_must_be_false;
