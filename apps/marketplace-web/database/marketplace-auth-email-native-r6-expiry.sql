-- Apply only when GoTrue GOTRUE_MAILER_OTP_EXP=300 is verified on shared Auth.
BEGIN;
create or replace function public.angelcare_marketplace_auth_email_hook(event jsonb)
returns jsonb language plpgsql security invoker set search_path = pg_catalog
as $$
declare
 u jsonb:=event->'user'; e jsonb:=event->'email_data'; a text:=e->>'email_action_type';
 payload_value jsonb; slots text[]; slot_value text; recipient_value text; key_value text;
 locale_value text; identity_value text;
begin
 if coalesce(jsonb_typeof(u),'')<>'object' or coalesce(jsonb_typeof(e),'')<>'object'
 or coalesce(u->>'id','') !~ '^[0-9a-fA-F-]{36}$'
 or coalesce(u->>'email','') !~ '^[^[:space:]<>]+@[^[:space:]<>]+\.[^[:space:]<>]+$'
 or length(coalesce(a,'')) not between 1 and 80 then
  raise exception 'AUTH_EMAIL_PAYLOAD_INVALID';
 end if;
 if a not in ('signup','recovery','magiclink','invite','email_change','reauthentication') and a !~ '^[a-z_]+_notification$' then
  raise exception 'AUTH_EMAIL_ACTION_UNSUPPORTED';
 end if;
 locale_value:=case when u->'user_metadata'->>'locale' in ('en','ar') then u->'user_metadata'->>'locale' else 'fr' end;
 if a='email_change' then
  if coalesce(u->>'new_email','') !~ '^[^[:space:]<>]+@[^[:space:]<>]+\.[^[:space:]<>]+$' then raise exception 'AUTH_EMAIL_NEW_RECIPIENT_INVALID'; end if;
  if coalesce(e->>'token_hash','')<>'' and coalesce(e->>'token_hash_new','')<>'' then slots:=array['current','new'];
  else slots:=array['new'];end if;
 else slots:=array['primary'];end if;
 -- Only fields necessary to compose Auth email are retained. No account/profile/password data.
 payload_value:=jsonb_build_object('user',jsonb_build_object('id',u->>'id','email',u->>'email','new_email',u->>'new_email','user_metadata',jsonb_build_object('locale',locale_value,'marketplace_account_kind',u->'user_metadata'->>'marketplace_account_kind')),
 'email_data',jsonb_build_object('email_action_type',a,'token',e->>'token','token_hash',e->>'token_hash','token_new',e->>'token_new','token_hash_new',e->>'token_hash_new','redirect_to',e->>'redirect_to','site_url',e->>'site_url',
 'old_email',e->>'old_email','old_phone',e->>'old_phone','provider',e->>'provider','factor_type',e->>'factor_type'));
 -- Auth retry of the same token is idempotent. Notification events use the user revision.
 identity_value:=coalesce(nullif(e->>'token_hash',''),nullif(e->>'token',''),nullif(u->>'updated_at',''),gen_random_uuid()::text);
 foreach slot_value in array slots loop
  recipient_value:=case when slot_value='new' then u->>'new_email' else u->>'email' end;
  key_value:=encode(sha256(convert_to(jsonb_build_array(u->>'id',a,lower(recipient_value),slot_value,identity_value,e->>'token_hash_new',e->>'old_email',e->>'old_phone',e->>'provider',e->>'factor_type')::text,'UTF8')),'hex');
  insert into angelcare_private.marketplace_auth_email_jobs(dedup_key,action,recipient_slot,payload,expires_at)
  values(key_value,a,slot_value,payload_value,now()+case when a like '%_notification' then interval '15 minutes' else interval '5 minutes' end) on conflict(dedup_key) do nothing;
 end loop;
 return '{}'::jsonb;
end $$;
revoke all on function public.angelcare_marketplace_auth_email_hook(jsonb) from public,anon,authenticated,service_role;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.angelcare_marketplace_auth_email_hook(jsonb) to supabase_auth_admin;
comment on function public.angelcare_marketplace_auth_email_hook(jsonb) is 'ANGELCARE_AUTH_EMAIL_NATIVE_R1';

-- One cross-process delivery lane. SKIP LOCKED plus the advisory lock avoids competing claims.
create or replace function public.angelcare_marketplace_auth_email_claim()
returns jsonb language plpgsql security definer set search_path=pg_catalog
as $$
declare j angelcare_private.marketplace_auth_email_jobs%rowtype;
begin
 if not pg_try_advisory_xact_lock(174291,60811) then return null; end if;
 update angelcare_private.marketplace_auth_email_jobs set state='delivery_unknown',payload=null,last_error_code='LEASE_ACKNOWLEDGEMENT_UNKNOWN',updated_at=now()
 where state='processing' and lease_until<now();
 update angelcare_private.marketplace_auth_email_jobs set state=case when state='delivery_unknown' then state else 'expired' end,payload=null,updated_at=now()
 where expires_at<now() and state in ('queued','retry_wait','failed','delivery_unknown');
 if exists(select 1 from angelcare_private.marketplace_auth_email_jobs where state='processing' and lease_until>=now())
 or exists(select 1 from angelcare_private.marketplace_auth_email_jobs where state='provider_accepted' and updated_at>now()-interval '2 seconds') then return null;end if;
 select * into j from angelcare_private.marketplace_auth_email_jobs where state in ('queued','retry_wait') and next_attempt_at<=now() and expires_at>now()
 order by created_at for update skip locked limit 1;
 if not found then return null;end if;
 update angelcare_private.marketplace_auth_email_jobs set state='processing',attempts=attempts+1,lease_token=gen_random_uuid(),lease_until=now()+interval '10 minutes',updated_at=now()
 where id=j.id returning * into j;
 return jsonb_build_object('id',j.id,'lease_token',j.lease_token,'action',j.action,'recipient_slot',j.recipient_slot,'payload',j.payload,'attempts',j.attempts,'expires_at',j.expires_at);
end $$;
revoke all on function public.angelcare_marketplace_auth_email_claim() from public,anon,authenticated,supabase_auth_admin;
grant execute on function public.angelcare_marketplace_auth_email_claim() to service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
