-- Transactional smoke test: restores original setting even on error.
begin;
do $$
declare original boolean;
begin
 original:=public.ac_kidflix_public_views_visibility();
 if public.ac_kidflix_set_public_views_visibility(false) is distinct from false or public.ac_kidflix_public_views_visibility() is distinct from false then raise exception 'KI_VISIBILITY_HIDE_FAILED';end if;
 if public.ac_kidflix_set_public_views_visibility(true) is distinct from true or public.ac_kidflix_public_views_visibility() is distinct from true then raise exception 'KI_VISIBILITY_SHOW_FAILED';end if;
 if (select count(*) from public.ac_kidflix_public_views_setting)<>1 then raise exception 'KI_VISIBILITY_SINGLETON_FAILED';end if;
 if has_function_privilege('anon','public.ac_kidflix_set_public_views_visibility(boolean)','EXECUTE') or has_function_privilege('authenticated','public.ac_kidflix_set_public_views_visibility(boolean)','EXECUTE') then raise exception 'KI_VISIBILITY_WRITE_GRANT_FAILED';end if;
 perform public.ac_kidflix_set_public_views_visibility(original);
end $$;
rollback;
select 'KIDFLIX_PUBLIC_VIEWS_VISIBILITY_R1_PASS' as result,public.ac_kidflix_public_views_visibility() as visible;
