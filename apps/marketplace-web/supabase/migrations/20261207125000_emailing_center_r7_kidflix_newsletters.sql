BEGIN;
-- KidFlix uses its native document-subscription consent, not generic marketing consent.
ALTER TABLE public.ac_ec_r7_campaigns ALTER COLUMN resource_id DROP NOT NULL;
ALTER TABLE public.ac_ec_r7_campaigns ADD COLUMN IF NOT EXISTS audience_kind text NOT NULL DEFAULT 'resource' CHECK(audience_kind IN ('resource','kidflix_documents'));
ALTER TABLE public.ac_ec_r7_campaigns ADD COLUMN IF NOT EXISTS source_home_id uuid;
ALTER TABLE public.ac_ec_r7_deliveries ADD COLUMN IF NOT EXISTS source_subscription_id uuid;
DO $fn$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='ac_ec_r7_campaign_audience_contract' AND conrelid='public.ac_ec_r7_campaigns'::regclass) THEN
  ALTER TABLE public.ac_ec_r7_campaigns ADD CONSTRAINT ac_ec_r7_campaign_audience_contract CHECK((audience_kind='resource' AND resource_id IS NOT NULL AND source_home_id IS NULL) OR (audience_kind='kidflix_documents' AND world_id='kidflix' AND resource_id IS NULL AND source_home_id IS NOT NULL));
 END IF;
END $fn$;
CREATE OR REPLACE FUNCTION public.ac_ec_r7_newsletter_homes()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
DECLARE result jsonb;
BEGIN
 IF to_regclass('public.ac_kidflix_documents_subscriptions') IS NULL THEN RETURN NULL; END IF;
 EXECUTE 'SELECT coalesce(jsonb_agg(to_jsonb(x)),''[]''::jsonb) FROM (SELECT home_id,locale,count(*) AS subscribers FROM public.ac_kidflix_documents_subscriptions WHERE status=''subscribed'' GROUP BY home_id,locale ORDER BY home_id,locale)x' INTO result;
 RETURN result;
END $fn$;
CREATE OR REPLACE FUNCTION public.ac_ec_r7_newsletter_prepare(p_actor text,p_name text,p_home uuid,p_template uuid,p_at timestamptz)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
DECLARE v_id uuid; found_home boolean;
BEGIN
 IF to_regclass('public.ac_kidflix_documents_subscriptions') IS NULL THEN RAISE EXCEPTION 'NEWSLETTER_SOURCE_UNAVAILABLE'; END IF;
 EXECUTE 'SELECT EXISTS(SELECT 1 FROM public.ac_kidflix_documents_subscriptions WHERE home_id=$1)' INTO found_home USING p_home;
 IF NOT found_home OR p_at IS NULL OR NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_campaign_templates WHERE world_id='kidflix' AND id=p_template) THEN RAISE EXCEPTION 'INVALID_NEWSLETTER'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ac_ec_r7'),hashtext('kidflix'));
 INSERT INTO public.ac_ec_r7_campaigns(world_id,name,resource_id,template_id,scheduled_at,actor,audience_kind,source_home_id)
 VALUES('kidflix',trim(p_name),NULL,p_template,p_at,p_actor,'kidflix_documents',p_home) RETURNING id INTO v_id;
 INSERT INTO public.ac_ec_r7_audit(world_id,actor,operation,resource_id) VALUES('kidflix',p_actor,'newsletter_draft',v_id);
 RETURN v_id;
