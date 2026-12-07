BEGIN;
-- Expand actual persisted Marketplace lifecycle transitions. No historical replay.
CREATE OR REPLACE FUNCTION public.ac_customer_mail_capture_r2()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE e text; c uuid; p jsonb; s text; typ text; currency_code text; old_status text;
BEGIN
 IF TG_OP='UPDATE' THEN old_status:=OLD.status; END IF;
 IF TG_TABLE_NAME='angelcare_marketplace_customer_accounts' THEN
  IF NEW.status='active' AND NEW.email_verified_at IS NOT NULL AND (TG_OP='INSERT' OR OLD.email_verified_at IS NULL OR old_status IS DISTINCT FROM NEW.status) THEN
   PERFORM public.ac_customer_mail_enqueue_r2('welcome:'||NEW.id,'welcome',NEW.id,jsonb_build_object('state','verified'));
  END IF;
  IF TG_OP='UPDATE' AND NEW.status='active' AND NEW.email_verified_at IS NOT NULL AND (OLD.display_name IS DISTINCT FROM NEW.display_name OR OLD.phone IS DISTINCT FROM NEW.phone) THEN
   PERFORM public.ac_customer_mail_enqueue_r2('profile:'||NEW.id||':'||txid_current(),'profile_updated',NEW.id,jsonb_build_object('state','profile_updated','reference',NEW.public_reference));
  END IF;
  RETURN NEW;
 END IF;
 IF TG_TABLE_NAME='angelcare_marketplace_journeys' THEN
  IF TG_OP='UPDATE' AND old_status IS NOT DISTINCT FROM NEW.status AND OLD.owner_user_id IS NOT DISTINCT FROM NEW.owner_user_id AND OLD.customer_account_id IS NOT DISTINCT FROM NEW.customer_account_id AND OLD.scheduled_start_at IS NOT DISTINCT FROM NEW.scheduled_start_at THEN RETURN NEW; END IF;
  SELECT id INTO c FROM public.angelcare_marketplace_customer_accounts WHERE (NEW.customer_account_id IS NOT NULL AND id=NEW.customer_account_id AND (NEW.owner_user_id IS NULL OR auth_user_id=NEW.owner_user_id)) OR (NEW.customer_account_id IS NULL AND auth_user_id=NEW.owner_user_id) LIMIT 1;
  typ:=NEW.journey_type; s:=NEW.status;
  IF s='registered' THEN e:=CASE WHEN typ IN ('product_order','kit_order') THEN 'order_received' WHEN typ='family_booking' THEN 'booking_received' WHEN typ='recurring_service' THEN 'recurring_received' WHEN typ='academy_enrollment' THEN 'enrollment_received' WHEN typ='b2b_quotation' THEN 'project_received' END;
  ELSIF s='in_preparation' AND typ IN ('product_order','kit_order') THEN e:='order_preparing';
  ELSIF s='cancelled' AND typ IN ('family_booking','recurring_service') THEN e:='booking_cancelled';
  ELSIF s='cancelled' AND typ IN ('product_order','kit_order') THEN e:='order_cancelled';
  ELSIF s='in_progress' AND typ IN ('family_booking','recurring_service') THEN e:='service_started';
  ELSIF s='completed' AND typ IN ('family_booking','recurring_service') THEN e:='service_completed';
  ELSIF s='scheduled' AND typ='family_booking' AND NEW.scheduled_start_at IS NOT NULL THEN e:='booking_confirmed';
  ELSIF s='scheduled' AND typ='recurring_service' AND NEW.scheduled_start_at IS NOT NULL THEN e:='recurring_schedule';
  END IF;
  p:=jsonb_build_object('state',CASE WHEN e IN ('order_cancelled','service_started','service_completed') THEN e ELSE s END,'reference',NEW.public_reference,'journeyId',NEW.id);
  IF e IN ('booking_confirmed','recurring_schedule') THEN
   p:=p||jsonb_build_object('evidenceReference',NEW.id::text,'scheduledAt',NEW.scheduled_start_at,'timeZone','Africa/Casablanca');
  END IF;
 ELSIF TG_TABLE_NAME='angelcare_marketplace_payment_intents' THEN
  IF TG_OP='UPDATE' AND old_status IS NOT DISTINCT FROM NEW.status THEN RETURN NEW; END IF;
  c:=NEW.customer_account_id;s:=NEW.status;
  currency_code:=CASE WHEN lower(trim(NEW.currency_label)) IN ('dh','dhs','mad') THEN 'MAD' WHEN upper(trim(NEW.currency_label)) ~ '^[A-Z]{3}$' THEN upper(trim(NEW.currency_label)) END;
  IF s='pending' THEN e:='payment_pending';p:=jsonb_build_object('state',s,'reference',NEW.public_reference);
   IF currency_code IS NOT NULL THEN p:=p||jsonb_build_object('amount',NEW.expected_amount,'currency',currency_code); END IF;
  ELSIF s='captured' AND NEW.captured_amount>0 AND currency_code IS NOT NULL AND nullif(trim(NEW.provider_reference),'') IS NOT NULL THEN e:='payment_received';p:=jsonb_build_object('state',s,'reference',NEW.public_reference,'amount',NEW.captured_amount,'currency',currency_code,'evidenceReference',NEW.provider_reference);
  ELSIF s='failed' THEN e:='payment_failed';p:=jsonb_build_object('state',e,'reference',NEW.public_reference); END IF;
 ELSIF TG_TABLE_NAME='angelcare_marketplace_payment_refunds' THEN
  IF TG_OP='UPDATE' AND old_status IS NOT DISTINCT FROM NEW.status THEN RETURN NEW; END IF;
  SELECT customer_account_id,CASE WHEN lower(trim(currency_label)) IN ('dh','dhs','mad') THEN 'MAD' WHEN upper(trim(currency_label)) ~ '^[A-Z]{3}$' THEN upper(trim(currency_label)) END INTO c,currency_code FROM public.angelcare_marketplace_payment_intents WHERE id=NEW.payment_intent_id;
  IF NEW.status='processing' THEN e:='refund_started';p:=jsonb_build_object('state',e,'reference',NEW.public_reference);
  ELSIF NEW.status='completed' AND NEW.completed_at IS NOT NULL AND NEW.external_refund_amount>0 AND currency_code IS NOT NULL AND nullif(trim(NEW.provider_reference),'') IS NOT NULL THEN e:='refund_recorded';p:=jsonb_build_object('state','processed','reference',NEW.public_reference,'amount',NEW.external_refund_amount,'currency',currency_code,'evidenceReference',NEW.provider_reference); END IF;
 END IF;
 IF e IS NOT NULL AND c IS NOT NULL THEN PERFORM public.ac_customer_mail_enqueue_r2(TG_TABLE_NAME||':'||NEW.id||':'||e,e,c,p); END IF;
 RETURN NEW;
