begin read only;
do $$
begin
 if to_regclass('public.ac_kidflix_page_requests_r2') is null then raise exception 'REQUEST_TABLE_MISSING';end if;
 if not has_function_privilege('service_role','public.ac_kidflix_record_page_request_r2(uuid)','execute') or not has_function_privilege('service_role','public.ac_kidflix_public_traffic_r2(uuid)','execute') then raise exception 'SERVICE_RPC_MISSING';end if;
 if has_function_privilege('anon','public.ac_kidflix_record_page_request_r2(uuid)','execute') or has_function_privilege('authenticated','public.ac_kidflix_public_traffic_r2(uuid)','execute') then raise exception 'UNAUTHORIZED_RPC';end if;
 if not exists(select 1 from pg_constraint where conrelid='public.ac_dce_activity_v2'::regclass and conname='ac_dce_activity_v2_action_check' and position('card_open' in pg_get_constraintdef(oid))>0) then raise exception 'CARD_ACTION_MISSING';end if;
end $$;
select count(*) as tracked_experiences,coalesce(sum(total),0) as recorded_page_requests,max(last_at) as last_request from public.ac_kidflix_page_requests_r2;
select 'KIDFLIX_NATIVE_ENGAGEMENT_R2_SCHEMA_PASS' as result;
rollback;
