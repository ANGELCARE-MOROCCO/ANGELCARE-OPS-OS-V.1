BEGIN;
-- R7 campaign preparation authority. This migration does not start a dispatcher.
ALTER TABLE public.ac_ec_r7_memberships ADD COLUMN IF NOT EXISTS tracking_allowed boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS public.ac_ec_r7_campaign_templates (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), world_id text NOT NULL REFERENCES public.ac_ec_r7_worlds(id),
 name text NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 160), locale text NOT NULL CHECK(locale IN ('fr','en','ar')),
 revision integer NOT NULL CHECK(revision>0), subject text NOT NULL CHECK(length(trim(subject)) BETWEEN 1 AND 180 AND subject !~ '[[:cntrl:]]'),
 body_text text NOT NULL CHECK(length(trim(body_text)) BETWEEN 1 AND 50000),
 actor text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(world_id,id), UNIQUE(world_id,name,locale,revision), CHECK(world_id<>'jobkix' OR locale='en')
);
CREATE TABLE IF NOT EXISTS public.ac_ec_r7_campaigns (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),world_id text NOT NULL REFERENCES public.ac_ec_r7_worlds(id),
 name text NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 160),
 resource_id uuid NOT NULL, template_id uuid NOT NULL,
 scheduled_at timestamptz, state text NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','scheduled','paused','cancelled','completed')),
 actor text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(world_id,id),
 FOREIGN KEY(world_id,resource_id) REFERENCES public.ac_ec_r7_resources(world_id,id),
 FOREIGN KEY(world_id,template_id) REFERENCES public.ac_ec_r7_campaign_templates(world_id,id)
);
CREATE TABLE IF NOT EXISTS public.ac_ec_r7_deliveries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),world_id text NOT NULL,campaign_id uuid NOT NULL,contact_id uuid NOT NULL,
 state text NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','processing','retry_wait','provider_accepted','delivery_unknown','failed','cancelled')),
 available_at timestamptz NOT NULL,attempts integer NOT NULL DEFAULT 0,lease_token uuid,lease_until timestamptz,last_attempt_at timestamptz,
 provider_message_id text,error_code text,updated_at timestamptz NOT NULL DEFAULT now(),
 unsubscribe_token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),tracking_token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
 open_count bigint NOT NULL DEFAULT 0,first_open_at timestamptz,last_open_at timestamptz,
 UNIQUE(world_id,campaign_id,contact_id),
 FOREIGN KEY(world_id,campaign_id) REFERENCES public.ac_ec_r7_campaigns(world_id,id),
 FOREIGN KEY(world_id,contact_id) REFERENCES public.ac_ec_r7_memberships(world_id,contact_id)
);
CREATE INDEX IF NOT EXISTS ac_ec_r7_deliveries_ready ON public.ac_ec_r7_deliveries(available_at,id) WHERE state IN ('queued','retry_wait');
CREATE INDEX IF NOT EXISTS ac_ec_r7_deliveries_campaign ON public.ac_ec_r7_deliveries(world_id,campaign_id,state);
CREATE TABLE IF NOT EXISTS public.ac_ec_r7_suppressions (
 world_id text NOT NULL,contact_id uuid NOT NULL,reason text NOT NULL CHECK(reason IN ('unsubscribe','permanent_bounce','complaint','operator')),
 evidence_reference text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(world_id,contact_id),FOREIGN KEY(world_id,contact_id) REFERENCES public.ac_ec_r7_memberships(world_id,contact_id)
);
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['campaign_templates','campaigns','deliveries','suppressions'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY','ac_ec_r7_'||t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated','ac_ec_r7_'||t);
  EXECUTE format('GRANT SELECT ON public.%I TO service_role','ac_ec_r7_'||t);
 END LOOP;
END $$;
-- Permission evidence is explicit and is never granted merely by an import.
CREATE OR REPLACE FUNCTION public.ac_ec_r7_consent(p_world text,p_actor text,p_contact uuid,p_state text,p_evidence text,p_tracking boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 IF p_state NOT IN ('opt_in','opt_out') OR nullif(trim(p_evidence),'') IS NULL OR length(p_evidence)>500 THEN RAISE EXCEPTION 'CONSENT_EVIDENCE_REQUIRED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ac_ec_r7'),hashtext(p_world));
 IF p_state='opt_in' AND EXISTS(SELECT 1 FROM public.ac_ec_r7_suppressions WHERE world_id=p_world AND contact_id=p_contact) THEN RAISE EXCEPTION 'SUPPRESSION_REVIEW_REQUIRED'; END IF;
 UPDATE public.ac_ec_r7_memberships SET marketing_state=p_state,consent_reference=p_evidence,tracking_allowed=(p_state='opt_in' AND coalesce(p_tracking,false)) WHERE world_id=p_world AND contact_id=p_contact;
 IF NOT FOUND THEN RAISE EXCEPTION 'CONTACT_NOT_FOUND'; END IF;
 INSERT INTO public.ac_ec_r7_audit(world_id,actor,operation,resource_id) VALUES(p_world,p_actor,'consent_'||p_state,p_contact);
 RETURN true;