EXCEPTION WHEN OTHERS THEN
 BEGIN
 INSERT INTO public.ac_ec_r7_heartbeats(world_id,lane,state,diagnostic) VALUES('angelcare','customer_event_capture','degraded','CAPTURE_'||SQLSTATE) ON CONFLICT(world_id,lane) DO UPDATE SET state=excluded.state,diagnostic=excluded.diagnostic,observed_at=now();
 EXCEPTION WHEN OTHERS THEN NULL; END;
 RETURN NEW;
END;$$;


CREATE OR REPLACE FUNCTION public.ac_customer_wallet_mail_capture_r6()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE c uuid; currency_code text; e text;
BEGIN
 SELECT customer_account_id,CASE WHEN lower(trim(currency_label)) IN ('dh','dhs','mad') THEN 'MAD' WHEN upper(trim(currency_label)) ~ '^[A-Z]{3}$' THEN upper(trim(currency_label)) END INTO c,currency_code
 FROM public.angelcare_marketplace_wallet_accounts WHERE id=NEW.wallet_account_id;
 IF c IS NULL OR currency_code IS NULL THEN RETURN NEW; END IF;
 e:=CASE WHEN NEW.direction='credit' THEN 'wallet_credit' WHEN NEW.direction='debit' THEN 'wallet_debit' END;
 IF e IS NOT NULL THEN
  PERFORM public.ac_customer_mail_enqueue_r2('wallet-ledger:'||NEW.id||':'||e,e,c,jsonb_build_object('state',CASE WHEN e='wallet_credit' THEN 'posted' ELSE e END,'reference',NEW.public_reference,'amount',NEW.amount,'currency',currency_code,'evidenceReference',NEW.id::text));
 END IF;
 RETURN NEW;
EXCEPTION WHEN OTHERS THEN
 BEGIN
 INSERT INTO public.ac_ec_r7_heartbeats(world_id,lane,state,diagnostic) VALUES('angelcare','wallet_event_capture','degraded','CAPTURE_'||SQLSTATE) ON CONFLICT(world_id,lane) DO UPDATE SET state=excluded.state,diagnostic=excluded.diagnostic,observed_at=now();
 EXCEPTION WHEN OTHERS THEN NULL; END;
 RETURN NEW;
END;$$;


