-- Production-safe verification: no inserted data, no telemetry mutation.
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
DO $$
DECLARE j jsonb; filtered jsonb; t timestamptz:=date_trunc('minute',now()); f regprocedure:='public.ac_xray_aocc_snapshot_r1(timestamptz,timestamptz,text,text,jsonb,timestamptz,timestamptz)'::regprocedure;
BEGIN
 IF (SELECT provolatile FROM pg_proc WHERE oid=f)<>'s' THEN RAISE EXCEPTION 'XR_AOCC_SNAPSHOT_NOT_STABLE'; END IF;
 IF has_function_privilege('anon',f,'EXECUTE') OR has_function_privilege('authenticated',f,'EXECUTE') OR NOT has_function_privilege('service_role',f,'EXECUTE') THEN RAISE EXCEPTION 'XR_AOCC_PERMISSION_FAILURE'; END IF;
 j:=public.ac_xray_aocc_snapshot_r1(t-interval '1 hour',t,'hour','UTC','{}',t-interval '2 hours',t-interval '1 hour');
 IF j->>'at' IS NULL OR jsonb_typeof(j->'current')<>'object' OR jsonb_typeof(j->'compare')<>'object' OR jsonb_typeof(j#>'{current,countries}')<>'array' OR jsonb_typeof(j#>'{current,dispatchCountries}')<>'array' OR jsonb_typeof(j#>'{current,timeline}')<>'array' OR jsonb_typeof(j#>'{current,sessionRegister}')<>'array' OR j->>'retentionVerified'<>'false' THEN RAISE EXCEPTION 'XR_AOCC_SNAPSHOT_FAILURE'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(j#>'{current,sessionRegister}') r WHERE r ?| ARRAY['session_key','visitorKey','customer_account_id','ip','metadata','ip_hash']) THEN RAISE EXCEPTION 'XR_AOCC_PRIVACY_FAILURE'; END IF;
 filtered:=public.ac_xray_aocc_snapshot_r1(t-interval '1 hour',t,'hour','UTC','{"device":"mobile"}',null,null);
 IF filtered#>'{current,origin}' IS DISTINCT FROM 'null'::jsonb OR filtered#>'{current,pages}' IS DISTINCT FROM 'null'::jsonb OR filtered#>'{current,live}' IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION 'XR_AOCC_FILTER_FAILURE'; END IF;
END $$;
ROLLBACK;
SELECT 'AC_XRAY_AOCC_R1_PRODUCTION_READ_ONLY_PASS' AS result;
