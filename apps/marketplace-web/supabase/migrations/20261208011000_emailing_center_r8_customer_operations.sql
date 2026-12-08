-- R8 Customer Operations Command. Existing R2 delivery and Auth authorities only.
BEGIN;
CREATE TABLE IF NOT EXISTS public.ac_ec_r8_commands(
 id uuid PRIMARY KEY, actor text NOT NULL, customer_id uuid NOT NULL,
 operation text NOT NULL, reason text NOT NULL, argument text NOT NULL DEFAULT '',
 recipient text, previous_recipient text, state text NOT NULL DEFAULT 'reserved'
 CHECK(state IN ('reserved','queued','auth_accepted','auth_rejected','unknown','applied','cancelled','reviewed')),
 mail_id uuid, result_code text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ac_ec_r8_commands ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ac_ec_r8_commands FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.ac_ec_r8_commands TO service_role;
CREATE INDEX IF NOT EXISTS ac_ec_r8_commands_customer ON public.ac_ec_r8_commands(customer_id,created_at DESC);
CREATE INDEX IF NOT EXISTS ac_ec_r8_commands_recipient ON public.ac_ec_r8_commands(lower(recipient));
ALTER TABLE public.ac_customer_mail_r2 ADD COLUMN IF NOT EXISTS r8_recipient_at_dispatch text;
ALTER TABLE public.ac_customer_mail_r2 ADD COLUMN IF NOT EXISTS r8_template_revision integer;
ALTER TABLE public.ac_customer_mail_r2 ADD COLUMN IF NOT EXISTS r8_dispatch_locale text;
-- Search never exposes auth metadata, passwords, OTPs, hashes or tokens.
-- Exact identities and normalized phone, substring names, previous recorded recipients.
CREATE OR REPLACE FUNCTION public.ac_ec_r8_resolve(p_world text,p_query text,p_offset integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE q text:=lower(btrim(p_query)); result jsonb; off integer:=greatest(0,p_offset);
BEGIN
 IF q IS NULL OR length(q) NOT BETWEEN 3 AND 320 OR p_world NOT IN('angelcare','kidflix','sanila','jobkix') OR off>10000 THEN RAISE EXCEPTION 'R8_INVALID_SEARCH'; END IF;
 IF p_world='angelcare' THEN
 WITH hits AS (
 SELECT c.id,c.auth_user_id,c.public_reference,c.display_name,c.email,c.phone,c.preferred_locale,c.status,c.email_verified_at,c.account_kind
 FROM public.angelcare_marketplace_customer_accounts c LEFT JOIN auth.users u ON u.id=c.auth_user_id
 WHERE c.id::text=q OR c.auth_user_id::text=q OR lower(c.public_reference)=q OR lower(c.email)=q OR lower(u.email)=q
 OR (q !~ '@' AND strpos(lower(coalesce(c.display_name,'')),q)>0)
 OR (length(regexp_replace(q,'[^0-9]','','g'))>=8 AND q~'^[+0-9 ().-]+$' AND regexp_replace(coalesce(c.phone,''),'[^0-9]','','g')=regexp_replace(q,'[^0-9]','','g'))
 OR EXISTS(SELECT 1 FROM public.ac_ec_r8_commands r WHERE r.customer_id=c.id AND (lower(r.recipient)=q OR lower(r.previous_recipient)=q OR r.id::text=q))
 OR EXISTS(SELECT 1 FROM public.ac_customer_mail_r2 m WHERE m.customer_id=c.id AND (m.id::text=q OR lower(m.provider_message_id)=q OR lower(m.r8_recipient_at_dispatch)=q))
 ), page AS (SELECT * FROM hits ORDER BY display_name,id LIMIT 50 OFFSET off)
 SELECT jsonb_build_object('rows',coalesce((SELECT jsonb_agg(to_jsonb(page) ORDER BY display_name,id) FROM page),'[]'),'total',(SELECT count(*) FROM hits)) INTO result;
 ELSIF p_world='kidflix' THEN
 IF to_regclass('public.ac_kidflix_documents_subscriptions') IS NULL THEN RAISE EXCEPTION 'R8_NATIVE_DIRECTORY_UNAVAILABLE'; END IF;
 EXECUTE $q$ WITH hits AS (SELECT id,email,locale,status,consented_at,home_id FROM public.ac_kidflix_documents_subscriptions WHERE id::text=$1 OR lower(email)=$1), page AS (SELECT * FROM hits ORDER BY id LIMIT 50 OFFSET $2) SELECT jsonb_build_object('rows',coalesce((SELECT jsonb_agg(to_jsonb(page)) FROM page),'[]'),'total',(SELECT count(*) FROM hits)) $q$ INTO result USING q,off;
 ELSIF p_world='sanila' THEN
 IF to_regclass('public.angelcare360_operator_clients') IS NULL THEN RAISE EXCEPTION 'R8_NATIVE_DIRECTORY_UNAVAILABLE'; END IF;
 EXECUTE $q$ WITH hits AS (SELECT id,client_code,display_name,primary_contact_email AS email,status,client_type FROM public.angelcare360_operator_clients WHERE id::text=$1 OR lower(client_code)=$1 OR lower(primary_contact_email)=$1 OR ($1 !~ '@' AND strpos(lower(coalesce(display_name,'')),$1)>0)), page AS (SELECT * FROM hits ORDER BY display_name,id LIMIT 50 OFFSET $2) SELECT jsonb_build_object('rows',coalesce((SELECT jsonb_agg(to_jsonb(page)) FROM page),'[]'),'total',(SELECT count(*) FROM hits)) $q$ INTO result USING q,off;
 ELSE
 IF to_regclass('public.jobkix_accounts') IS NULL THEN RAISE EXCEPTION 'R8_NATIVE_DIRECTORY_UNAVAILABLE'; END IF;
 EXECUTE $q$ WITH hits AS (SELECT a.user_id AS id,u.email,a.display_name,a.status,u.email_confirmed_at AS email_verified_at FROM public.jobkix_accounts a JOIN auth.users u ON u.id=a.user_id WHERE a.user_id::text=$1 OR lower(u.email)=$1 OR ($1 !~ '@' AND strpos(lower(coalesce(a.display_name,'')),$1)>0)), page AS (SELECT * FROM hits ORDER BY display_name,id LIMIT 50 OFFSET $2) SELECT jsonb_build_object('rows',coalesce((SELECT jsonb_agg(to_jsonb(page)) FROM page),'[]'),'total',(SELECT count(*) FROM hits)) $q$ INTO result USING q,off;
 END IF;
 RETURN result;
END $$;

CREATE TABLE IF NOT EXISTS public.ac_ec_r8_email_changes(
 id uuid PRIMARY KEY,customer_id uuid NOT NULL,auth_user_id uuid NOT NULL,
 previous_email text NOT NULL,proposed_email text NOT NULL,
 state text NOT NULL CHECK(state IN ('requested','challenge_reserved','challenge_sent','challenge_unknown','change_reserved','awaiting_confirmation','change_unknown','completed','cancelled','expired')),
 challenge_at timestamptz,created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),expires_at timestamptz NOT NULL DEFAULT now()+interval '24 hours',
 result_code text
);
ALTER TABLE public.ac_ec_r8_email_changes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ac_ec_r8_email_changes FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.ac_ec_r8_email_changes TO service_role;
CREATE UNIQUE INDEX IF NOT EXISTS ac_ec_r8_email_changes_open ON public.ac_ec_r8_email_changes(customer_id)
 WHERE state NOT IN ('completed','cancelled','expired');

-- A unique request is recorded before any Auth call; identical replay never executes twice.
-- Native queue mutation and database-only reconciliation commit with their receipts.
CREATE OR REPLACE FUNCTION public.ac_ec_r8_command(p_id uuid,p_customer uuid,p_actor text,p_operation text,p_reason text,p_argument text DEFAULT '')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE c public.angelcare_marketplace_customer_accounts%ROWTYPE; u jsonb; r public.ac_ec_r8_commands%ROWTYPE;
 m public.ac_customer_mail_r2%ROWTYPE; mail_id uuid; auth_email text; verified boolean; matched boolean; allowed_account boolean;
 loc text; event_state text; previous text;
BEGIN
 IF p_id IS NULL OR p_customer IS NULL OR nullif(btrim(p_actor),'') IS NULL OR length(p_actor)>200
 OR p_reason IS NULL OR length(btrim(p_reason)) NOT BETWEEN 3 AND 500 OR p_argument IS NULL OR length(p_argument)>320
 OR p_operation NOT IN ('recover','resend','magic','welcome','profile_reminder','reconcile','locale','cancel','dispatch','review','suspend','restore','sync_auth_locale','request_email_change','cancel_email_change') THEN RAISE EXCEPTION 'R8_INVALID_COMMAND'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ac_ec_r8'),hashtext(p_customer::text));
 SELECT * INTO r FROM public.ac_ec_r8_commands WHERE id=p_id;
 IF FOUND THEN
  IF r.customer_id<>p_customer OR r.actor<>p_actor OR r.operation<>p_operation OR r.argument<>p_argument OR r.reason<>p_reason THEN RAISE EXCEPTION 'R8_IDEMPOTENCY_CONFLICT'; END IF;
  RETURN to_jsonb(r)||jsonb_build_object('execute',false,'replayed',true);
 END IF;
 SELECT * INTO c FROM public.angelcare_marketplace_customer_accounts WHERE id=p_customer FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'R8_CUSTOMER_NOT_FOUND'; END IF;
 SELECT to_jsonb(a) INTO u FROM auth.users a WHERE a.id=c.auth_user_id;
 auth_email:=nullif(lower(btrim(u->>'email')),''); verified:=coalesce(u->>'email_confirmed_at','')<>'';
 matched:=coalesce(auth_email=lower(btrim(c.email)),false);
 allowed_account:=c.status IN ('active','pending_verification') AND u IS NOT NULL
 AND coalesce(nullif(u->>'banned_until','')::timestamptz,'-infinity')<=now()
 AND coalesce(u->>'email_change','')='';
 loc:=CASE WHEN c.preferred_locale IN ('en','ar') THEN c.preferred_locale ELSE 'fr' END;
 IF p_operation IN ('recover','resend','magic','welcome','profile_reminder','dispatch') THEN
  IF NOT coalesce(allowed_account AND matched,false) OR auth_email IS NULL THEN RAISE EXCEPTION 'R8_IDENTITY_NOT_ELIGIBLE'; END IF;
  IF p_operation='resend' AND verified THEN RAISE EXCEPTION 'R8_ALREADY_VERIFIED'; END IF;
  IF p_operation IN ('magic','welcome','profile_reminder','dispatch','recover') AND (NOT verified OR c.status<>'active' OR c.email_verified_at IS NULL) THEN RAISE EXCEPTION 'R8_VERIFIED_ACCOUNT_REQUIRED'; END IF;
  IF p_operation='profile_reminder' AND nullif(btrim(c.display_name),'') IS NOT NULL AND nullif(btrim(c.phone),'') IS NOT NULL THEN RAISE EXCEPTION 'R8_PROFILE_COMPLETE'; END IF;
  IF p_operation IN ('recover','resend','magic') AND EXISTS(SELECT 1 FROM public.ac_ec_r8_commands x WHERE x.customer_id=p_customer AND x.operation IN ('recover','resend','magic','request_email_change') AND x.state IN ('reserved','unknown')) THEN RAISE EXCEPTION 'R8_AUTH_OUTCOME_REVIEW_REQUIRED'; END IF;
  IF p_operation IN ('recover','resend','magic','welcome','profile_reminder') AND EXISTS(SELECT 1 FROM public.ac_ec_r8_commands x WHERE x.customer_id=p_customer AND x.created_at>now()-interval '60 seconds' AND x.operation IN ('recover','resend','magic','welcome','profile_reminder')) THEN RAISE EXCEPTION 'R8_COOLDOWN'; END IF;
 END IF;
 previous:=c.email;
 IF p_operation='review' THEN
  -- An operator's review is not a provider receipt. Never overwrite the original uncertain outcome as sent.
  UPDATE public.ac_ec_r8_commands SET state='reviewed',updated_at=now()
   WHERE id=p_argument::uuid AND customer_id=c.id AND state IN ('reserved','unknown')
   AND operation IN ('recover','resend','magic','sync_auth_locale','request_email_change') AND updated_at<=now()-interval '5 minutes';
  IF NOT FOUND THEN RAISE EXCEPTION 'R8_REVIEW_NOT_ELIGIBLE'; END IF;
 ELSIF p_operation='request_email_change' THEN
  IF NOT coalesce(allowed_account AND verified AND matched,false) OR c.status<>'active' OR c.email_verified_at IS NULL
  OR p_argument<>lower(btrim(p_argument)) OR p_argument=auth_email OR p_argument!~'^[^[:space:]<>@]+@[^[:space:]<>@]+\.[^[:space:]<>@]+$'
  OR EXISTS(SELECT 1 FROM auth.users x WHERE lower(x.email)=p_argument AND x.id<>c.auth_user_id)
  OR EXISTS(SELECT 1 FROM public.angelcare_marketplace_customer_accounts x WHERE lower(x.email)=p_argument AND x.id<>c.id)
  THEN RAISE EXCEPTION 'R8_EMAIL_CHANGE_NOT_ELIGIBLE'; END IF;
  IF EXISTS(SELECT 1 FROM public.ac_ec_r8_commands x WHERE x.customer_id=c.id AND x.operation IN ('recover','resend','magic','request_email_change') AND (x.state IN ('reserved','unknown') OR x.created_at>now()-interval '60 seconds')) THEN RAISE EXCEPTION 'R8_AUTH_OUTCOME_REVIEW_OR_COOLDOWN'; END IF;
  UPDATE public.ac_ec_r8_email_changes SET state='expired',updated_at=now() WHERE customer_id=c.id AND expires_at<=now() AND state IN ('requested','challenge_reserved','challenge_sent','challenge_unknown');
  IF EXISTS(SELECT 1 FROM public.ac_ec_r8_email_changes x WHERE x.customer_id=c.id AND x.state NOT IN ('completed','cancelled','expired')) THEN RAISE EXCEPTION 'R8_EMAIL_CHANGE_ALREADY_OPEN'; END IF;
  INSERT INTO public.ac_ec_r8_email_changes(id,customer_id,auth_user_id,previous_email,proposed_email,state) VALUES(p_id,c.id,c.auth_user_id,auth_email,p_argument,'requested');
 ELSIF p_operation='cancel_email_change' THEN
  UPDATE public.ac_ec_r8_email_changes SET state='cancelled',updated_at=now(),result_code='OPERATOR_CANCELLED_BEFORE_AUTH_CHANGE'
   WHERE id=p_argument::uuid AND customer_id=c.id AND state IN ('requested','challenge_reserved','challenge_sent','challenge_unknown');
  IF NOT FOUND THEN RAISE EXCEPTION 'R8_CHANGE_CANNOT_CANCEL_AFTER_AUTH_REQUEST'; END IF;
 ELSIF p_operation='suspend' THEN
  IF c.status<>'active' OR p_argument<>'' THEN RAISE EXCEPTION 'R8_SUSPENSION_NOT_ELIGIBLE'; END IF;
  UPDATE public.angelcare_marketplace_customer_accounts SET status='suspended',updated_at=now() WHERE id=c.id;
  -- Native customer context rejects suspended accounts. This is not a GoTrue token revocation.
 ELSIF p_operation='restore' THEN
  IF c.status<>'suspended' OR p_argument<>'' OR NOT coalesce(verified AND matched,false) OR c.email_verified_at IS NULL
  OR coalesce(nullif(u->>'banned_until','')::timestamptz,'-infinity')>now() OR coalesce(u->>'email_change','')<>''
  OR NOT EXISTS(SELECT 1 FROM public.ac_ec_r8_commands x WHERE x.customer_id=c.id AND x.operation='suspend' AND x.state='applied' AND x.updated_at=c.updated_at)
  THEN RAISE EXCEPTION 'R8_RESTORE_REQUIRES_NATIVE_REVIEW'; END IF;
  UPDATE public.angelcare_marketplace_customer_accounts SET status='active',updated_at=now() WHERE id=c.id;
 ELSIF p_operation='sync_auth_locale' THEN
  IF NOT coalesce(allowed_account AND verified AND matched,false) OR p_argument<>loc THEN RAISE EXCEPTION 'R8_AUTH_LOCALE_NOT_ELIGIBLE'; END IF;
  IF EXISTS(SELECT 1 FROM public.ac_ec_r8_commands x WHERE x.customer_id=c.id AND x.operation='sync_auth_locale' AND x.state IN ('reserved','unknown')) THEN RAISE EXCEPTION 'R8_AUTH_OUTCOME_REVIEW_REQUIRED'; END IF;
 ELSIF p_operation='reconcile' THEN
  IF NOT coalesce(allowed_account AND verified,false) OR auth_email IS NULL OR p_argument<>auth_email THEN RAISE EXCEPTION 'R8_VERIFIED_IDENTITY_REQUIRED'; END IF;
  IF EXISTS(SELECT 1 FROM public.angelcare_marketplace_customer_accounts x WHERE x.id<>c.id AND lower(x.email)=auth_email) THEN RAISE EXCEPTION 'R8_DUPLICATE_EMAIL'; END IF;
  -- Never reopen a restricted or closed account; never write auth.users.
  UPDATE public.angelcare_marketplace_customer_accounts SET email=auth_email,email_verified_at=(u->>'email_confirmed_at')::timestamptz,updated_at=now() WHERE id=c.id;
  -- Pending manual jobs remain bound to the original verified address; do not redirect them silently.
  UPDATE public.ac_customer_mail_r2 SET state='cancelled',error_code='R8_RECIPIENT_CHANGED',updated_at=now()
   WHERE customer_id=c.id AND state IN ('queued','retry_wait') AND context?'r8Recipient' AND lower(context->>'r8Recipient')<>auth_email;
 ELSIF p_operation='locale' THEN
  IF p_argument NOT IN ('fr','en','ar') OR c.status NOT IN ('active','pending_verification') THEN RAISE EXCEPTION 'R8_INVALID_LOCALE'; END IF;
  UPDATE public.angelcare_marketplace_customer_accounts SET preferred_locale=p_argument,updated_at=now() WHERE id=c.id;
 ELSIF p_operation IN ('welcome','profile_reminder') THEN
  IF p_argument<>'' THEN RAISE EXCEPTION 'R8_INVALID_ARGUMENT'; END IF;
  event_state:=CASE WHEN p_operation='welcome' THEN 'verified' ELSE 'profile_reminder' END;
  IF p_operation='profile_reminder' AND nullif(btrim(c.public_reference),'') IS NULL THEN RAISE EXCEPTION 'R8_NATIVE_REFERENCE_REQUIRED'; END IF;
  PERFORM public.ac_customer_mail_enqueue_r2('r8:'||p_id,p_operation,c.id,jsonb_build_object('state',event_state,'reference',c.public_reference,'r8Recipient',auth_email,'r8Request',p_id));
  SELECT id INTO mail_id FROM public.ac_customer_mail_r2 WHERE event_key='r8:'||p_id;
  IF mail_id IS NULL THEN RAISE EXCEPTION 'R8_NATIVE_QUEUE_UNAVAILABLE'; END IF;
 ELSIF p_operation IN ('cancel','dispatch') THEN
  SELECT * INTO m FROM public.ac_customer_mail_r2 WHERE id=p_argument::uuid AND customer_id=c.id FOR UPDATE;
  IF NOT FOUND OR m.state NOT IN ('queued','retry_wait') THEN RAISE EXCEPTION 'R8_QUEUE_NOT_MUTABLE'; END IF;
  IF p_operation='dispatch' AND m.attempts>=6 THEN RAISE EXCEPTION 'R8_RETRY_LIMIT'; END IF;
  IF p_operation='dispatch' AND m.event_type IN ('product_review','saved_available','basket_reminder','service_feedback','course_feedback','wishlist_price','personalized_offer','marketplace_digest') THEN RAISE EXCEPTION 'R8_MARKETING_AUTHORITY_REQUIRED'; END IF;
  IF p_operation='cancel' THEN UPDATE public.ac_customer_mail_r2 SET state='cancelled',error_code='R8_OPERATOR_CANCELLED',updated_at=now() WHERE id=m.id;
  ELSE UPDATE public.ac_customer_mail_r2 SET available_at=now(),updated_at=now() WHERE id=m.id; END IF;
  mail_id:=m.id;
 ELSE
  IF p_argument<>'' THEN RAISE EXCEPTION 'R8_INVALID_ARGUMENT'; END IF;
 END IF;
 INSERT INTO public.ac_ec_r8_commands(id,actor,customer_id,operation,reason,argument,recipient,previous_recipient,state,mail_id,result_code)
 VALUES(p_id,p_actor,p_customer,p_operation,p_reason,p_argument,CASE WHEN p_operation='reconcile' THEN auth_email ELSE c.email END,CASE WHEN p_operation='reconcile' THEN previous END,
 CASE WHEN p_operation IN ('welcome','profile_reminder','dispatch') THEN 'queued' WHEN p_operation='cancel' THEN 'cancelled' WHEN p_operation IN ('reconcile','locale','suspend','restore','review','cancel_email_change') THEN 'applied' ELSE 'reserved' END,mail_id,
 CASE WHEN p_operation='locale' THEN 'PROFILE_LOCALE_ONLY' WHEN p_operation='reconcile' THEN 'AUTH_VERIFIED_ADDRESS' WHEN p_operation='suspend' THEN 'MARKETPLACE_ACCESS_SUSPENDED' WHEN p_operation='restore' THEN 'MARKETPLACE_ACCESS_RESTORED' WHEN p_operation='review' THEN 'OPERATOR_REVIEW_NOT_DELIVERY_PROOF' END)
 RETURNING * INTO r;
 RETURN to_jsonb(r)||jsonb_build_object('execute',true,'replayed',false,'locale',loc,'auth_user_id',c.auth_user_id);
END $$;
CREATE OR REPLACE FUNCTION public.ac_ec_r8_finish_auth(p_id uuid,p_actor text,p_state text,p_code text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE r public.ac_ec_r8_commands%ROWTYPE;
BEGIN
 IF p_state NOT IN ('auth_accepted','auth_rejected','unknown','applied') OR (p_code IS NOT NULL AND p_code!~'^[A-Za-z0-9_-]{1,100}$') THEN RAISE EXCEPTION 'R8_INVALID_RESULT'; END IF;
 UPDATE public.ac_ec_r8_commands SET state=p_state,result_code=p_code,updated_at=now()
 WHERE id=p_id AND actor=p_actor AND state='reserved' AND ((operation IN ('recover','resend','magic','request_email_change') AND p_state<>'applied') OR (operation='sync_auth_locale' AND p_state<>'auth_accepted')) RETURNING * INTO r;
 IF NOT FOUND THEN RAISE EXCEPTION 'R8_RECEIPT_NOT_RESERVED'; END IF;
 RETURN to_jsonb(r);
END $$;
-- Targeted dispatch uses the same queue, lease, attempt ceiling and worker as R2.
CREATE OR REPLACE FUNCTION public.ac_ec_r8_claim(p_id uuid)
RETURNS SETOF public.ac_customer_mail_r2 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 RETURN QUERY WITH candidate AS (
 SELECT id FROM public.ac_customer_mail_r2 WHERE id=p_id AND state IN ('queued','retry_wait') AND available_at<=now() AND attempts<6 FOR UPDATE SKIP LOCKED
 ) UPDATE public.ac_customer_mail_r2 q SET state='processing',lease_token=gen_random_uuid(),lease_until=now()+interval '5 minutes',attempts=q.attempts+1,updated_at=now() FROM candidate WHERE q.id=candidate.id RETURNING q.*;
END $$;
-- Final recipient proof before invoking the existing SMTP transport, including native (not only manual) jobs.
CREATE OR REPLACE FUNCTION public.ac_ec_r8_prepare(p_id uuid,p_lease uuid,p_recipient text,p_locale text,p_revision integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE n integer;
BEGIN
 IF p_locale NOT IN ('fr','en','ar') OR p_revision<0 THEN RETURN false; END IF;
 UPDATE public.ac_customer_mail_r2 m SET r8_recipient_at_dispatch=p_recipient,r8_dispatch_locale=p_locale,r8_template_revision=p_revision,updated_at=now()
 FROM public.angelcare_marketplace_customer_accounts c JOIN auth.users u ON u.id=c.auth_user_id
 WHERE m.id=p_id AND m.lease_token=p_lease AND m.state='processing' AND m.lease_until>now() AND c.id=m.customer_id
 AND c.status='active' AND c.email_verified_at IS NOT NULL AND u.email_confirmed_at IS NOT NULL
 AND lower(c.email)=lower(p_recipient) AND lower(u.email)=lower(p_recipient)
 AND coalesce(nullif(to_jsonb(u)->>'banned_until','')::timestamptz,'-infinity')<=now()
 AND coalesce(to_jsonb(u)->>'email_change','')=''
 AND (NOT m.context?'r8Recipient' OR lower(m.context->>'r8Recipient')=lower(p_recipient))
 AND (m.event_type<>'profile_reminder' OR nullif(btrim(c.display_name),'') IS NULL OR nullif(btrim(c.phone),'') IS NULL);
 GET DIAGNOSTICS n=ROW_COUNT; RETURN n=1;
END $$;
REVOKE ALL ON FUNCTION public.ac_ec_r8_resolve(text,text,integer),public.ac_ec_r8_command(uuid,uuid,text,text,text,text),public.ac_ec_r8_finish_auth(uuid,text,text,text),public.ac_ec_r8_claim(uuid),public.ac_ec_r8_prepare(uuid,uuid,text,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_ec_r8_resolve(text,text,integer),public.ac_ec_r8_command(uuid,uuid,text,text,text,text),public.ac_ec_r8_finish_auth(uuid,text,text,text),public.ac_ec_r8_claim(uuid),public.ac_ec_r8_prepare(uuid,uuid,text,text,integer) TO service_role;

-- Native Auth payloads are erased by the existing worker after delivery. Capture only
-- an explicit Marketplace job/account relationship before erasure; no payload copy.
CREATE TABLE IF NOT EXISTS public.ac_ec_r8_auth_links(
 job_id uuid PRIMARY KEY,customer_id uuid NOT NULL,auth_user_id uuid NOT NULL,
 recipient text NOT NULL,locale text NOT NULL,created_at timestamptz NOT NULL
);
ALTER TABLE public.ac_ec_r8_auth_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ac_ec_r8_auth_links FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.ac_ec_r8_auth_links TO service_role;
CREATE INDEX IF NOT EXISTS ac_ec_r8_auth_links_customer ON public.ac_ec_r8_auth_links(customer_id,created_at DESC);
CREATE OR REPLACE FUNCTION public.ac_ec_r8_observe_auth(p_id uuid,p_lease uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE j record; c uuid; identity uuid; destination text; recipient_value text; loc text;
BEGIN
 IF to_regclass('angelcare_private.marketplace_auth_email_jobs') IS NULL THEN RETURN false; END IF;
 EXECUTE 'SELECT id,action,recipient_slot,payload,created_at FROM angelcare_private.marketplace_auth_email_jobs WHERE id=$1 AND lease_token=$2 AND state=''processing''' INTO j USING p_id,p_lease;
 IF j.id IS NULL OR j.payload IS NULL THEN RETURN false; END IF;
 destination:=j.payload#>>'{email_data,redirect_to}';
 -- No cross-world guesses, including notifications without an explicit Marketplace destination.
 IF coalesce(destination,'') !~ '^https://my\.angelcarehub\.com/angelcare-marketplace(/|[?]|$)' THEN RETURN false; END IF;
 identity:=(j.payload#>>'{user,id}')::uuid;
 SELECT id INTO c FROM public.angelcare_marketplace_customer_accounts WHERE auth_user_id=identity;
 IF c IS NULL THEN RETURN false; END IF;
 recipient_value:=CASE WHEN j.recipient_slot='new' THEN j.payload#>>'{user,new_email}' ELSE j.payload#>>'{user,email}' END;
 IF coalesce(recipient_value,'') !~ '^[^[:space:]<>]+@[^[:space:]<>]+\.[^[:space:]<>]+$' THEN RETURN false; END IF;
 loc:=CASE WHEN j.payload#>>'{user,user_metadata,locale}' IN ('en','ar') THEN j.payload#>>'{user,user_metadata,locale}' ELSE 'fr' END;
 INSERT INTO public.ac_ec_r8_auth_links(job_id,customer_id,auth_user_id,recipient,locale,created_at)
 VALUES(p_id,c,identity,recipient_value,loc,j.created_at) ON CONFLICT(job_id) DO NOTHING;
 RETURN true;
END $$;
CREATE OR REPLACE FUNCTION public.ac_ec_r8_auth_history(p_customer uuid,p_offset integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE result jsonb;
BEGIN
 IF to_regclass('angelcare_private.marketplace_auth_email_jobs') IS NULL THEN RETURN NULL; END IF;
 EXECUTE $q$ WITH hits AS (
 SELECT j.id,j.action,j.recipient_slot,l.recipient,l.locale,j.state,j.attempts,j.last_error_code,j.provider_message_id,j.created_at,j.updated_at
 FROM public.ac_ec_r8_auth_links l JOIN angelcare_private.marketplace_auth_email_jobs j ON j.id=l.job_id WHERE l.customer_id=$1
 ), page AS (SELECT * FROM hits ORDER BY created_at DESC,id LIMIT 50 OFFSET $2)
 SELECT jsonb_build_object('rows',coalesce((SELECT jsonb_agg(to_jsonb(page) ORDER BY created_at DESC,id) FROM page),'[]'),'total',(SELECT count(*) FROM hits)) $q$
 INTO result USING p_customer,greatest(0,p_offset);
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.ac_ec_r8_observe_auth(uuid,uuid),public.ac_ec_r8_auth_history(uuid,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_ec_r8_observe_auth(uuid,uuid),public.ac_ec_r8_auth_history(uuid,integer) TO service_role;


-- The customer-facing endpoint derives both IDs from a live authenticated customer session.
-- Only it may call reserve_change after GoTrue has verified a fresh OTP to the old address.
-- Tokens never enter this function or the correction table.
CREATE OR REPLACE FUNCTION public.ac_ec_r8_change_step(p_customer uuid,p_auth uuid,p_id uuid,p_step text,p_result text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE c public.angelcare_marketplace_customer_accounts%ROWTYPE; r public.ac_ec_r8_email_changes%ROWTYPE;
 u jsonb; current_email text; verified boolean; no_pending boolean;
BEGIN
 IF p_step NOT IN ('status','reserve_challenge','finish_challenge','reserve_change','finish_change','cancel') THEN RAISE EXCEPTION 'R8_INVALID_CHANGE_STEP'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ac_ec_r8'),hashtext(p_customer::text));
 SELECT * INTO c FROM public.angelcare_marketplace_customer_accounts WHERE id=p_customer AND auth_user_id=p_auth FOR UPDATE;
 IF NOT FOUND OR c.status<>'active' THEN RAISE EXCEPTION 'R8_CUSTOMER_NOT_ELIGIBLE'; END IF;
 SELECT to_jsonb(a) INTO u FROM auth.users a WHERE a.id=p_auth;
 IF u IS NULL OR coalesce(nullif(u->>'banned_until','')::timestamptz,'-infinity')>now() THEN RAISE EXCEPTION 'R8_AUTH_NOT_ELIGIBLE'; END IF;
 current_email:=lower(btrim(u->>'email'));verified:=coalesce(u->>'email_confirmed_at','')<>'';
 no_pending:=coalesce(u->>'email_change','')='';
 SELECT * INTO r FROM public.ac_ec_r8_email_changes WHERE customer_id=c.id AND auth_user_id=p_auth AND (p_id IS NULL OR id=p_id) ORDER BY created_at DESC,id DESC LIMIT 1 FOR UPDATE;
 IF NOT FOUND THEN RETURN NULL; END IF;
 -- Never assert the change completed solely because Auth accepted a request.
 IF r.state IN ('change_reserved','awaiting_confirmation','change_unknown') AND verified AND no_pending AND current_email=r.proposed_email THEN
  IF EXISTS(SELECT 1 FROM public.angelcare_marketplace_customer_accounts x WHERE x.id<>c.id AND lower(x.email)=current_email) THEN RAISE EXCEPTION 'R8_DUPLICATE_EMAIL'; END IF;
  UPDATE public.angelcare_marketplace_customer_accounts SET email=current_email,email_verified_at=(u->>'email_confirmed_at')::timestamptz,updated_at=now() WHERE id=c.id;
  UPDATE public.ac_customer_mail_r2 SET state='cancelled',error_code='R8_RECIPIENT_CHANGED',updated_at=now() WHERE customer_id=c.id AND state IN ('queued','retry_wait') AND context?'r8Recipient' AND lower(context->>'r8Recipient')<>current_email;
  UPDATE public.ac_ec_r8_email_changes SET state='completed',result_code='AUTH_CONFIRMED_NEW_ADDRESS',updated_at=now() WHERE id=r.id RETURNING * INTO r;
  RETURN to_jsonb(r);
 END IF;
 IF r.expires_at<=now() AND r.state IN ('requested','challenge_reserved','challenge_sent','challenge_unknown') THEN
  UPDATE public.ac_ec_r8_email_changes SET state='expired',updated_at=now() WHERE id=r.id RETURNING * INTO r;
 END IF;
 IF p_step='status' THEN RETURN to_jsonb(r); END IF;
 IF p_step='cancel' THEN
  IF r.state NOT IN ('requested','challenge_reserved','challenge_sent','challenge_unknown') THEN RAISE EXCEPTION 'R8_CHANGE_CANNOT_CANCEL_AFTER_AUTH_REQUEST'; END IF;
  UPDATE public.ac_ec_r8_email_changes SET state='cancelled',result_code='CUSTOMER_CANCELLED',updated_at=now() WHERE id=r.id RETURNING * INTO r;
  RETURN to_jsonb(r);
 END IF;
 IF p_step IN ('reserve_challenge','reserve_change') THEN
  IF NOT coalesce(verified AND no_pending AND current_email=r.previous_email AND lower(c.email)=r.previous_email,false) OR r.expires_at<=now() THEN RAISE EXCEPTION 'R8_CURRENT_IDENTITY_CHANGED'; END IF;
  IF EXISTS(SELECT 1 FROM auth.users x WHERE lower(x.email)=r.proposed_email AND x.id<>p_auth)
  OR EXISTS(SELECT 1 FROM public.angelcare_marketplace_customer_accounts x WHERE lower(x.email)=r.proposed_email AND x.id<>c.id) THEN RAISE EXCEPTION 'R8_ADDRESS_UNAVAILABLE'; END IF;
 END IF;
 IF p_step='reserve_challenge' THEN
  IF r.state NOT IN ('requested','challenge_sent','challenge_unknown') OR r.challenge_at>now()-interval '60 seconds' THEN RAISE EXCEPTION 'R8_CHALLENGE_NOT_ELIGIBLE'; END IF;
  UPDATE public.ac_ec_r8_email_changes SET state='challenge_reserved',challenge_at=now(),updated_at=now(),result_code=NULL WHERE id=r.id RETURNING * INTO r;
 ELSIF p_step='finish_challenge' THEN
  IF r.state<>'challenge_reserved' OR p_result NOT IN ('accepted','rejected','unknown') THEN RAISE EXCEPTION 'R8_CHALLENGE_NOT_RESERVED'; END IF;
  UPDATE public.ac_ec_r8_email_changes SET state=CASE p_result WHEN 'accepted' THEN 'challenge_sent' WHEN 'rejected' THEN 'requested' ELSE 'challenge_unknown' END,result_code='CURRENT_ADDRESS_CHALLENGE_'||upper(p_result),updated_at=now() WHERE id=r.id RETURNING * INTO r;
 ELSIF p_step='reserve_change' THEN
  IF r.state NOT IN ('challenge_sent','challenge_unknown','challenge_reserved') OR r.challenge_at IS NULL OR r.challenge_at<now()-interval '5 minutes' THEN RAISE EXCEPTION 'R8_CURRENT_ADDRESS_PROOF_EXPIRED'; END IF;
  UPDATE public.ac_ec_r8_email_changes SET state='change_reserved',result_code='CURRENT_ADDRESS_OTP_VERIFIED',updated_at=now() WHERE id=r.id RETURNING * INTO r;
 ELSIF p_step='finish_change' THEN
  IF r.state<>'change_reserved' OR p_result NOT IN ('accepted','rejected','unknown') THEN RAISE EXCEPTION 'R8_CHANGE_NOT_RESERVED'; END IF;
  UPDATE public.ac_ec_r8_email_changes SET state=CASE p_result WHEN 'accepted' THEN 'awaiting_confirmation' WHEN 'rejected' THEN 'requested' ELSE 'change_unknown' END,result_code='AUTH_CHANGE_REQUEST_'||upper(p_result),updated_at=now() WHERE id=r.id RETURNING * INTO r;
 END IF;
 RETURN to_jsonb(r);
END $$;
REVOKE ALL ON FUNCTION public.ac_ec_r8_change_step(uuid,uuid,uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_ec_r8_change_step(uuid,uuid,uuid,text,text) TO service_role;

NOTIFY pgrst,'reload schema';
COMMIT;