CREATE OR REPLACE FUNCTION public.ac_ec_r7_customer_event_capture()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
DECLARE c uuid; e text; ref text; p jsonb;
BEGIN
 IF TG_TABLE_NAME='angelcare_marketplace_customer_notification_preferences' THEN
  IF TG_OP='UPDATE' AND (OLD.transactional_channels IS DISTINCT FROM NEW.transactional_channels OR OLD.marketing_channels IS DISTINCT FROM NEW.marketing_channels OR OLD.preferred_locale IS DISTINCT FROM NEW.preferred_locale OR OLD.quiet_hours IS DISTINCT FROM NEW.quiet_hours) THEN
   c:=NEW.customer_account_id;e:='preferences_updated';ref:=NEW.id::text;
  END IF;
 ELSIF TG_TABLE_NAME='angelcare_marketplace_academy_enrollments' THEN
  IF TG_OP='UPDATE' AND OLD.status IS NOT DISTINCT FROM NEW.status THEN RETURN NEW; END IF;
  SELECT id INTO c FROM public.angelcare_marketplace_customer_accounts WHERE auth_user_id=NEW.learner_user_id;
  IF NEW.status='enrolled' THEN e:='enrollment_confirmed';ELSIF NEW.status='completed' AND NEW.completed_at IS NOT NULL THEN e:='course_completed';END IF;
  ref:=NEW.id::text;
 ELSIF TG_TABLE_NAME='angelcare_marketplace_academy_certificates' THEN
  IF TG_OP='UPDATE' AND OLD.status IN ('issued','active') THEN RETURN NEW; END IF;
  IF NEW.status IN ('issued','active') AND NEW.issued_at IS NOT NULL THEN
   SELECT id INTO c FROM public.angelcare_marketplace_customer_accounts WHERE auth_user_id=NEW.learner_user_id;
   e:='certificate_ready';ref:=NEW.public_reference;
  END IF;
 ELSIF TG_TABLE_NAME='angelcare_marketplace_wallet_memberships' THEN
  IF TG_OP='UPDATE' AND (OLD.tier_key IS DISTINCT FROM NEW.tier_key OR OLD.status IS DISTINCT FROM NEW.status) THEN
   SELECT customer_account_id INTO c FROM public.angelcare_marketplace_wallet_accounts WHERE id=NEW.wallet_account_id;
   e:='loyalty_updated';ref:=NEW.id::text;
  END IF;
 END IF;
 IF c IS NOT NULL AND e IS NOT NULL THEN
  p:=jsonb_build_object('state',CASE WHEN e='enrollment_confirmed' THEN 'enrolled' ELSE e END,'reference',ref,'evidenceReference',NEW.id::text);
  PERFORM public.ac_customer_mail_enqueue_r2(TG_TABLE_NAME||':'||NEW.id||':'||e||CASE WHEN e IN ('preferences_updated','loyalty_updated') THEN ':'||txid_current()::text ELSE '' END,e,c,p);
 END IF;
 RETURN NEW;
EXCEPTION WHEN OTHERS THEN
 BEGIN
 INSERT INTO public.ac_ec_r7_heartbeats(world_id,lane,state,diagnostic) VALUES('angelcare','customer_event_capture','degraded','CAPTURE_'||SQLSTATE) ON CONFLICT(world_id,lane) DO UPDATE SET state=excluded.state,diagnostic=excluded.diagnostic,observed_at=now();
 EXCEPTION WHEN OTHERS THEN NULL; END;
 RETURN NEW;
END $fn$;
DO $fn$
DECLARE t text; ev text;
BEGIN
 IF to_regclass('public.ac_customer_mail_r2') IS NULL THEN RETURN; END IF;
 FOREACH t IN ARRAY ARRAY['angelcare_marketplace_customer_accounts','angelcare_marketplace_journeys','angelcare_marketplace_payment_intents','angelcare_marketplace_payment_refunds'] LOOP
  IF to_regclass('public.'||t) IS NOT NULL THEN
   EXECUTE format('DROP TRIGGER IF EXISTS ac_customer_mail_r2 ON public.%I',t);
   EXECUTE format('CREATE TRIGGER ac_customer_mail_r2 AFTER INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.ac_customer_mail_capture_r2()',t);
  END IF;
 END LOOP;
 IF to_regclass('public.angelcare_marketplace_wallet_ledger_entries') IS NOT NULL THEN
  DROP TRIGGER IF EXISTS ac_customer_wallet_mail_r6 ON public.angelcare_marketplace_wallet_ledger_entries;
  CREATE TRIGGER ac_customer_wallet_mail_r6 AFTER INSERT ON public.angelcare_marketplace_wallet_ledger_entries FOR EACH ROW EXECUTE FUNCTION public.ac_customer_wallet_mail_capture_r6();
 END IF;
 FOREACH t IN ARRAY ARRAY['angelcare_marketplace_customer_notification_preferences','angelcare_marketplace_academy_enrollments','angelcare_marketplace_academy_certificates','angelcare_marketplace_wallet_memberships'] LOOP
  IF to_regclass('public.'||t) IS NOT NULL THEN
   EXECUTE format('DROP TRIGGER IF EXISTS ac_ec_r7_customer_event ON public.%I',t);
   EXECUTE format('CREATE TRIGGER ac_ec_r7_customer_event AFTER INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.ac_ec_r7_customer_event_capture()',t);
  END IF;
 END LOOP;
END $fn$;
REVOKE ALL ON FUNCTION public.ac_customer_mail_capture_r2(),public.ac_customer_wallet_mail_capture_r6(),public.ac_ec_r7_customer_event_capture() FROM PUBLIC,anon,authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
