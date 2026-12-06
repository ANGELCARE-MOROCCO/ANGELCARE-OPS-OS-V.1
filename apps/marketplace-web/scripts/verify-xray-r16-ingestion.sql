-- Run after R16 migration in a disposable database. Rolls back all fixtures.
begin;
do $$
declare k uuid:=gen_random_uuid(); before_n bigint; after_n bigint;
begin
 select coalesce(sum(n),0) into before_n from public.ac_xray_r14_pages where channel='browser' and country='ZZ';
 perform public.angelcare_xray_page_receipt_r16(k,'ZZ');
 perform public.angelcare_xray_page_receipt_r16(k,'ZZ');
 select coalesce(sum(n),0) into after_n from public.ac_xray_r14_pages where channel='browser' and country='ZZ';
 if after_n<>before_n+1 then raise exception 'R16 receipt not idempotent'; end if;
 if has_function_privilege('anon','public.angelcare_xray_snapshot_fair_r16(timestamptz,timestamptz)','EXECUTE') then raise exception 'R16 snapshot leaked'; end if;
 if has_function_privilege('anon','public.angelcare_xray_page_receipt_r16(uuid,text)','EXECUTE') then raise exception 'R16 receipt leaked'; end if;
 if jsonb_typeof(public.angelcare_xray_snapshot_fair_r16(now()-interval '30 minutes',now()))<>'array' then raise exception 'R16 snapshot shape'; end if;
end $$;
rollback;