END $$;
CREATE OR REPLACE FUNCTION public.ac_ec_r7_template(p_world text,p_actor text,p_name text,p_locale text,p_subject text,p_body text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE v_id uuid; v_revision integer;
BEGIN
 IF p_world='jobkix' THEN p_locale:='en'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ac_ec_r7'),hashtext(p_world));
 SELECT coalesce(max(revision),0)+1 INTO v_revision FROM public.ac_ec_r7_campaign_templates WHERE world_id=p_world AND name=trim(p_name) AND locale=p_locale;
 INSERT INTO public.ac_ec_r7_campaign_templates(world_id,name,locale,revision,subject,body_text,actor) VALUES(p_world,trim(p_name),p_locale,v_revision,trim(p_subject),p_body,p_actor) RETURNING id INTO v_id;
 INSERT INTO public.ac_ec_r7_audit(world_id,actor,operation,resource_id) VALUES(p_world,p_actor,'template_version',v_id);
 RETURN v_id;
END $$;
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
  UPDATE public.ac_ec_r7_campaigns SET name=trim(p_name),resource_id=p_resource,template_id=p_template,scheduled_at=p_at,updated_at=now() WHERE world_id=p_world AND id=p_id AND state='draft' RETURNING id INTO v_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'CAMPAIGN_NOT_EDITABLE'; END IF;
 END IF;
 INSERT INTO public.ac_ec_r7_audit(world_id,actor,operation,resource_id) VALUES(p_world,p_actor,'campaign_draft',v_id);
 RETURN v_id;
END $$;
-- Schedule freezes a deduplicated audience and immutable template revision.
-- A single language version targets only members with that resolved language.
CREATE OR REPLACE FUNCTION public.ac_ec_r7_campaign_action(p_world text,p_actor text,p_id uuid,p_op text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE c public.ac_ec_r7_campaigns%ROWTYPE; v_count integer;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('ac_ec_r7'),hashtext(p_world));
 SELECT * INTO c FROM public.ac_ec_r7_campaigns WHERE world_id=p_world AND id=p_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'CAMPAIGN_NOT_FOUND'; END IF;
 IF p_op='schedule' AND c.state='draft' THEN
  IF c.scheduled_at IS NULL THEN RAISE EXCEPTION 'SCHEDULE_REQUIRED'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_resources WHERE world_id=p_world AND id=c.resource_id AND archived_at IS NULL) THEN RAISE EXCEPTION 'INVALID_AUDIENCE'; END IF;
  INSERT INTO public.ac_ec_r7_deliveries(world_id,campaign_id,contact_id,available_at)
  SELECT p_world,p_id,m.contact_id,greatest(c.scheduled_at,now())
  FROM public.ac_ec_r7_file_memberships f JOIN public.ac_ec_r7_memberships m ON m.world_id=f.world_id AND m.contact_id=f.contact_id
  JOIN public.ac_ec_r7_campaign_templates t ON t.world_id=p_world AND t.id=c.template_id
  WHERE f.world_id=p_world AND f.resource_id=c.resource_id AND m.marketing_state='opt_in' AND nullif(trim(m.consent_reference),'') IS NOT NULL
   AND coalesce(m.locale,(SELECT default_locale FROM public.ac_ec_r7_worlds WHERE id=p_world))=t.locale
   AND NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_suppressions s WHERE s.world_id=m.world_id AND s.contact_id=m.contact_id);
  GET DIAGNOSTICS v_count=ROW_COUNT;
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
-- Conservative one-job lease: unknown acknowledgement is never blindly retried.
-- The dispatcher is separately disabled until native sender/capacity acceptance.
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
 WHERE d.state IN ('queued','retry_wait') AND (NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_memberships m WHERE m.world_id=d.world_id AND m.contact_id=d.contact_id AND m.marketing_state='opt_in' AND nullif(trim(m.consent_reference),'') IS NOT NULL) OR EXISTS(SELECT 1 FROM public.ac_ec_r7_suppressions s WHERE s.world_id=d.world_id AND s.contact_id=d.contact_id));
 SELECT d.* INTO j FROM public.ac_ec_r7_deliveries d JOIN public.ac_ec_r7_campaigns c ON c.world_id=d.world_id AND c.id=d.campaign_id WHERE c.state='scheduled' AND d.state IN ('queued','retry_wait') AND d.available_at<=now() AND d.attempts<3 ORDER BY d.available_at,d.id FOR UPDATE OF d SKIP LOCKED LIMIT 1;
 IF NOT FOUND THEN RETURN NULL; END IF;
 UPDATE public.ac_ec_r7_deliveries SET state='processing',attempts=attempts+1,last_attempt_at=now(),lease_token=gen_random_uuid(),lease_until=now()+interval '5 minutes',updated_at=now() WHERE id=j.id RETURNING * INTO j;
 SELECT jsonb_build_object('id',j.id,'lease',j.lease_token,'world',j.world_id,'email',a.email,'subject',t.subject,'body',t.body_text,'locale',t.locale,'tracking',m.tracking_allowed,'trackingToken',j.tracking_token,'unsubscribeToken',j.unsubscribe_token) INTO result
 FROM public.ac_ec_r7_campaigns c JOIN public.ac_ec_r7_campaign_templates t ON t.world_id=c.world_id AND t.id=c.template_id JOIN public.ac_ec_r7_memberships m ON m.world_id=c.world_id AND m.contact_id=j.contact_id JOIN public.ac_ec_r7_contacts a ON a.id=m.contact_id WHERE c.world_id=j.world_id AND c.id=j.campaign_id;
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.ac_ec_r7_campaign_recheck(p_id uuid,p_lease uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT EXISTS(SELECT 1 FROM public.ac_ec_r7_deliveries d JOIN public.ac_ec_r7_campaigns c ON c.world_id=d.world_id AND c.id=d.campaign_id JOIN public.ac_ec_r7_memberships m ON m.world_id=d.world_id AND m.contact_id=d.contact_id WHERE d.id=p_id AND d.lease_token=p_lease AND d.state='processing' AND d.lease_until>now() AND c.state='scheduled' AND m.marketing_state='opt_in' AND nullif(trim(m.consent_reference),'') IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_suppressions s WHERE s.world_id=d.world_id AND s.contact_id=d.contact_id));
$$;
CREATE OR REPLACE FUNCTION public.ac_ec_r7_campaign_finish(p_id uuid,p_lease uuid,p_state text,p_code text,p_message text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 IF p_state NOT IN ('provider_accepted','retry_wait','failed','delivery_unknown','cancelled','not_sent') THEN RAISE EXCEPTION 'DELIVERY_STATE_INVALID'; END IF;
 UPDATE public.ac_ec_r7_deliveries d SET state=CASE WHEN p_state='not_sent' THEN CASE WHEN EXISTS(SELECT 1 FROM public.ac_ec_r7_campaigns c WHERE c.id=d.campaign_id AND c.state='cancelled') THEN 'cancelled' ELSE 'queued' END WHEN p_state='retry_wait' AND attempts>=3 THEN 'failed' ELSE p_state END,attempts=CASE WHEN p_state='not_sent' THEN greatest(0,attempts-1) ELSE attempts END,error_code=left(p_code,100),provider_message_id=left(p_message,255),available_at=now()+interval '10 minutes',lease_token=NULL,lease_until=NULL,updated_at=now() WHERE id=p_id AND lease_token=p_lease AND state='processing';
 RETURN FOUND;
END $$;
CREATE OR REPLACE FUNCTION public.ac_ec_r7_open(p_token uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 UPDATE public.ac_ec_r7_deliveries d SET open_count=d.open_count+1,first_open_at=coalesce(d.first_open_at,now()),last_open_at=now()
 WHERE d.tracking_token=p_token AND d.state='provider_accepted' AND EXISTS(SELECT 1 FROM public.ac_ec_r7_memberships m WHERE m.world_id=d.world_id AND m.contact_id=d.contact_id AND m.tracking_allowed);
$$;
CREATE OR REPLACE FUNCTION public.ac_ec_r7_unsubscribe(p_token uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE d public.ac_ec_r7_deliveries%ROWTYPE;
BEGIN
 SELECT * INTO d FROM public.ac_ec_r7_deliveries WHERE unsubscribe_token=p_token;
 IF NOT FOUND THEN RETURN; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ac_ec_r7'),hashtext(d.world_id));
 UPDATE public.ac_ec_r7_memberships SET marketing_state='opt_out',tracking_allowed=false WHERE world_id=d.world_id AND contact_id=d.contact_id;
 INSERT INTO public.ac_ec_r7_suppressions(world_id,contact_id,reason,evidence_reference) VALUES(d.world_id,d.contact_id,'unsubscribe',d.id::text) ON CONFLICT(world_id,contact_id) DO NOTHING;
END $$;
REVOKE ALL ON FUNCTION public.ac_ec_r7_consent(text,text,uuid,text,text,boolean),public.ac_ec_r7_template(text,text,text,text,text,text),public.ac_ec_r7_campaign_prepare(text,text,uuid,text,uuid,uuid,timestamptz),public.ac_ec_r7_campaign_action(text,text,uuid,text),public.ac_ec_r7_campaign_claim(integer),public.ac_ec_r7_campaign_recheck(uuid,uuid),public.ac_ec_r7_campaign_finish(uuid,uuid,text,text,text),public.ac_ec_r7_open(uuid),public.ac_ec_r7_unsubscribe(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_ec_r7_consent(text,text,uuid,text,text,boolean),public.ac_ec_r7_template(text,text,text,text,text,text),public.ac_ec_r7_campaign_prepare(text,text,uuid,text,uuid,uuid,timestamptz),public.ac_ec_r7_campaign_action(text,text,uuid,text),public.ac_ec_r7_campaign_claim(integer),public.ac_ec_r7_campaign_recheck(uuid,uuid),public.ac_ec_r7_campaign_finish(uuid,uuid,text,text,text),public.ac_ec_r7_open(uuid),public.ac_ec_r7_unsubscribe(uuid) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
