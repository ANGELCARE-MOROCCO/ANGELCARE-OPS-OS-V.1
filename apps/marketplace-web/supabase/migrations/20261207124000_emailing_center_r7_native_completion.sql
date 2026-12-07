BEGIN;
-- Apply after the eight R7 SQL files. No historical dispatch.
CREATE OR REPLACE FUNCTION public.ac_ec_r7_sanila_inquiry_capture()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
DECLARE l text; subj text; msg text;
BEGIN
 IF NEW.source_route !~ '^/angelcare-marketplace/(fr|en|ar)/sanila(/|$)' OR NEW.consent_granted_at IS NULL OR NEW.email IS NULL OR NEW.email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN RETURN NEW; END IF;
 l:=NEW.locale;
 subj:=CASE l WHEN 'ar' THEN 'SANILA · تم استلام طلبك' WHEN 'en' THEN 'SANILA · Your inquiry has been received' ELSE 'SANILA · Votre demande est reçue' END;
 msg:=CASE l WHEN 'ar' THEN 'تم تسجيل طلبك. مرجع الطلب: ' WHEN 'en' THEN 'Your inquiry has been recorded. Reference: ' ELSE 'Votre demande a été enregistrée. Référence : ' END||NEW.public_reference;
 INSERT INTO public.angelcare360_operator_email_messages(message_reference,direction,thread_key,mailbox_key,mailbox_email,subject,body_text,sender_email,recipient_emails,status,delivery_state,related_entity_type,related_entity_id,classification,metadata)
 VALUES('R7-INQUIRY-'||NEW.id,'outbound','R7-INQUIRY-'||NEW.id,'IT_SUPPORT','it.support@angelcarehub.ma',subj,msg,'it.support@angelcarehub.ma',jsonb_build_array(lower(trim(NEW.email))),'queued','queued','public_inquiry',NEW.id,'public_inquiry_ack',jsonb_build_object('locale',l,'source','r7_native_inquiry'))
 ON CONFLICT(message_reference) DO NOTHING;
 RETURN NEW;
EXCEPTION WHEN OTHERS THEN
 -- Preserve inquiry registration; record a sanitized diagnostic for reconciliation.
 INSERT INTO public.ac_ec_r7_heartbeats(world_id,lane,state,diagnostic) VALUES('sanila','public_inquiry','degraded','INQUIRY_CAPTURE_'||SQLSTATE)
 ON CONFLICT(world_id,lane) DO UPDATE SET state=excluded.state,diagnostic=excluded.diagnostic,observed_at=now();
 RETURN NEW;
END $fn$;
DO $fn$ BEGIN
 IF to_regclass('public.angelcare_marketplace_public_inquiries') IS NOT NULL AND to_regclass('public.angelcare360_operator_email_messages') IS NOT NULL THEN
  DROP TRIGGER IF EXISTS ac_ec_r7_sanila_inquiry ON public.angelcare_marketplace_public_inquiries;
  CREATE TRIGGER ac_ec_r7_sanila_inquiry AFTER INSERT ON public.angelcare_marketplace_public_inquiries FOR EACH ROW EXECUTE FUNCTION public.ac_ec_r7_sanila_inquiry_capture();
 END IF;
