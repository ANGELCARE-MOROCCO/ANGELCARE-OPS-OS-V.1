BEGIN TRANSACTION READ ONLY;
DO $$
DECLARE f regprocedure;
BEGIN
 FOREACH f IN ARRAY ARRAY[
 'public.ac_ec_r8_resolve(text,text,integer)'::regprocedure,
 'public.ac_ec_r8_command(uuid,uuid,text,text,text,text)'::regprocedure,
 'public.ac_ec_r8_finish_auth(uuid,text,text,text)'::regprocedure,
 'public.ac_ec_r8_claim(uuid)'::regprocedure,
 'public.ac_ec_r8_prepare(uuid,uuid,text,text,integer)'::regprocedure,
 'public.ac_ec_r8_observe_auth(uuid,uuid)'::regprocedure,
 'public.ac_ec_r8_auth_history(uuid,integer)'::regprocedure,
 'public.ac_ec_r8_change_step(uuid,uuid,uuid,text,text)'::regprocedure]
 LOOP
 IF has_function_privilege('anon',f,'EXECUTE') OR has_function_privilege('authenticated',f,'EXECUTE') OR NOT has_function_privilege('service_role',f,'EXECUTE') THEN RAISE EXCEPTION 'R8_PRIVILEGE_FAILURE'; END IF;
 END LOOP;
 IF NOT EXISTS(SELECT 1 FROM pg_class WHERE oid='public.ac_ec_r8_commands'::regclass AND relrowsecurity) THEN RAISE EXCEPTION 'R8_RLS_FAILURE'; END IF;
 IF has_table_privilege('authenticated','public.ac_ec_r8_commands','SELECT') OR has_table_privilege('anon','public.ac_ec_r8_commands','SELECT') THEN RAISE EXCEPTION 'R8_LEDGER_PRIVILEGE_FAILURE'; END IF;
END $$;
ROLLBACK;
SELECT 'AC_EMAILING_CENTER_R8_AUTHORITY_READ_ONLY_PASS' AS result;