END $fn$;
CREATE OR REPLACE FUNCTION public.ac_ec_r7_newsletter_snapshot(p_id uuid,p_world text,p_home uuid,p_template uuid,p_at timestamptz)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
DECLARE v_locale text; row_data record; contact uuid; n integer:=0;
BEGIN
 IF p_world<>'kidflix' OR to_regclass('public.ac_kidflix_documents_subscriptions') IS NULL THEN RAISE EXCEPTION 'NEWSLETTER_SOURCE_UNAVAILABLE'; END IF;
 SELECT locale INTO v_locale FROM public.ac_ec_r7_campaign_templates WHERE world_id='kidflix' AND id=p_template;
 IF v_locale IS NULL THEN RAISE EXCEPTION 'INVALID_TEMPLATE'; END IF;
 FOR row_data IN EXECUTE 'SELECT id,lower(trim(email)) AS email FROM public.ac_kidflix_documents_subscriptions WHERE home_id=$1 AND locale=$2 AND status=''subscribed'' ORDER BY lower(trim(email)),id' USING p_home,v_locale LOOP
  IF row_data.email IS NULL OR length(row_data.email)>254 OR row_data.email !~ '^[a-z0-9._+%-]+@[a-z0-9-]+([.][a-z0-9-]+)+$' THEN CONTINUE; END IF;
  INSERT INTO public.ac_ec_r7_contacts(email) VALUES(row_data.email) ON CONFLICT(email) DO NOTHING;
  SELECT id INTO contact FROM public.ac_ec_r7_contacts WHERE email=row_data.email;
  INSERT INTO public.ac_ec_r7_memberships(world_id,contact_id,locale) VALUES('kidflix',contact,v_locale) ON CONFLICT(world_id,contact_id) DO NOTHING;
  IF EXISTS(SELECT 1 FROM public.ac_ec_r7_suppressions WHERE world_id='kidflix' AND contact_id=contact) THEN CONTINUE; END IF;
  INSERT INTO public.ac_ec_r7_deliveries(world_id,campaign_id,contact_id,available_at,source_subscription_id)
  VALUES('kidflix',p_id,contact,greatest(p_at,now()),row_data.id) ON CONFLICT(world_id,campaign_id,contact_id) DO NOTHING;
  IF FOUND THEN n:=n+1; END IF;
 END LOOP;
 RETURN n;
