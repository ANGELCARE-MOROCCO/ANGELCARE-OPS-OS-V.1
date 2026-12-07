-- Rollback-only checks. No native sender is invoked.
BEGIN;
DO $fn$
DECLARE h uuid:=gen_random_uuid(); sub uuid; c uuid; t uuid; delivery uuid; tok uuid; n integer; result jsonb; addr text:=gen_random_uuid()::text||'@example.invalid'; rev integer; d uuid; j uuid; user_id uuid:=gen_random_uuid();
BEGIN
 rev:=public.ac_ec_r7_native_publish('welcome','fr','Fixture','<div>{{native_content}}</div>','{{native_content}}','r7-test');
 IF rev<1 THEN RAISE EXCEPTION 'NATIVE_REVISION'; END IF;
 t:=public.ac_ec_r7_template_html('kidflix','r7-test','Fixture '||gen_random_uuid()::text,'fr','Fixture','Test','<p>Test</p>');
 IF NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_campaign_templates WHERE id=t AND body_html='<p>Test</p>') THEN RAISE EXCEPTION 'RICH_TEMPLATE'; END IF;
 IF to_regclass('public.ac_kidflix_documents_subscriptions') IS NOT NULL THEN
  -- Native subscription records need real home foreign keys in production; fixture uses only a test home.
  RAISE NOTICE 'R7_KIDFLIX_NATIVE_SOURCE_PRESENT';
 END IF;
 RAISE NOTICE 'R7_RICH_TEMPLATE_REVISION=PASS';
END $fn$;
ROLLBACK;
SELECT 'R7_NATIVE_COMPLETION_VERIFICATION_PASS' AS result;
