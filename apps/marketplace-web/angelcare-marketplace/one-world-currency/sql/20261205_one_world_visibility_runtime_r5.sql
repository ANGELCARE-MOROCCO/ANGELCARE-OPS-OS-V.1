BEGIN;
CREATE OR REPLACE FUNCTION public.ac_owc_offer_allowed_r5(p_item uuid,p_country text,p_native boolean)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT COALESCE((SELECT
 (d.global_scope OR coalesce(p_country=ANY(d.include_countries),false) OR coalesce(c.region=ANY(d.include_regions),false) OR coalesce(c.currency=ANY(d.include_currencies),false))
 AND NOT (coalesce(p_country=ANY(d.exclude_countries),false) OR coalesce(c.region=ANY(d.exclude_regions),false) OR coalesce(c.currency=ANY(d.exclude_currencies),false))
 AND (p_country IS NOT NULL OR cardinality(d.exclude_countries)+cardinality(d.exclude_regions)+cardinality(d.exclude_currencies)=0)
 FROM public.ac_owc_distribution_r5 d LEFT JOIN public.ac_owc_countries c ON c.code=p_country WHERE d.item_id=p_item),p_native);
$$;
REVOKE ALL ON FUNCTION public.ac_owc_offer_allowed_r5(uuid,text,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_owc_offer_allowed_r5(uuid,text,boolean) TO service_role;
CREATE OR REPLACE FUNCTION public.ac_owc_discovery_r5(p_country text,p_territory_code text,p_territory_id uuid,p_native_all boolean)
RETURNS SETOF public.angelcare_marketplace_catalog_discovery_v LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT v.* FROM public.angelcare_marketplace_catalog_discovery_v v WHERE v.status='published' AND public.ac_owc_offer_allowed_r5(v.id,p_country,p_native_all OR v.territory_id IS NULL OR COALESCE(v.territory_id=p_territory_id,false) OR COALESCE(v.territory_code=p_territory_code,false));
$$;
CREATE OR REPLACE FUNCTION public.ac_owc_memberships_r5(p_country text,p_territory_code text,p_territory_id uuid,p_native_all boolean)
RETURNS SETOF public.angelcare_marketplace_catalog_discovery_memberships_v LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT v.* FROM public.angelcare_marketplace_catalog_discovery_memberships_v v WHERE v.status='published' AND public.ac_owc_offer_allowed_r5(v.id,p_country,p_native_all OR v.territory_id IS NULL OR COALESCE(v.territory_id=p_territory_id,false) OR COALESCE(v.territory_code=p_territory_code,false));
$$;
CREATE OR REPLACE FUNCTION public.ac_owc_catalogue_r5(p_country text,p_territory_code text,p_territory_id uuid,p_native_all boolean)
RETURNS SETOF public.angelcare_marketplace_catalog_items LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT i.* FROM public.angelcare_marketplace_catalog_items i WHERE i.status='published' AND public.ac_owc_offer_allowed_r5(i.id,p_country,p_native_all OR i.territory_id IS NULL OR COALESCE(i.territory_id=p_territory_id,false) OR EXISTS(SELECT 1 FROM public.angelcare_marketplace_territories t WHERE t.id=i.territory_id AND t.territory_code=p_territory_code));
$$;
REVOKE ALL ON FUNCTION public.ac_owc_discovery_r5(text,text,uuid,boolean),public.ac_owc_memberships_r5(text,text,uuid,boolean),public.ac_owc_catalogue_r5(text,text,uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_owc_discovery_r5(text,text,uuid,boolean),public.ac_owc_memberships_r5(text,text,uuid,boolean),public.ac_owc_catalogue_r5(text,text,uuid,boolean) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