END $fn$;
CREATE OR REPLACE FUNCTION public.ac_ec_r7_newsletter_eligible(p_id uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
DECLARE valid boolean;
BEGIN
 IF to_regclass('public.ac_kidflix_documents_subscriptions') IS NULL THEN RETURN false; END IF;
 EXECUTE 'SELECT EXISTS(SELECT 1 FROM public.ac_ec_r7_deliveries d JOIN public.ac_ec_r7_campaigns c ON c.world_id=d.world_id AND c.id=d.campaign_id JOIN public.ac_ec_r7_campaign_templates t ON t.world_id=c.world_id AND t.id=c.template_id JOIN public.ac_ec_r7_contacts a ON a.id=d.contact_id JOIN public.ac_kidflix_documents_subscriptions s ON s.id=d.source_subscription_id WHERE d.id=$1 AND d.world_id=''kidflix'' AND c.audience_kind=''kidflix_documents'' AND s.home_id=c.source_home_id AND s.locale=t.locale AND s.status=''subscribed'' AND lower(trim(s.email))=a.email)' INTO valid USING p_id;
 RETURN coalesce(valid,false);
END $fn$;

CREATE OR REPLACE FUNCTION public.ac_ec_r7_campaign_prepare(p_world text,p_actor text,p_id uuid,p_name text,p_resource uuid,p_template uuid,p_at timestamptz)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE v_id uuid;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('ac_ec_r7'),hashtext(p_world));
 IF NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_resources WHERE world_id=p_world AND id=p_resource AND kind='csv' AND archived_at IS NULL) THEN RAISE EXCEPTION 'INVALID_AUDIENCE'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_campaign_templates WHERE world_id=p_world AND id=p_template) THEN RAISE EXCEPTION 'INVALID_TEMPLATE'; END IF;
 IF p_id IS NULL THEN
  INSERT INTO public.ac_ec_r7_campaigns(world_id,name,resource_id,template_id,scheduled_at,actor) VALUES(p_world,trim(p_name),p_resource,p_template,p_at,p_actor) RETURNING id INTO v_id;
 ELSE
  UPDATE public.ac_ec_r7_campaigns SET name=trim(p_name),resource_id=p_resource,template_id=p_template,scheduled_at=p_at,updated_at=now() WHERE world_id=p_world AND id=p_id AND state='draft' AND audience_kind='resource' RETURNING id INTO v_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'CAMPAIGN_NOT_EDITABLE'; END IF;
 END IF;
 INSERT INTO public.ac_ec_r7_audit(world_id,actor,operation,resource_id) VALUES(p_world,p_actor,'campaign_draft',v_id);
 RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION public.ac_ec_r7_campaign_action(p_world text,p_actor text,p_id uuid,p_op text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE c public.ac_ec_r7_campaigns%ROWTYPE; v_count integer;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('ac_ec_r7'),hashtext(p_world));
 SELECT * INTO c FROM public.ac_ec_r7_campaigns WHERE world_id=p_world AND id=p_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'CAMPAIGN_NOT_FOUND'; END IF;
 IF p_op='schedule' AND c.state='draft' THEN
  IF c.scheduled_at IS NULL THEN RAISE EXCEPTION 'SCHEDULE_REQUIRED'; END IF;
  IF c.audience_kind='kidflix_documents' THEN
   v_count:=public.ac_ec_r7_newsletter_snapshot(c.id,p_world,c.source_home_id,c.template_id,c.scheduled_at);
  ELSE
  IF NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_resources WHERE world_id=p_world AND id=c.resource_id AND archived_at IS NULL) THEN RAISE EXCEPTION 'INVALID_AUDIENCE'; END IF;
  INSERT INTO public.ac_ec_r7_deliveries(world_id,campaign_id,contact_id,available_at)
  SELECT p_world,p_id,m.contact_id,greatest(c.scheduled_at,now())
  FROM public.ac_ec_r7_file_memberships f JOIN public.ac_ec_r7_memberships m ON m.world_id=f.world_id AND m.contact_id=f.contact_id
  JOIN public.ac_ec_r7_campaign_templates t ON t.world_id=p_world AND t.id=c.template_id
  WHERE f.world_id=p_world AND f.resource_id=c.resource_id AND m.marketing_state='opt_in' AND nullif(trim(m.consent_reference),'') IS NOT NULL
   AND coalesce(m.locale,(SELECT default_locale FROM public.ac_ec_r7_worlds WHERE id=p_world))=t.locale
   AND NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_suppressions s WHERE s.world_id=m.world_id AND s.contact_id=m.contact_id);
  GET DIAGNOSTICS v_count=ROW_COUNT;
  END IF;
  IF v_count=0 THEN RAISE EXCEPTION 'NO_ELIGIBLE_RECIPIENTS'; END IF;
  UPDATE public.ac_ec_r7_campaigns SET state='scheduled',updated_at=now() WHERE id=p_id;
 ELSIF p_op='pause' AND c.state='scheduled' THEN
  UPDATE public.ac_ec_r7_campaigns SET state='paused',updated_at=now() WHERE id=p_id;
 ELSIF p_op='resume' AND c.state='paused' THEN
  UPDATE public.ac_ec_r7_campaigns SET state='scheduled',updated_at=now() WHERE id=p_id;
 ELSIF p_op='cancel' AND c.state IN ('draft','scheduled','paused') THEN
  UPDATE public.ac_ec_r7_campaigns SET state='cancelled',updated_at=now() WHERE id=p_id;
  UPDATE public.ac_ec_r7_deliveries SET state='cancelled',updated_at=now() WHERE world_id=p_world AND campaign_id=p_id AND state IN ('queued','retry_wait');
 ELSE RAISE EXCEPTION 'CAMPAIGN_STATE_CONFLICT';
 END IF;
 INSERT INTO public.ac_ec_r7_audit(world_id,actor,operation,resource_id) VALUES(p_world,p_actor,'campaign_'||p_op,p_id);
 RETURN jsonb_build_object('id',p_id,'operation',p_op,'eligible',v_count);
END $$;

