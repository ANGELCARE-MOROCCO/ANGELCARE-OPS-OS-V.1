BEGIN;
DO $$
DECLARE f uuid; src uuid; duplicate_id uuid; result jsonb; c uuid; t uuid; campaign uuid; due timestamptz:=now()+interval '2 days'; addr text:=gen_random_uuid()::text||'@example.invalid'; n integer;
BEGIN
 f:=public.ac_ec_r7_directory('angelcare','r7-pro-test','create',NULL,NULL,'Rollback destination');
 result:=public.ac_ec_r7_import('angelcare','r7-pro-test',gen_random_uuid(),NULL,'rollback-pro.csv','fr',NULL,NULL,jsonb_build_array(addr));
 src:=(result->>'resourceId')::uuid;
 n:=public.ac_ec_r7_bulk_directory('angelcare','r7-pro-test','duplicate',ARRAY[src],f);
 IF n<>1 THEN RAISE EXCEPTION 'DUPLICATE_COUNT'; END IF;
 SELECT id INTO duplicate_id FROM public.ac_ec_r7_resources WHERE parent_id=f AND world_id='angelcare' AND kind='csv';
 IF (SELECT count(*) FROM public.ac_ec_r7_file_memberships WHERE resource_id=duplicate_id)<>1 THEN RAISE EXCEPTION 'DUPLICATE_MEMBERSHIP'; END IF;
 BEGIN
  PERFORM public.ac_ec_r7_bulk_directory('kidflix','r7-pro-test','move',ARRAY[src],NULL);
  RAISE EXCEPTION 'EXPECTED_SCOPE_REJECTION';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'RESOURCE_NOT_FOUND' THEN RAISE; END IF; END;
 PERFORM public.ac_ec_r7_bulk_directory('angelcare','r7-pro-test','move',ARRAY[src],f);
 SELECT id INTO c FROM public.ac_ec_r7_contacts WHERE email=addr;
 PERFORM public.ac_ec_r7_consent('angelcare','r7-pro-test',c,'opt_in','rollback test',false);
 t:=public.ac_ec_r7_template('angelcare','r7-pro-test','rollback '||gen_random_uuid()::text,'fr','Test','Fixture');
 campaign:=public.ac_ec_r7_campaign_prepare('angelcare','r7-pro-test',NULL,'rollback',src,t,now()+interval '1 day');
 PERFORM public.ac_ec_r7_campaign_action('angelcare','r7-pro-test',campaign,'schedule');
 PERFORM public.ac_ec_r7_reschedule('angelcare','r7-pro-test',campaign,due);
 IF NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_deliveries WHERE campaign_id=campaign AND available_at=due) THEN RAISE EXCEPTION 'RESCHEDULE'; END IF;
 result:=public.ac_ec_r7_metrics('angelcare');
 IF (result->>'queued')::integer<1 OR (result->>'optedIn')::integer<1 THEN RAISE EXCEPTION 'METRICS'; END IF;
 result:=public.ac_ec_r7_import_batch('kidflix','r7-pro-test',NULL,'fr',NULL,NULL,jsonb_build_array(jsonb_build_object('requestId',gen_random_uuid(),'name','a.csv','emails',jsonb_build_array(addr)),jsonb_build_object('requestId',gen_random_uuid(),'name','b.csv','emails',jsonb_build_array(addr))));
 IF jsonb_array_length(result)<>2 THEN RAISE EXCEPTION 'BATCH_IMPORT'; END IF;
 RAISE NOTICE 'R7_PRO_BULK_RESCHEDULE_METRICS=PASS';
END $$;
ROLLBACK;
SELECT 'R7_PRO_VERIFICATION_PASS' AS result;
