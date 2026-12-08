\set ON_ERROR_STOP on
\i supabase/migrations/20261208002000_angelcare_xray_aocc_r1.sql
BEGIN;
INSERT INTO public.angelcare_marketplace_live_experience_interactions(id,created_at,event_type,session_key,pathname,locale,device_class,metadata)
VALUES(gen_random_uuid(),date_trunc('minute',now())-interval '5 minutes','xray_page_view','aocc-secret-session','/angelcare-marketplace/fr/products/private-id?email=private@example.com','fr','mobile','{"visitorKey":"aocc-secret-visitor","network":{"countryCode":"NZ","ip":"192.0.2.1"},"traffic":{"source":"test","campaign":"private@example.com"},"intent":"product"}');
INSERT INTO public.ac_xray_r14_pages(bucket,country,shard,channel,n) VALUES(date_trunc('minute',now())-interval '5 minutes','NZ',63,'origin',7),(date_trunc('minute',now())-interval '5 minutes','NZ',63,'browser',3) ON CONFLICT(bucket,country,shard,channel) DO UPDATE SET n=excluded.n;
DO $$
DECLARE j jsonb; before_count bigint;
BEGIN
 SELECT count(*) INTO before_count FROM public.angelcare_marketplace_live_experience_interactions;
 j:=public.ac_xray_aocc_snapshot_r1(date_trunc('minute',now())-interval '1 hour',date_trunc('minute',now()),'hour','UTC','{"country":"NZ"}',null,null);
 IF (j#>>'{current,origin}')::int<>7 OR (j#>>'{current,pages}')::int<>3 OR (j#>>'{current,sessions}')::int<>1 THEN RAISE EXCEPTION 'XR_AOCC_POPULATION_FAILURE %',j; END IF;
 IF j::text~'aocc-secret|private@example.com|192\.0\.2\.1' THEN RAISE EXCEPTION 'XR_AOCC_PRIVACY_FAILURE'; END IF;
 j:=public.ac_xray_aocc_snapshot_r1(date_trunc('minute',now())-interval '1 hour',date_trunc('minute',now()),'hour','UTC','{"country":"NZ","device":"mobile"}',null,null);
 IF j#>'{current,origin}'<>'null'::jsonb OR j#>'{current,pages}'<>'null'::jsonb OR j#>'{current,live}'<>'null'::jsonb THEN RAISE EXCEPTION 'XR_AOCC_FILTER_FAILURE'; END IF;
 IF has_function_privilege('anon','public.ac_xray_aocc_snapshot_r1(timestamptz,timestamptz,text,text,jsonb,timestamptz,timestamptz)','EXECUTE') OR has_function_privilege('authenticated','public.ac_xray_aocc_snapshot_r1(timestamptz,timestamptz,text,text,jsonb,timestamptz,timestamptz)','EXECUTE') THEN RAISE EXCEPTION 'XR_AOCC_PERMISSION_FAILURE'; END IF;
 IF before_count<>(SELECT count(*) FROM public.angelcare_marketplace_live_experience_interactions) THEN RAISE EXCEPTION 'XR_AOCC_WRITE_FAILURE'; END IF;
END $$;
ROLLBACK;
SELECT 'AC_XRAY_AOCC_R1_READ_ONLY_PASS' AS result;
