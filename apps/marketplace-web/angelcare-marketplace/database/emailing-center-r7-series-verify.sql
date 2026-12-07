BEGIN;
DO $$
DECLARE r jsonb; f uuid; t uuid; c uuid; s uuid; email_addr text:=gen_random_uuid()::text||'@example.invalid';
BEGIN
 r:=public.ac_ec_r7_import('angelcare','r7-series-test',gen_random_uuid(),NULL,'series.csv','fr',NULL,NULL,jsonb_build_array(email_addr));
 f:=(r->>'resourceId')::uuid;
 SELECT id INTO c FROM public.ac_ec_r7_contacts WHERE email=email_addr;
 PERFORM public.ac_ec_r7_consent('angelcare','r7-series-test',c,'opt_in','rollback fixture',false);
 t:=public.ac_ec_r7_template('angelcare','r7-series-test','series '||gen_random_uuid()::text,'fr','Test','Fixture');
 s:=public.ac_ec_r7_series_prepare('angelcare','r7-series-test','series',f,t,'weekly',now()+interval '1 day');
 -- Isolate from any actual due series in production; do not call the global tick in this rollback verification.
 PERFORM public.ac_ec_r7_series_action('angelcare','r7-series-test',s,'pause');
 IF NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_series WHERE id=s AND state='paused') THEN RAISE EXCEPTION 'SERIES_PAUSE'; END IF;
 PERFORM public.ac_ec_r7_series_action('angelcare','r7-series-test',s,'resume');
 PERFORM public.ac_ec_r7_series_action('angelcare','r7-series-test',s,'cancel');
 IF NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_series WHERE id=s AND state='cancelled') THEN RAISE EXCEPTION 'SERIES_CANCEL'; END IF;
 RAISE NOTICE 'R7_SERIES_LIFECYCLE=PASS';
END $$;
ROLLBACK;
SELECT 'R7_SERIES_VERIFICATION_PASS' AS result;