CREATE OR REPLACE FUNCTION public.ac_ec_r7_campaign_claim(p_min_seconds integer DEFAULT 60)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE j public.ac_ec_r7_deliveries%ROWTYPE; result jsonb; auth_busy boolean;
BEGIN
 IF NOT pg_try_advisory_xact_lock(hashtext('ac_ec_r7_campaign_claim')) THEN RETURN NULL; END IF;
 UPDATE public.ac_ec_r7_deliveries SET state='delivery_unknown',error_code='LEASE_EXPIRED',lease_token=NULL,lease_until=NULL,updated_at=now() WHERE state='processing' AND lease_until<=now();
 UPDATE public.ac_ec_r7_campaigns c SET state='completed',updated_at=now() WHERE c.state='scheduled' AND EXISTS(SELECT 1 FROM public.ac_ec_r7_deliveries d WHERE d.campaign_id=c.id) AND NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_deliveries d WHERE d.campaign_id=c.id AND d.state IN ('queued','retry_wait','processing'));
 IF EXISTS(SELECT 1 FROM public.ac_ec_r7_deliveries WHERE state='processing' OR last_attempt_at>now()-make_interval(secs=>greatest(30,least(coalesce(p_min_seconds,60),3600)))) THEN RETURN NULL; END IF;
 -- Refuse commercial claims while any known critical native lane has ready work.
 IF to_regclass('angelcare_private.marketplace_auth_email_jobs') IS NOT NULL THEN
  EXECUTE 'SELECT EXISTS(SELECT 1 FROM angelcare_private.marketplace_auth_email_jobs WHERE state IN (''queued'',''retry_wait'',''processing'') AND expires_at>now())' INTO auth_busy;
  IF auth_busy THEN RETURN NULL; END IF;
 END IF;
 IF to_regclass('public.ac_customer_mail_r2') IS NOT NULL THEN
  EXECUTE 'SELECT EXISTS(SELECT 1 FROM public.ac_customer_mail_r2 WHERE state=''processing'' OR (state IN (''queued'',''retry_wait'') AND available_at<=now()))' INTO auth_busy;
  IF auth_busy THEN RETURN NULL; END IF;
 END IF;
 UPDATE public.ac_ec_r7_deliveries d SET state='cancelled',error_code='CURRENT_ELIGIBILITY',updated_at=now()
 WHERE d.state IN ('queued','retry_wait') AND NOT (((d.source_subscription_id IS NULL AND EXISTS(SELECT 1 FROM public.ac_ec_r7_memberships m WHERE m.world_id=d.world_id AND m.contact_id=d.contact_id AND m.marketing_state='opt_in' AND nullif(trim(m.consent_reference),'') IS NOT NULL)) OR (d.source_subscription_id IS NOT NULL AND public.ac_ec_r7_newsletter_eligible(d.id))) AND NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_suppressions s WHERE s.world_id=d.world_id AND s.contact_id=d.contact_id));
 SELECT d.* INTO j FROM public.ac_ec_r7_deliveries d JOIN public.ac_ec_r7_campaigns c ON c.world_id=d.world_id AND c.id=d.campaign_id WHERE c.state='scheduled' AND d.state IN ('queued','retry_wait') AND d.available_at<=now() AND d.attempts<3 ORDER BY d.available_at,d.id FOR UPDATE OF d SKIP LOCKED LIMIT 1;
 IF NOT FOUND THEN RETURN NULL; END IF;
 UPDATE public.ac_ec_r7_deliveries SET state='processing',attempts=attempts+1,last_attempt_at=now(),lease_token=gen_random_uuid(),lease_until=now()+interval '5 minutes',updated_at=now() WHERE id=j.id RETURNING * INTO j;
 SELECT jsonb_build_object('id',j.id,'lease',j.lease_token,'world',j.world_id,'email',a.email,'subject',t.subject,'body',t.body_text,'locale',t.locale,'tracking',(m.tracking_allowed AND j.source_subscription_id IS NULL),'trackingToken',j.tracking_token,'unsubscribeToken',j.unsubscribe_token) INTO result
 FROM public.ac_ec_r7_campaigns c JOIN public.ac_ec_r7_campaign_templates t ON t.world_id=c.world_id AND t.id=c.template_id JOIN public.ac_ec_r7_memberships m ON m.world_id=c.world_id AND m.contact_id=j.contact_id JOIN public.ac_ec_r7_contacts a ON a.id=m.contact_id WHERE c.world_id=j.world_id AND c.id=j.campaign_id;
 RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.ac_ec_r7_campaign_recheck(p_id uuid,p_lease uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT EXISTS(SELECT 1 FROM public.ac_ec_r7_deliveries d JOIN public.ac_ec_r7_campaigns c ON c.world_id=d.world_id AND c.id=d.campaign_id JOIN public.ac_ec_r7_memberships m ON m.world_id=d.world_id AND m.contact_id=d.contact_id WHERE d.id=p_id AND d.lease_token=p_lease AND d.state='processing' AND d.lease_until>now() AND c.state='scheduled' AND ((d.source_subscription_id IS NULL AND EXISTS(SELECT 1 FROM public.ac_ec_r7_memberships m WHERE m.world_id=d.world_id AND m.contact_id=d.contact_id AND m.marketing_state='opt_in' AND nullif(trim(m.consent_reference),'') IS NOT NULL)) OR (d.source_subscription_id IS NOT NULL AND public.ac_ec_r7_newsletter_eligible(d.id))) AND NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_suppressions s WHERE s.world_id=d.world_id AND s.contact_id=d.contact_id));
