begin;
create table if not exists public.email_os_credential_change_receipts(id text primary key,batch_id text not null,credential_id text not null,actor_id text not null,operation text not null check(operation in ('replace','rollback')),backup_ciphertext text not null,new_version timestamptz not null,created_at timestamptz not null default now());
alter table public.email_os_credential_change_receipts enable row level security;
revoke all on public.email_os_credential_change_receipts from public,anon,authenticated;
grant select,insert on public.email_os_credential_change_receipts to service_role;
create index if not exists email_os_credential_receipts_idx on public.email_os_credential_change_receipts(credential_id,created_at desc);
create table if not exists public.email_os_public_brand_drafts(domain text primary key check(domain='angelcarehub.ma'),logo_url text not null,certificate_url text not null,updated_by text not null,updated_at timestamptz not null default now());
alter table public.email_os_public_brand_drafts enable row level security;
revoke all on public.email_os_public_brand_drafts from public,anon,authenticated;
grant select,insert,update on public.email_os_public_brand_drafts to service_role;
create or replace function public.email_os_replace_mailbox_credentials_r1(p_batch_id text,p_actor text,p_operation text,p_changes jsonb) returns integer language plpgsql security invoker set search_path=pg_catalog,public as $$
declare item jsonb;c public.email_os_core_mailbox_credentials%rowtype;m public.email_os_core_mailboxes%rowtype;v timestamptz;n integer:=0;
begin
 if p_operation not in ('replace','rollback') or coalesce(p_actor,'')='' or coalesce(p_batch_id,'')='' or jsonb_typeof(p_changes) is distinct from 'array' then raise exception 'CREDENTIAL_BATCH_INVALID';end if;
 if jsonb_array_length(p_changes) not between 1 and 13 or (select count(distinct e->>'credentialId') from jsonb_array_elements(p_changes)e)<>jsonb_array_length(p_changes) then raise exception 'CREDENTIAL_BATCH_INVALID';end if;
 lock table public.email_os_core_mailbox_credentials in share row exclusive mode;
 for item in select value from jsonb_array_elements(p_changes) order by value->>'credentialId' loop
 select * into c from public.email_os_core_mailbox_credentials where id::text=item->>'credentialId' for update;
 if not found or c.status is distinct from 'active' or c.mailbox_id::text is distinct from item->>'mailboxId' or c.updated_at is distinct from (item->>'expectedUpdatedAt')::timestamptz or c.password_ref is distinct from item->>'expectedOldPassword' then raise exception 'CREDENTIAL_VERSION_CONFLICT';end if;
 select * into m from public.email_os_core_mailboxes where id=c.mailbox_id for share;
 if not found or m.status is distinct from 'active' or lower(m.address) not like '%@angelcarehub.ma' or lower(c.email_address) is distinct from lower(m.address) or lower(c.username) is distinct from lower(m.address) or not exists(select 1 from public.email_os_core_provider_profiles p where p.id=c.provider_profile_id and p.status='active') then raise exception 'CREDENTIAL_MAPPING_CONFLICT';end if;
 if (select count(*) from public.email_os_core_mailbox_credentials x where x.mailbox_id=m.id or lower(x.email_address)=lower(m.address) or lower(x.username)=lower(m.address))<>1 then raise exception 'CREDENTIAL_MAPPING_CONFLICT';end if;
 if coalesce(length(item->>'newPassword'),0) not between 1 and 512 or item->>'newPassword'=c.password_ref or coalesce(item->>'encryptedBackup','') not like 'v1.%' or coalesce(item->>'receiptId','')='' then raise exception 'CREDENTIAL_VALUE_INVALID';end if;
 v=clock_timestamp();
 update public.email_os_core_mailbox_credentials set password_ref=item->>'newPassword',updated_at=v,last_test_status=null,last_tested_at=null where id=c.id;
 insert into public.email_os_credential_change_receipts(id,batch_id,credential_id,actor_id,operation,backup_ciphertext,new_version) values(item->>'receiptId',p_batch_id,c.id::text,p_actor,p_operation,item->>'encryptedBackup',v);
 insert into public.email_os_core_audit(id,action,target_type,target_id,severity,details,created_at) values(item->>'receiptId','credential.'||p_operation,'mailbox_credential',c.id,'info',jsonb_build_object('actorId',p_actor,'batchId',p_batch_id,'receiptId',item->>'receiptId','authenticationVerified',false),v);
 n=n+1;
 end loop;return n;
end;$$;
revoke all on function public.email_os_replace_mailbox_credentials_r1(text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.email_os_replace_mailbox_credentials_r1(text,text,text,jsonb) to service_role;
revoke select,insert,update,delete on public.email_os_core_mailbox_credentials from public,anon,authenticated;
grant select(id,mailbox_id,provider_profile_id,email_address,username,status,updated_at,last_test_status,last_tested_at) on public.email_os_core_mailbox_credentials to authenticated;
commit;
