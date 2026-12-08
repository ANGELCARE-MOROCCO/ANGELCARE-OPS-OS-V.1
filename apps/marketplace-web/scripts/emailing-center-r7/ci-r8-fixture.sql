-- Disposable CI only: minimal native schema for R8 transaction tests.
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
CREATE SCHEMA auth;
CREATE SCHEMA angelcare_private;
CREATE TABLE angelcare_private.marketplace_auth_email_jobs(id uuid PRIMARY KEY,action text,recipient_slot text,payload jsonb,state text,lease_token uuid,attempts integer,last_error_code text,provider_message_id text,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now());
CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz,banned_until timestamptz,email_change text DEFAULT '');
CREATE TABLE public.angelcare_marketplace_customer_accounts(id uuid PRIMARY KEY,auth_user_id uuid,public_reference text,account_kind text DEFAULT 'family',status text,display_name text,email text,phone text,preferred_locale text,email_verified_at timestamptz,updated_at timestamptz DEFAULT now());
CREATE TABLE public.ac_customer_mail_r2(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),event_key text UNIQUE,event_type text,customer_id uuid,context jsonb,state text DEFAULT 'queued',available_at timestamptz DEFAULT now(),lease_token uuid,lease_until timestamptz,attempts integer DEFAULT 0,error_code text,provider_message_id text,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now());
CREATE FUNCTION public.ac_customer_mail_enqueue_r2(k text,e text,c uuid,p jsonb) RETURNS void LANGUAGE sql AS $$ INSERT INTO public.ac_customer_mail_r2(event_key,event_type,customer_id,context) VALUES(k,e,c,p) ON CONFLICT(event_key) DO NOTHING $$;
\i supabase/migrations/20261208011000_emailing_center_r8_customer_operations.sql
\i angelcare-marketplace/database/emailing-center-r8-verify.sql
BEGIN;
DO $$
DECLARE a uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); req uuid:=gen_random_uuid(); j jsonb; m uuid; lease uuid; auth_job uuid:=gen_random_uuid(); auth_lease uuid:=gen_random_uuid(); auth_req uuid:=gen_random_uuid(); change_req uuid:=gen_random_uuid();
BEGIN
 INSERT INTO auth.users(id,email,email_confirmed_at) VALUES(a,'test@example.invalid',now());
 INSERT INTO public.angelcare_marketplace_customer_accounts(id,auth_user_id,public_reference,status,display_name,email,preferred_locale,email_verified_at) VALUES(c,a,'AC-TEST','active','Test','test@example.invalid','fr',now());
 j:=public.ac_ec_r8_resolve('angelcare','test@example.invalid',0);
 IF j->>'total'<>'1' THEN RAISE EXCEPTION 'R8_RESOLVE_FAILURE'; END IF;
 j:=public.ac_ec_r8_command(req,c,'ci','welcome','fixture','');
 IF j->>'state'<>'queued' OR j->>'execute'<>'true' THEN RAISE EXCEPTION 'R8_ENQUEUE_FAILURE'; END IF;
 m:=(j->>'mail_id')::uuid;
 j:=public.ac_ec_r8_command(req,c,'ci','welcome','fixture','');
 IF j->>'execute'<>'false' OR (SELECT count(*) FROM public.ac_customer_mail_r2)<>1 THEN RAISE EXCEPTION 'R8_REPLAY_FAILURE'; END IF;
 SELECT lease_token INTO lease FROM public.ac_ec_r8_claim(m);
 IF lease IS NULL OR NOT public.ac_ec_r8_prepare(m,lease,'test@example.invalid','fr',0) THEN RAISE EXCEPTION 'R8_PREPARE_FAILURE'; END IF;
 UPDATE auth.users SET email='new@example.invalid' WHERE id=a;
 IF public.ac_ec_r8_prepare(m,lease,'test@example.invalid','fr',0) THEN RAISE EXCEPTION 'R8_RECIPIENT_MISMATCH'; END IF;
 j:=public.ac_ec_r8_command(gen_random_uuid(),c,'ci','reconcile','fixture','new@example.invalid');
 IF j->>'state'<>'applied' OR (SELECT email FROM public.angelcare_marketplace_customer_accounts WHERE id=c)<>'new@example.invalid' THEN RAISE EXCEPTION 'R8_RECONCILE_FAILURE'; END IF;
 INSERT INTO angelcare_private.marketplace_auth_email_jobs(id,action,recipient_slot,payload,state,lease_token,attempts) VALUES(auth_job,'recovery','primary',jsonb_build_object('user',jsonb_build_object('id',a,'email','new@example.invalid'),'email_data',jsonb_build_object('redirect_to','https://my.angelcarehub.com/angelcare-marketplace/auth/callback','token','SECRET_TEST_TOKEN')),'processing',auth_lease,1);
 IF NOT public.ac_ec_r8_observe_auth(auth_job,auth_lease) THEN RAISE EXCEPTION 'R8_AUTH_CAPTURE_FAILURE'; END IF;
 UPDATE angelcare_private.marketplace_auth_email_jobs SET state='provider_accepted',provider_message_id='fixture-message',payload=NULL WHERE id=auth_job;
 j:=public.ac_ec_r8_auth_history(c,0);
 IF j->>'total'<>'1' OR j#>>'{rows,0,state}'<>'provider_accepted' OR j::text~'SECRET_TEST_TOKEN' THEN RAISE EXCEPTION 'R8_AUTH_LEDGER_FAILURE'; END IF;
 j:=public.ac_ec_r8_command(gen_random_uuid(),c,'ci','suspend','fixture','');
 IF j->>'state'<>'applied' OR (SELECT status FROM public.angelcare_marketplace_customer_accounts WHERE id=c)<>'suspended' THEN RAISE EXCEPTION 'R8_SUSPEND_FAILURE'; END IF;
 j:=public.ac_ec_r8_command(gen_random_uuid(),c,'ci','restore','fixture','');
 IF j->>'state'<>'applied' OR (SELECT status FROM public.angelcare_marketplace_customer_accounts WHERE id=c)<>'active' THEN RAISE EXCEPTION 'R8_RESTORE_FAILURE'; END IF;
 -- Simulate native Auth confirmation only in the disposable fixture.
 UPDATE public.ac_ec_r8_commands SET created_at=now()-interval '2 minutes' WHERE customer_id=c;
 j:=public.ac_ec_r8_command(change_req,c,'ci','request_email_change','fixture','confirmed@example.invalid');
 IF j->>'state'<>'reserved' OR (SELECT email FROM auth.users WHERE id=a)<>'new@example.invalid' THEN RAISE EXCEPTION 'R8_CHANGE_REQUEST_FAILURE'; END IF;
 PERFORM public.ac_ec_r8_finish_auth(change_req,'ci','auth_accepted','FIXTURE_ACCEPTED');
 j:=public.ac_ec_r8_change_step(c,a,change_req,'reserve_challenge',NULL);
 IF j->>'state'<>'challenge_reserved' THEN RAISE EXCEPTION 'R8_CHALLENGE_RESERVE_FAILURE'; END IF;
 PERFORM public.ac_ec_r8_change_step(c,a,change_req,'finish_challenge','accepted');
 PERFORM public.ac_ec_r8_change_step(c,a,change_req,'reserve_change',NULL);
 PERFORM public.ac_ec_r8_change_step(c,a,change_req,'finish_change','accepted');
 j:=public.ac_ec_r8_change_step(c,a,change_req,'status',NULL);
 IF j->>'state'<>'awaiting_confirmation' OR (SELECT email FROM public.angelcare_marketplace_customer_accounts WHERE id=c)<>'new@example.invalid' THEN RAISE EXCEPTION 'R8_PREMATURE_EMAIL_CHANGE'; END IF;
 UPDATE auth.users SET email='confirmed@example.invalid',email_confirmed_at=now(),email_change='' WHERE id=a;
 j:=public.ac_ec_r8_change_step(c,a,change_req,'status',NULL);
 IF j->>'state'<>'completed' OR (SELECT email FROM public.angelcare_marketplace_customer_accounts WHERE id=c)<>'confirmed@example.invalid' THEN RAISE EXCEPTION 'R8_CONFIRMED_CHANGE_FAILURE'; END IF;
 j:=public.ac_ec_r8_command(auth_req,c,'ci','sync_auth_locale','fixture','fr');
 IF j->>'state'<>'reserved' THEN RAISE EXCEPTION 'R8_AUTH_RESERVE_FAILURE'; END IF;
 PERFORM public.ac_ec_r8_finish_auth(auth_req,'ci','unknown','FIXTURE_UNKNOWN');
 BEGIN
 PERFORM public.ac_ec_r8_command(gen_random_uuid(),c,'ci','sync_auth_locale','fixture','fr');
 RAISE EXCEPTION 'R8_UNKNOWN_DUPLICATE_ACCEPTED';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'R8_AUTH_OUTCOME_REVIEW_REQUIRED' THEN RAISE; END IF; END;
 BEGIN
 PERFORM public.ac_ec_r8_command(gen_random_uuid(),c,'ci','payment_received','fixture','');
 RAISE EXCEPTION 'R8_INVALID_ACTION_ACCEPTED';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'R8_INVALID_COMMAND' THEN RAISE; END IF; END;
END $$;
ROLLBACK;
SELECT 'AC_EMAILING_CENTER_R8_TRANSACTION_FIXTURE_PASS' AS result;
