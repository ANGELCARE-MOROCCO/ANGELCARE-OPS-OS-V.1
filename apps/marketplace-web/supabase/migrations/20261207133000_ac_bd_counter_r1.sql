-- Presentation-only settings. No numerical reference, rule or commercial metric mutation.
BEGIN;
SET LOCAL search_path=public,pg_temp;
SET LOCAL lock_timeout='30s';
SELECT pg_advisory_xact_lock(hashtext('ac_bd_network_r1'));
DO $base$ BEGIN
 IF to_regclass('public.ac_bd_network_r1') IS NULL OR to_regclass('public.ac_bd_revision_r1') IS NULL OR to_regclass('public.ac_bd_audit_r1') IS NULL OR NOT EXISTS(SELECT 1 FROM public.ac_bd_revision_r1 WHERE singleton) THEN RAISE EXCEPTION 'BD_COUNTER_BASE_REQUIRED'; END IF;
END $base$;
CREATE TABLE IF NOT EXISTS public.ac_bd_counter_r1(
 scope text PRIMARY KEY CHECK(scope IN('catalogue')),
 mode text NOT NULL DEFAULT 'none' CHECK(mode IN('none','odometer','count-up','staggered-roll','slot-machine','ease-out')),
 updated_by text NOT NULL DEFAULT 'installation',updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.ac_bd_counter_r1(scope) VALUES('catalogue') ON CONFLICT DO NOTHING;
ALTER TABLE public.ac_bd_counter_r1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ac_bd_counter_r1 FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.ac_bd_counter_r1 TO service_role;
CREATE OR REPLACE VIEW public.ac_bd_counter_public_r1 WITH(security_barrier=true) AS SELECT scope,mode FROM public.ac_bd_counter_r1;
REVOKE ALL ON public.ac_bd_counter_public_r1 FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.ac_bd_counter_public_r1 TO anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.ac_bd_counter_publish_r1(p_actor text,p_scope text,p_mode text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE prior text;
BEGIN
 IF nullif(trim(p_actor),'') IS NULL OR p_scope IS NULL OR p_scope NOT IN('catalogue') OR p_mode IS NULL OR p_mode NOT IN('none','odometer','count-up','staggered-roll','slot-machine','ease-out') THEN RAISE EXCEPTION 'BD_COUNTER_INPUT_INVALID'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ac_bd_network_r1'));
 SELECT mode INTO prior FROM public.ac_bd_counter_r1 WHERE scope=p_scope;
 IF prior IS DISTINCT FROM p_mode THEN
  INSERT INTO public.ac_bd_counter_r1(scope,mode,updated_by) VALUES(p_scope,p_mode,p_actor)
  ON CONFLICT(scope) DO UPDATE SET mode=excluded.mode,updated_by=excluded.updated_by,updated_at=now();
  INSERT INTO public.ac_bd_audit_r1(actor,changes) VALUES(p_actor,jsonb_build_array(jsonb_build_object('type','counter_presentation','scope',p_scope,'before',prior,'after',p_mode)));
  UPDATE public.ac_bd_revision_r1 SET revision=revision+1 WHERE singleton;
  IF NOT FOUND THEN RAISE EXCEPTION 'BD_COUNTER_REVISION_MISSING'; END IF;
 END IF;
 RETURN jsonb_build_object('published',true,'scope',p_scope,'mode',p_mode);
END $$;
REVOKE ALL ON FUNCTION public.ac_bd_counter_publish_r1(text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_bd_counter_publish_r1(text,text,text) TO service_role;
DO $verify$
DECLARE old_mode text; old_revision bigint; expected_revision bigint; old_audit bigint; m text; result jsonb;
BEGIN
 IF has_table_privilege('anon','public.ac_bd_counter_r1','SELECT') OR has_function_privilege('anon','public.ac_bd_counter_publish_r1(text,text,text)','EXECUTE') OR has_function_privilege('authenticated','public.ac_bd_counter_publish_r1(text,text,text)','EXECUTE') OR NOT has_table_privilege('anon','public.ac_bd_counter_public_r1','SELECT') OR NOT has_function_privilege('service_role','public.ac_bd_counter_publish_r1(text,text,text)','EXECUTE') THEN RAISE EXCEPTION 'BD_COUNTER_SECURITY_FAILED'; END IF;
 IF (SELECT count(*) FROM public.ac_bd_counter_r1)<>1 THEN RAISE EXCEPTION 'BD_COUNTER_SCOPE_FAILED'; END IF;
 SELECT mode INTO old_mode FROM public.ac_bd_counter_r1 WHERE scope='catalogue';
 SELECT revision INTO old_revision FROM public.ac_bd_revision_r1 WHERE singleton;
 SELECT count(*) INTO old_audit FROM public.ac_bd_audit_r1;
 BEGIN
  expected_revision:=old_revision;
  FOREACH m IN ARRAY ARRAY['none','odometer','count-up','staggered-roll','slot-machine','ease-out'] LOOP
   IF (SELECT mode FROM public.ac_bd_counter_r1 WHERE scope='catalogue') IS DISTINCT FROM m THEN expected_revision:=expected_revision+1; END IF;
   result:=public.ac_bd_counter_publish_r1('BD_COUNTER_SCHEMA_TEST','catalogue',m);
   IF result->>'mode' IS DISTINCT FROM m OR (SELECT mode FROM public.ac_bd_counter_public_r1 WHERE scope='catalogue') IS DISTINCT FROM m OR (SELECT revision FROM public.ac_bd_revision_r1 WHERE singleton) IS DISTINCT FROM expected_revision THEN RAISE EXCEPTION 'BD_COUNTER_PUBLICATION_FAILED'; END IF;
   PERFORM public.ac_bd_counter_publish_r1('BD_COUNTER_SCHEMA_TEST','catalogue',m);
   IF (SELECT revision FROM public.ac_bd_revision_r1 WHERE singleton) IS DISTINCT FROM expected_revision THEN RAISE EXCEPTION 'BD_COUNTER_IDEMPOTENCY_FAILED'; END IF;
  END LOOP;
  BEGIN
   PERFORM public.ac_bd_counter_publish_r1('BD_COUNTER_SCHEMA_TEST','stores','none');
   RAISE EXCEPTION 'BD_COUNTER_INVALID_SCOPE_ACCEPTED';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'BD_COUNTER_INPUT_INVALID' THEN RAISE; END IF; END;
  BEGIN
   PERFORM public.ac_bd_counter_publish_r1('BD_COUNTER_SCHEMA_TEST','catalogue','invalid');
   RAISE EXCEPTION 'BD_COUNTER_INVALID_MODE_ACCEPTED';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'BD_COUNTER_INPUT_INVALID' THEN RAISE; END IF; END;
  RAISE EXCEPTION USING ERRCODE='PBD03',MESSAGE='BD_COUNTER_TEST_ROLLBACK';
 EXCEPTION WHEN SQLSTATE 'PBD03' THEN NULL;
 END;
 IF (SELECT mode FROM public.ac_bd_counter_r1 WHERE scope='catalogue') IS DISTINCT FROM old_mode OR (SELECT revision FROM public.ac_bd_revision_r1 WHERE singleton) IS DISTINCT FROM old_revision OR (SELECT count(*) FROM public.ac_bd_audit_r1)<>old_audit THEN RAISE EXCEPTION 'BD_COUNTER_ROLLBACK_FAILED'; END IF;
 RAISE NOTICE 'ANGELCARE_BD_COUNTER_SIX_MODES=PASS';
 RAISE NOTICE 'ANGELCARE_BD_COUNTER_ATOMIC_PUBLICATION=PASS';
 RAISE NOTICE 'ANGELCARE_BD_COUNTER_TEST_ROLLBACK=PASS';
END $verify$;
NOTIFY pgrst,'reload schema';
COMMIT;
SELECT 'ANGELCARE_BD_NETWORK_COUNTER_R1_DATABASE_COMMITTED_PASS' AS result;