$$;

CREATE OR REPLACE FUNCTION public.ac_ec_r7_unsubscribe(p_token uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE d public.ac_ec_r7_deliveries%ROWTYPE;
BEGIN
 SELECT * INTO d FROM public.ac_ec_r7_deliveries WHERE unsubscribe_token=p_token;
 IF NOT FOUND THEN RETURN; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ac_ec_r7'),hashtext(d.world_id));
 IF d.source_subscription_id IS NOT NULL THEN
  IF to_regclass('public.ac_kidflix_documents_subscriptions') IS NULL THEN RAISE EXCEPTION 'NEWSLETTER_SOURCE_UNAVAILABLE'; END IF;
  EXECUTE 'UPDATE public.ac_kidflix_documents_subscriptions SET status=''unsubscribed'',updated_at=now() WHERE id=$1' USING d.source_subscription_id;
  RETURN;
 END IF;
 UPDATE public.ac_ec_r7_memberships SET marketing_state='opt_out',tracking_allowed=false WHERE world_id=d.world_id AND contact_id=d.contact_id;
 INSERT INTO public.ac_ec_r7_suppressions(world_id,contact_id,reason,evidence_reference) VALUES(d.world_id,d.contact_id,'unsubscribe',d.id::text) ON CONFLICT(world_id,contact_id) DO NOTHING;
END $$;

CREATE OR REPLACE FUNCTION public.ac_ec_r7_open(p_token uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 UPDATE public.ac_ec_r7_deliveries d SET open_count=d.open_count+1,first_open_at=coalesce(d.first_open_at,now()),last_open_at=now()
 WHERE d.source_subscription_id IS NULL AND d.tracking_token=p_token AND d.state='provider_accepted' AND EXISTS(SELECT 1 FROM public.ac_ec_r7_memberships m WHERE m.world_id=d.world_id AND m.contact_id=d.contact_id AND m.tracking_allowed);
$$;
REVOKE ALL ON FUNCTION public.ac_ec_r7_newsletter_homes(),public.ac_ec_r7_newsletter_prepare(text,text,uuid,uuid,timestamptz),public.ac_ec_r7_newsletter_snapshot(uuid,text,uuid,uuid,timestamptz),public.ac_ec_r7_newsletter_eligible(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_ec_r7_newsletter_homes(),public.ac_ec_r7_newsletter_prepare(text,text,uuid,uuid,timestamptz) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
