-- ANGELCARE PROMO STUDIO R1 — read-only installation verification
with t as (
 select c.oid,c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='public' and c.relname='ac_promo_studio_r1' and c.relkind='r'
), f as (
 select to_regprocedure('public.ac_promo_save_r1(jsonb,text)')::oid as oid
), i as (
 select coalesce(bool_and(x.indisvalid and x.indisready and x.indislive),false) as valid
 from pg_index x join pg_class c on c.oid=x.indexrelid join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='public' and c.relname='ac_promo_studio_r1_world_slot'
), checks as (
 select exists(select 1 from t) as table_present,
 coalesce((select relrowsecurity from t),false) as rls_enabled,
 (select oid is not null from f) as function_present,
 (select valid from i) as index_valid,
 coalesce((select not has_table_privilege('anon',oid,'SELECT') and not has_table_privilege('authenticated',oid,'INSERT') from t),false) as table_private,
 coalesce((select not has_function_privilege('anon',oid,'EXECUTE') and not has_function_privilege('authenticated',oid,'EXECUTE') and has_function_privilege('service_role',oid,'EXECUTE') from f),false) as function_private
)
select case when table_present and rls_enabled and function_present and index_valid and table_private and function_private then 'PROMO_STUDIO_R1_INSTALL=PASS' else 'PROMO_STUDIO_R1_INSTALL=FAIL' end as status,* from checks;