END $fn$;
REVOKE ALL ON FUNCTION public.ac_ec_r7_sanila_inquiry_capture() FROM PUBLIC,anon,authenticated;
-- Private, actor-owned editor recovery; never use drafts as send authority.
CREATE TABLE IF NOT EXISTS public.ac_ec_r7_editor_drafts(
 world_id text NOT NULL REFERENCES public.ac_ec_r7_worlds(id), actor text NOT NULL,
 payload jsonb NOT NULL CHECK(jsonb_typeof(payload)='object' AND octet_length(payload::text)<=250000),
 updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(world_id,actor)
);
ALTER TABLE public.ac_ec_r7_editor_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ac_ec_r7_editor_drafts FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.ac_ec_r7_editor_drafts TO service_role;
ALTER TABLE public.ac_ec_r7_campaign_templates ADD COLUMN IF NOT EXISTS body_html text CHECK(octet_length(body_html)<=250000);
CREATE TABLE IF NOT EXISTS public.ac_ec_r7_native_templates(
 event_key text NOT NULL,locale text NOT NULL CHECK(locale IN ('fr','en','ar')),revision integer NOT NULL,
 subject text NOT NULL CHECK(length(subject) BETWEEN 1 AND 180 AND subject !~ '[[:cntrl:]]'),
 body_html text NOT NULL CHECK(octet_length(body_html)<=250000),body_text text NOT NULL CHECK(octet_length(body_text)<=250000),
 actor text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(event_key,locale,revision)
);
ALTER TABLE public.ac_ec_r7_native_templates ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ac_ec_r7_native_templates FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.ac_ec_r7_native_templates TO service_role;
CREATE OR REPLACE FUNCTION public.ac_ec_r7_native_publish(p_event text,p_locale text,p_subject text,p_html text,p_text text,p_actor text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
DECLARE n integer;
BEGIN
 IF p_event !~ '^[a-z_]{1,80}$' OR strpos(p_html,'{{native_content}}')=0 OR strpos(p_text,'{{native_content}}')=0 THEN RAISE EXCEPTION 'INVALID_TEMPLATE'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ac_ec_r7_native_publish'),hashtext(p_event||':'||p_locale));
 SELECT coalesce(max(revision),0)+1 INTO n FROM public.ac_ec_r7_native_templates WHERE event_key=p_event AND locale=p_locale;
 INSERT INTO public.ac_ec_r7_native_templates(event_key,locale,revision,subject,body_html,body_text,actor) VALUES(p_event,p_locale,n,p_subject,p_html,p_text,p_actor);
 RETURN n;
END $fn$;
CREATE OR REPLACE FUNCTION public.ac_ec_r7_template_html(p_world text,p_actor text,p_name text,p_locale text,p_subject text,p_body text,p_html text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
DECLARE v_id uuid;
BEGIN
 v_id:=public.ac_ec_r7_template(p_world,p_actor,p_name,p_locale,p_subject,p_body);
 UPDATE public.ac_ec_r7_campaign_templates SET body_html=p_html WHERE id=v_id AND world_id=p_world;
 RETURN v_id;
END $fn$;
CREATE OR REPLACE FUNCTION public.ac_ec_r7_campaign_content(p_id uuid,p_lease uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
 SELECT jsonb_build_object('html',t.body_html) FROM public.ac_ec_r7_deliveries d JOIN public.ac_ec_r7_campaigns c ON c.world_id=d.world_id AND c.id=d.campaign_id JOIN public.ac_ec_r7_campaign_templates t ON t.world_id=c.world_id AND t.id=c.template_id
 WHERE d.id=p_id AND d.lease_token=p_lease AND d.state='processing' AND d.lease_until>now();
$fn$;
REVOKE ALL ON FUNCTION public.ac_ec_r7_native_publish(text,text,text,text,text,text),public.ac_ec_r7_template_html(text,text,text,text,text,text,text),public.ac_ec_r7_campaign_content(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_ec_r7_native_publish(text,text,text,text,text,text),public.ac_ec_r7_template_html(text,text,text,text,text,text,text),public.ac_ec_r7_campaign_content(uuid,uuid) TO service_role;
-- Project only inbound messages cryptographically-independent of a claimed world:
-- match the actual native provider reference AND known recipient, not mailbox alone.
CREATE OR REPLACE FUNCTION public.ac_ec_r7_sanila_inbound_sync()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
DECLARE n integer:=0;
BEGIN
 IF to_regclass('public.email_os_core_inbox') IS NULL OR to_regclass('public.angelcare360_operator_email_messages') IS NULL THEN RETURN NULL; END IF;
 IF NOT pg_try_advisory_xact_lock(hashtext('ac_ec_r7_sanila_inbound')) THEN RETURN 0; END IF;
 EXECUTE $q$
 WITH candidates AS (
 SELECT i.id,i.from_email,i.subject,i.created_at,i.raw,m.id AS parent_id,m.thread_key,m.provider_message_id,m.client_id,m.contact_id,m.tenant_id
 FROM public.email_os_core_inbox i
 JOIN LATERAL (
  SELECT m.* FROM public.angelcare360_operator_email_messages m
  WHERE m.direction='outbound' AND m.mailbox_email='it.support@angelcarehub.ma' AND m.provider_message_id IS NOT NULL
   AND btrim(m.provider_message_id,'<> ') = btrim(coalesce(i.raw->'headers'->>'in-reply-to',i.raw->'headers'->>'In-Reply-To',i.raw->>'inReplyTo',''),'<> ')
   AND EXISTS(SELECT 1 FROM jsonb_array_elements_text(m.recipient_emails) a(email) WHERE lower(trim(a.email))=lower(trim(i.from_email)))
  ORDER BY m.created_at DESC LIMIT 1
 )m ON true
 WHERE lower(coalesce(i.raw->>'mailboxEmail',''))='it.support@angelcarehub.ma'
 AND NOT EXISTS(SELECT 1 FROM public.angelcare360_operator_email_messages z WHERE z.message_reference='R7-INBOUND-'||i.id OR (nullif(i.raw->>'messageId','') IS NOT NULL AND z.direction='inbound' AND z.provider_message_id=i.raw->>'messageId'))
 ORDER BY i.created_at LIMIT 50
 ), inserted AS (
 INSERT INTO public.angelcare360_operator_email_messages(message_reference,direction,thread_key,mailbox_key,mailbox_email,provider_message_id,in_reply_to,subject,body_text,sender_email,recipient_emails,status,delivery_state,client_id,contact_id,tenant_id,classification,received_at,attachments,metadata)
 SELECT 'R7-INBOUND-'||c.id,'inbound',coalesce(c.thread_key,'R7-THREAD-'||c.parent_id),'IT_SUPPORT','it.support@angelcarehub.ma',nullif(c.raw->>'messageId',''),c.provider_message_id,left(coalesce(c.subject,'(Sans objet)'),300),left(coalesce(c.raw->>'text',''),100000),lower(trim(c.from_email)),jsonb_build_array('it.support@angelcarehub.ma'),'received','received',c.client_id,c.contact_id,c.tenant_id,'r7_native_reply',c.created_at,CASE WHEN jsonb_typeof(c.raw->'attachments')='array' THEN c.raw->'attachments' ELSE '[]'::jsonb END,jsonb_build_object('source','email_os_core','source_id',c.id)
 FROM candidates c ON CONFLICT(message_reference) DO NOTHING RETURNING id
 ) SELECT count(*) FROM inserted
 $q$ INTO n;
 RETURN n;
END $fn$;
REVOKE ALL ON FUNCTION public.ac_ec_r7_sanila_inbound_sync() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_ec_r7_sanila_inbound_sync() TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
