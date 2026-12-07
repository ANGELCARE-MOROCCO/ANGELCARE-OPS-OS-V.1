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
NOTIFY pgrst,'reload schema';
COMMIT;
