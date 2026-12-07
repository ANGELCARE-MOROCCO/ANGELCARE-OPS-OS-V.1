-- Rollback-only native catalogue, registry and rule verification.
BEGIN;
SET LOCAL lock_timeout='30s';
SELECT pg_advisory_xact_lock(hashtext('ac_bd_network_r1'));
DO $fn$
DECLARE e record; v_selector jsonb; r jsonb; m uuid; p jsonb; k jsonb; req uuid:=gen_random_uuid(); before_ref text; after_ref text; start_rev bigint; result jsonb;
BEGIN
 IF has_table_privilege('anon','public.ac_bd_public_r1','SELECT') OR has_table_privilege('authenticated','public.ac_bd_inventory_r1','SELECT') OR has_function_privilege('anon','public.ac_bd_registry_bulk_r1(text,jsonb,text)','EXECUTE') THEN RAISE EXCEPTION 'BD_PRIVILEGE_REGRESSION'; END IF;
 IF EXISTS(SELECT 1 FROM public.ac_bd_inventory_r1 WHERE kind NOT IN('product','service','academy','b2b')) THEN RAISE EXCEPTION 'BD_SCOPE_REGRESSION'; END IF;
 IF (SELECT count(*) FROM cron.job WHERE jobname='angelcare-bd-catalogue-r1' AND active AND database=current_database())<>1 THEN RAISE EXCEPTION 'BD_CRON_MISSING'; END IF;
 SELECT * INTO e FROM public.ac_bd_inventory_r1 ORDER BY kind,entity_id LIMIT 1;
 IF NOT FOUND THEN RAISE NOTICE 'BD_NO_PUBLISHED_TARGET: fixture-dependent tests not exercised'; RETURN; END IF;
 k:=jsonb_build_object('kind',e.kind,'id',e.entity_id);
 v_selector:=jsonb_build_object('type','keys','keys',jsonb_build_array(k));
 r:=public.ac_bd_registry_bulk_r1('bd-rollback-test',v_selector,'000100');
 IF NOT (r->>'published')::boolean OR (r->>'processed')::int<>1 THEN RAISE EXCEPTION 'BD_BULK'; END IF;
 r:=public.ac_bd_registry_export_r1('bd-rollback-test',v_selector);m:=(r->>'id')::uuid;
 p:=jsonb_build_array(jsonb_build_object('title',e.title,'reference','000200'));
 PERFORM public.ac_bd_publish_r1('bd-rollback-test',m,p);
 IF NOT EXISTS(SELECT 1 FROM public.ac_bd_network_r1 WHERE kind=e.kind AND entity_id=e.entity_id AND reference='000200') THEN RAISE EXCEPTION 'BD_CSV'; END IF;
 BEGIN
  PERFORM public.ac_bd_publish_r1('bd-unrelated-actor',m,p);
  RAISE EXCEPTION 'BD_EXPECTED_ACTOR_REJECTION';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'BD_MANIFEST_MISMATCH' THEN RAISE; END IF; END;
 p:=jsonb_build_object('groups',jsonb_build_array(jsonb_build_object('selector',v_selector,'mode','percent','amount','5','frequency',1440,'duration','7d','ends_at',NULL)));
 r:=public.ac_bd_rule_command_r1('bd-rollback-test','catalogue',req,'start',p);
 IF (r->>'changed')::int<>1 OR NOT EXISTS(SELECT 1 FROM public.ac_bd_network_r1 WHERE kind=e.kind AND entity_id=e.entity_id AND reference='000210') THEN RAISE EXCEPTION 'BD_IMMEDIATE_START'; END IF;
 IF public.ac_bd_rule_command_r1('bd-rollback-test','catalogue',req,'start',p) IS DISTINCT FROM r THEN RAISE EXCEPTION 'BD_IDEMPOTENCY'; END IF;
 PERFORM public.ac_bd_registry_bulk_r1('bd-rollback-test',v_selector,'');
 IF NOT EXISTS(SELECT 1 FROM public.ac_bd_rules_r1 WHERE kind=e.kind AND entity_id=e.entity_id AND state='stopped') THEN RAISE EXCEPTION 'BD_CLEAR_STOPS_RULE'; END IF;
 IF EXISTS(SELECT 1 FROM public.ac_bd_public_r1 WHERE entity_id=e.entity_id AND lookup_key=e.kind||':'||e.entity_id) THEN RAISE EXCEPTION 'BD_REMOVE'; END IF;
 BEGIN
  PERFORM public.ac_bd_rule_command_r1('bd-rollback-test','catalogue',gen_random_uuid(),'start',p);
  RAISE EXCEPTION 'BD_EXPECTED_MISSING_BASE_REJECTION';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'BD_RULE_REQUIRES_PUBLISHED_POSITIVE_BASE_AND_VALID_RESULT' THEN RAISE; END IF; END;
 RAISE NOTICE 'ANGELCARE_BD_REGISTRY_RULE_VERIFY=PASS';
END $fn$;
ROLLBACK;
SELECT 'ANGELCARE_BD_NETWORK_R1_VERIFICATION_PASS' AS result;
