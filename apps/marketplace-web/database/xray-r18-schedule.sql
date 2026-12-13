-- Required after migration. Run as postgres on Supabase.
CREATE EXTENSION IF NOT EXISTS pg_cron;
DO $$ DECLARE r record;BEGIN
 FOR r IN SELECT jobid FROM cron.job WHERE jobname='angelcare-xray-r18-retention' LOOP PERFORM cron.unschedule(r.jobid);END LOOP;
 PERFORM cron.schedule('angelcare-xray-r18-retention','17 2 * * *','SELECT public.angelcare_xray_cleanup_r18();');
END $$;
SELECT public.angelcare_xray_cleanup_r18();
SELECT jobname,schedule,active FROM cron.job WHERE jobname='angelcare-xray-r18-retention';
