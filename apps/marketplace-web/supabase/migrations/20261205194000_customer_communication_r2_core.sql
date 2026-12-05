BEGIN;
CREATE TABLE IF NOT EXISTS public.ac_customer_mail_r2 (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 event_key text NOT NULL UNIQUE, event_type text NOT NULL,
 customer_id uuid NOT NULL REFERENCES public.angelcare_marketplace_customer_accounts(id) ON DELETE CASCADE,
 context jsonb NOT NULL, state text NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','processing','retry_wait','provider_accepted','failed','delivery_unknown','cancelled')),
 available_at timestamptz NOT NULL DEFAULT now(), lease_token uuid, lease_until timestamptz,
 attempts integer NOT NULL DEFAULT 0, error_code text, provider_message_id text,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ac_customer_mail_r2 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ac_customer_mail_r2 FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.ac_customer_mail_r2 TO service_role;
CREATE INDEX IF NOT EXISTS ac_customer_mail_r2_ready ON public.ac_customer_mail_r2(available_at,created_at) WHERE state IN ('queued','retry_wait');
CREATE INDEX IF NOT EXISTS ac_customer_mail_r2_lease ON public.ac_customer_mail_r2(lease_until) WHERE state='processing';
CREATE INDEX IF NOT EXISTS ac_customer_mail_r2_customer ON public.ac_customer_mail_r2(customer_id,created_at DESC);
CREATE OR REPLACE FUNCTION public.ac_customer_mail_enqueue_r2(k text,e text,c uuid,p jsonb)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 INSERT INTO public.ac_customer_mail_r2(event_key,event_type,customer_id,context)
 SELECT k,e,c,p WHERE c IS NOT NULL
 ON CONFLICT(event_key) DO NOTHING;
$$;
CREATE OR REPLACE FUNCTION public.ac_customer_mail_capture_r2()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE e text; c uuid; p jsonb; s text; typ text; currency_code text; old_status text;
BEGIN
 IF TG_OP='UPDATE' THEN old_status:=OLD.status; END IF;
 IF TG_TABLE_NAME='angelcare_marketplace_customer_accounts' THEN
  IF NEW.status='active' AND NEW.email_verified_at IS NOT NULL AND (TG_OP='INSERT' OR OLD.email_verified_at IS NULL OR old_status IS DISTINCT FROM NEW.status) THEN
   PERFORM public.ac_customer_mail_enqueue_r2('welcome:'||NEW.id,'welcome',NEW.id,jsonb_build_object('state','verified'));
  END IF;
  RETURN NEW;
 END IF;
 IF TG_OP='UPDATE' AND old_status IS NOT DISTINCT FROM NEW.status THEN RETURN NEW; END IF;
 IF TG_TABLE_NAME='angelcare_marketplace_journeys' THEN
  SELECT id INTO c FROM public.angelcare_marketplace_customer_accounts WHERE auth_user_id=NEW.owner_user_id;
  typ:=NEW.journey_type; s:=NEW.status;
  IF s='registered' THEN e:=CASE WHEN typ IN ('product_order','kit_order') THEN 'order_received' WHEN typ='family_booking' THEN 'booking_received' WHEN typ='recurring_service' THEN 'recurring_received' WHEN typ='academy_enrollment' THEN 'enrollment_received' WHEN typ='b2b_quotation' THEN 'project_received' END;
  ELSIF s='in_preparation' AND typ IN ('product_order','kit_order') THEN e:='order_preparing';
  ELSIF s='cancelled' AND typ IN ('family_booking','recurring_service') THEN e:='booking_cancelled'; END IF;
  p:=jsonb_build_object('state',s,'reference',NEW.public_reference,'journeyId',NEW.id);
 ELSIF TG_TABLE_NAME='angelcare_marketplace_payment_intents' THEN
  c:=NEW.customer_account_id;s:=NEW.status;
  currency_code:=CASE WHEN lower(trim(NEW.currency_label)) IN ('dh','dhs','mad') THEN 'MAD' WHEN upper(trim(NEW.currency_label)) ~ '^[A-Z]{3}$' THEN upper(trim(NEW.currency_label)) END;
  IF s='pending' THEN e:='payment_pending';p:=jsonb_build_object('state',s,'reference',NEW.public_reference,'amount',NEW.expected_amount,'currency',currency_code);
  ELSIF s='captured' AND NEW.captured_amount>0 AND currency_code IS NOT NULL AND NEW.provider_reference IS NOT NULL THEN e:='payment_received';p:=jsonb_build_object('state',s,'reference',NEW.public_reference,'amount',NEW.captured_amount,'currency',currency_code,'evidenceReference',NEW.provider_reference); END IF;
 END IF;
 IF e IS NOT NULL AND c IS NOT NULL THEN PERFORM public.ac_customer_mail_enqueue_r2(TG_TABLE_NAME||':'||NEW.id||':'||e,e,c,p); END IF;
 RETURN NEW;
END;$$;
DROP TRIGGER IF EXISTS ac_customer_mail_r2 ON public.angelcare_marketplace_customer_accounts;
CREATE TRIGGER ac_customer_mail_r2 AFTER INSERT OR UPDATE ON public.angelcare_marketplace_customer_accounts FOR EACH ROW EXECUTE FUNCTION public.ac_customer_mail_capture_r2();
DROP TRIGGER IF EXISTS ac_customer_mail_r2 ON public.angelcare_marketplace_journeys;
CREATE TRIGGER ac_customer_mail_r2 AFTER INSERT OR UPDATE OF status ON public.angelcare_marketplace_journeys FOR EACH ROW EXECUTE FUNCTION public.ac_customer_mail_capture_r2();
DROP TRIGGER IF EXISTS ac_customer_mail_r2 ON public.angelcare_marketplace_payment_intents;
CREATE TRIGGER ac_customer_mail_r2 AFTER INSERT OR UPDATE OF status ON public.angelcare_marketplace_payment_intents FOR EACH ROW EXECUTE FUNCTION public.ac_customer_mail_capture_r2();
CREATE OR REPLACE FUNCTION public.ac_customer_mail_claim_r2()
RETURNS SETOF public.ac_customer_mail_r2 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 UPDATE public.ac_customer_mail_r2 SET state='delivery_unknown',error_code='LEASE_EXPIRED',updated_at=now() WHERE state='processing' AND lease_until<now();
 RETURN QUERY WITH candidate AS (
 SELECT id FROM public.ac_customer_mail_r2 WHERE state IN ('queued','retry_wait') AND available_at<=now() ORDER BY available_at,created_at LIMIT 1 FOR UPDATE SKIP LOCKED
 ) UPDATE public.ac_customer_mail_r2 q SET state='processing',lease_token=gen_random_uuid(),lease_until=now()+interval '5 minutes',attempts=q.attempts+1,updated_at=now()
 FROM candidate WHERE q.id=candidate.id RETURNING q.*;
END;$$;
CREATE OR REPLACE FUNCTION public.ac_customer_mail_finish_r2(p_id uuid,p_lease uuid,p_state text,p_code text,p_message_id text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE n integer;
BEGIN
 IF p_state NOT IN ('retry_wait','failed','delivery_unknown','provider_accepted','cancelled') THEN RAISE EXCEPTION 'Invalid delivery state';END IF;
 UPDATE public.ac_customer_mail_r2 SET state=CASE WHEN p_state='retry_wait' AND attempts>=6 THEN 'failed' ELSE p_state END,
 error_code=p_code,provider_message_id=p_message_id,available_at=now()+make_interval(secs=>least(1800,30*power(2,least(attempts,6))::integer)+floor(random()*15)::integer),lease_token=NULL,lease_until=NULL,updated_at=now()
 WHERE id=p_id AND state='processing' AND lease_token=p_lease;
 GET DIAGNOSTICS n=ROW_COUNT; RETURN n=1;
END;$$;
REVOKE ALL ON FUNCTION public.ac_customer_mail_enqueue_r2(text,text,uuid,jsonb),public.ac_customer_mail_capture_r2(),public.ac_customer_mail_claim_r2(),public.ac_customer_mail_finish_r2(uuid,uuid,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_customer_mail_claim_r2(),public.ac_customer_mail_finish_r2(uuid,uuid,text,text,text) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
