BEGIN ISOLATION LEVEL REPEATABLE READ;
DO $$
DECLARE s jsonb; rev bigint; manifests bigint; audits bigint; receipts bigint;
BEGIN
 SELECT revision INTO rev FROM public.ac_bd_revision_r1 WHERE singleton;
 SELECT count(*) INTO manifests FROM public.ac_bd_manifests_r1;
 SELECT count(*) INTO audits FROM public.ac_bd_audit_r1;
 SELECT count(*) INTO receipts FROM public.ac_bd_rule_receipts_r1;
 s:=public.ac_bd_fot_snapshot_r1('{}',now()-interval '1 day',now()+interval '1 day');
 IF s->>'revision' IS DISTINCT FROM rev::text OR jsonb_typeof(s->'rows')<>'array' OR jsonb_typeof(s->'projection')<>'array' THEN RAISE EXCEPTION 'BD_FOT_SNAPSHOT_FAILED'; END IF;
 IF has_function_privilege('anon','public.ac_bd_fot_snapshot_r1(jsonb,timestamptz,timestamptz)','EXECUTE') OR has_function_privilege('authenticated','public.ac_bd_fot_snapshot_r1(jsonb,timestamptz,timestamptz)','EXECUTE') OR NOT has_function_privilege('service_role','public.ac_bd_fot_snapshot_r1(jsonb,timestamptz,timestamptz)','EXECUTE') THEN RAISE EXCEPTION 'BD_FOT_PRIVILEGE_FAILED'; END IF;
 IF (SELECT provolatile FROM pg_proc WHERE oid='public.ac_bd_fot_snapshot_r1(jsonb,timestamptz,timestamptz)'::regprocedure)<>'s' THEN RAISE EXCEPTION 'BD_FOT_SNAPSHOT_NOT_STABLE'; END IF;
 IF rev<>(SELECT revision FROM public.ac_bd_revision_r1 WHERE singleton) OR manifests<>(SELECT count(*) FROM public.ac_bd_manifests_r1) OR audits<>(SELECT count(*) FROM public.ac_bd_audit_r1) OR receipts<>(SELECT count(*) FROM public.ac_bd_rule_receipts_r1) THEN RAISE EXCEPTION 'BD_FOT_WRITE_DETECTED'; END IF;
END $$;
ROLLBACK;
SELECT 'AC_BD_FOT_R1_READ_ONLY_SNAPSHOT_PASS' AS result;
