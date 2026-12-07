BEGIN;
DO $fn$
DECLARE h uuid:=gen_random_uuid(); sub uuid; other_sub uuid; c uuid; t uuid; delivery uuid; tok uuid; result jsonb; addr text:=gen_random_uuid()::text||'@example.invalid'; n integer; j uuid; account uuid; user_id uuid:=gen_random_uuid(); inquiry uuid;
BEGIN
 INSERT INTO public.ac_kidflix_documents_subscriptions(home_id,email,locale,status) VALUES(h,addr,'fr','subscribed') RETURNING id INTO sub;
 INSERT INTO public.ac_kidflix_documents_subscriptions(home_id,email,locale,status) VALUES(h,'optout@example.invalid','fr','unsubscribed') RETURNING id INTO other_sub;
 t:=public.ac_ec_r7_template_html('kidflix','r7-ci','CI '||gen_random_uuid()::text,'fr','Fixture','Test','<p>Test</p>');
 c:=public.ac_ec_r7_newsletter_prepare('r7-ci','Fixture newsletter',h,t,now()+interval '1 day');
 result:=public.ac_ec_r7_campaign_action('kidflix','r7-ci',c,'schedule');
 IF (result->>'eligible')::int<>1 THEN RAISE EXCEPTION 'NATIVE_AUDIENCE'; END IF;
 SELECT id,unsubscribe_token INTO delivery,tok FROM public.ac_ec_r7_deliveries WHERE campaign_id=c AND source_subscription_id=sub;
 IF delivery IS NULL OR NOT public.ac_ec_r7_newsletter_eligible(delivery) THEN RAISE EXCEPTION 'NEWSLETTER_ELIGIBILITY'; END IF;
 IF EXISTS(SELECT 1 FROM public.ac_ec_r7_memberships m JOIN public.ac_ec_r7_contacts a ON a.id=m.contact_id WHERE a.email=addr AND m.world_id='kidflix' AND m.marketing_state='opt_in') THEN RAISE EXCEPTION 'WRONG_CONSENT_SCOPE'; END IF;
 PERFORM public.ac_ec_r7_unsubscribe(tok);
 IF public.ac_ec_r7_newsletter_eligible(delivery) OR NOT EXISTS(SELECT 1 FROM public.ac_kidflix_documents_subscriptions WHERE id=sub AND status='unsubscribed') THEN RAISE EXCEPTION 'NATIVE_UNSUBSCRIBE'; END IF;
 INSERT INTO public.angelcare_marketplace_public_inquiries(public_reference,source_route,locale,email,consent_granted_at) VALUES('CI-INQUIRY','/angelcare-marketplace/fr/sanila/contact','fr',addr,now()) RETURNING id INTO inquiry;
 IF NOT EXISTS(SELECT 1 FROM public.angelcare360_operator_email_messages WHERE related_entity_id=inquiry AND status='queued' AND mailbox_email='it.support@angelcarehub.ma') THEN RAISE EXCEPTION 'SANILA_CAPTURE'; END IF;
 INSERT INTO public.angelcare_marketplace_customer_accounts(auth_user_id,public_reference,status,email_verified_at,display_name) VALUES(user_id,'CI-ACCOUNT','active',now(),'Fixture') RETURNING id INTO account;
 INSERT INTO public.angelcare_marketplace_journeys(owner_user_id,customer_account_id,journey_type,status,public_reference,scheduled_start_at) VALUES(user_id,account,'family_booking','scheduled','CI-JOURNEY',now()+interval '2 days') RETURNING id INTO j;
 UPDATE public.angelcare_marketplace_journeys SET status='in_progress' WHERE id=j;
 UPDATE public.angelcare_marketplace_journeys SET status='completed' WHERE id=j;
 UPDATE public.angelcare_marketplace_customer_accounts SET display_name='Updated' WHERE id=account;
 SELECT count(*) INTO n FROM public.ac_customer_mail_r2 WHERE customer_id=account AND event_type IN ('welcome','booking_confirmed','service_started','service_completed','profile_updated');
 IF n<>5 THEN RAISE EXCEPTION 'LIFECYCLE_CAPTURE %',n; END IF;
 RAISE NOTICE 'R7_NATIVE_INQUIRY_NEWSLETTER_LIFECYCLE=PASS';
END $fn$;
ROLLBACK;
