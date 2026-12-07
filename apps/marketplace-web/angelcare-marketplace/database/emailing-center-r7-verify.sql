-- Run after the R7 foundation migration, using the database administration terminal.
-- Fixtures are rolled back; no SMTP, customer or existing operational writes.
BEGIN;
DO $$
DECLARE w text; t text; root uuid; child uuid; batch uuid:=gen_random_uuid(); first_result jsonb; second_result jsonb; file_id uuid; address text:=gen_random_uuid()::text||'@example.invalid'; contact uuid; other_result jsonb;
BEGIN
 IF (SELECT count(*) FROM public.ac_ec_r7_worlds)<>4 THEN RAISE EXCEPTION 'R7_WORLD_COUNT'; END IF;
 FOREACH t IN ARRAY ARRAY['worlds','contacts','memberships','resources','file_memberships','imports','audit'] LOOP
  IF NOT EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='ac_ec_r7_'||t AND c.relrowsecurity) THEN RAISE EXCEPTION 'R7_RLS_MISSING: %',t; END IF;
  IF has_table_privilege('anon','public.ac_ec_r7_'||t,'SELECT') OR has_table_privilege('authenticated','public.ac_ec_r7_'||t,'SELECT') THEN RAISE EXCEPTION 'R7_PUBLIC_READ: %',t; END IF;
 END LOOP;
 IF has_function_privilege('anon','public.ac_ec_r7_import(text,text,uuid,uuid,text,text,text,text,jsonb)','EXECUTE') OR has_function_privilege('authenticated','public.ac_ec_r7_directory(text,text,text,uuid,uuid,text)','EXECUTE') THEN RAISE EXCEPTION 'R7_PUBLIC_EXECUTE'; END IF;
 RAISE NOTICE 'R7_WORLD_AND_PERMISSIONS=PASS';
 root:=public.ac_ec_r7_directory('angelcare','r7-verification','create',NULL,NULL,'R7 rollback root');
 child:=public.ac_ec_r7_directory('angelcare','r7-verification','create',NULL,root,'R7 rollback child');
 BEGIN
  PERFORM public.ac_ec_r7_directory('angelcare','r7-verification','move',root,child,NULL);
  RAISE EXCEPTION 'R7_EXPECTED_CYCLE_REJECTION';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM<>'DIRECTORY_CYCLE' THEN RAISE; END IF;
 END;
 BEGIN
  PERFORM public.ac_ec_r7_directory('kidflix','r7-verification','create',NULL,root,'Forbidden');
  RAISE EXCEPTION 'R7_EXPECTED_SCOPE_REJECTION';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM<>'INVALID_PARENT' THEN RAISE; END IF;
 END;
 RAISE NOTICE 'R7_DIRECTORY_ISOLATION=PASS';
 first_result:=public.ac_ec_r7_import('angelcare','r7-verification',batch,child,'rollback.csv','fr','MA',NULL,jsonb_build_array(address,upper(address),'invalid'));
 second_result:=public.ac_ec_r7_import('angelcare','r7-verification',batch,child,'rollback.csv','fr','MA',NULL,jsonb_build_array(address,upper(address),'invalid'));
 IF first_result IS DISTINCT FROM second_result OR (first_result->>'valid')::int<>1 OR (first_result->>'duplicates')::int<>1 OR (first_result->>'invalid')::int<>1 THEN RAISE EXCEPTION 'R7_IMPORT_COUNTS'; END IF;
 file_id:=(first_result->>'resourceId')::uuid;
 SELECT id INTO contact FROM public.ac_ec_r7_contacts WHERE email=address;
 IF NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_memberships WHERE world_id='angelcare' AND contact_id=contact AND marketing_state='unknown') THEN RAISE EXCEPTION 'R7_CONSENT_DEFAULT'; END IF;
 other_result:=public.ac_ec_r7_import('jobkix','r7-verification',gen_random_uuid(),NULL,'rollback.csv','ar',NULL,NULL,jsonb_build_array(address));
 IF (SELECT count(*) FROM public.ac_ec_r7_contacts WHERE email=address)<>1 OR NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_memberships WHERE world_id='jobkix' AND contact_id=contact AND locale='en' AND marketing_state='unknown') THEN RAISE EXCEPTION 'R7_WORLD_MEMBERSHIP_OR_LANGUAGE'; END IF;
 RAISE NOTICE 'R7_IMPORT_IDEMPOTENCY_AND_LANGUAGE=PASS';
 PERFORM public.ac_ec_r7_directory('angelcare','r7-verification','archive',file_id,NULL,NULL);
 IF NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_resources WHERE id=file_id AND archived_at IS NOT NULL) THEN RAISE EXCEPTION 'R7_ARCHIVE'; END IF;
 PERFORM public.ac_ec_r7_directory('angelcare','r7-verification','restore',file_id,NULL,NULL);
 IF NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_file_memberships WHERE resource_id=file_id AND contact_id=contact) THEN RAISE EXCEPTION 'R7_RESTORE_MEMBERSHIP'; END IF;
 RAISE NOTICE 'R7_ARCHIVE_RESTORE=PASS';
END $$;
ROLLBACK;
SELECT 'R7_FOUNDATION_VERIFICATION_PASS' AS result;
