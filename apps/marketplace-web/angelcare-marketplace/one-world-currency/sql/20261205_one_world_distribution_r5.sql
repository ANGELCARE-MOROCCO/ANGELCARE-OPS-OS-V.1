BEGIN;
CREATE TABLE IF NOT EXISTS public.ac_owc_distribution_r5 (
 item_id uuid PRIMARY KEY REFERENCES public.angelcare_marketplace_catalog_items(id) ON DELETE CASCADE,
 global_scope boolean NOT NULL DEFAULT false,
 include_countries text[] NOT NULL DEFAULT '{}', exclude_countries text[] NOT NULL DEFAULT '{}',
 include_regions text[] NOT NULL DEFAULT '{}', exclude_regions text[] NOT NULL DEFAULT '{}',
 include_currencies text[] NOT NULL DEFAULT '{}', exclude_currencies text[] NOT NULL DEFAULT '{}',
 formula text NOT NULL, updated_by text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ac_owc_distribution_r5 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ac_owc_distribution_r5 FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.ac_owc_distribution_r5 TO service_role;
CREATE OR REPLACE FUNCTION public.ac_owc_distribution_apply_r5(p_ids uuid[],p_rule jsonb,p_actor text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE n integer; f text:=p_rule->>'formula'; g boolean:=coalesce((p_rule->>'global_scope')::boolean,false);
 ic text[]:=ARRAY(SELECT jsonb_array_elements_text(coalesce(p_rule->'include_countries','[]')));
 ec text[]:=ARRAY(SELECT jsonb_array_elements_text(coalesce(p_rule->'exclude_countries','[]')));
 ir text[]:=ARRAY(SELECT jsonb_array_elements_text(coalesce(p_rule->'include_regions','[]')));
 er text[]:=ARRAY(SELECT jsonb_array_elements_text(coalesce(p_rule->'exclude_regions','[]')));
 iu text[]:=ARRAY(SELECT jsonb_array_elements_text(coalesce(p_rule->'include_currencies','[]')));
 eu text[]:=ARRAY(SELECT jsonb_array_elements_text(coalesce(p_rule->'exclude_currencies','[]')));
BEGIN
 IF coalesce(cardinality(p_ids),0)=0 OR coalesce(btrim(p_actor),'')='' OR f IS NULL THEN RAISE EXCEPTION 'Invalid distribution operation'; END IF;
 PERFORM pg_advisory_xact_lock(812734205);
 IF EXISTS(SELECT 1 FROM unnest(p_ids) x(id) LEFT JOIN public.angelcare_marketplace_catalog_items i ON i.id=x.id AND i.status='published' WHERE i.id IS NULL) THEN RAISE EXCEPTION 'Selection contains an unavailable offer'; END IF;
 IF f='native' THEN DELETE FROM public.ac_owc_distribution_r5 WHERE item_id=ANY(p_ids);
 ELSE
 IF NOT g AND cardinality(ic)+cardinality(ir)+cardinality(iu)=0 THEN RAISE EXCEPTION 'Select at least one inclusion'; END IF;
 IF EXISTS(SELECT 1 FROM unnest(ic||ec) x(code) WHERE NOT EXISTS(SELECT 1 FROM public.ac_owc_countries c WHERE c.code=x.code))
 OR EXISTS(SELECT 1 FROM unnest(ir||er) x(region) WHERE NOT EXISTS(SELECT 1 FROM public.ac_owc_countries c WHERE c.region=x.region))
 OR EXISTS(SELECT 1 FROM unnest(iu||eu) x(currency) WHERE NOT EXISTS(SELECT 1 FROM public.ac_owc_countries c WHERE c.currency=x.currency)) THEN RAISE EXCEPTION 'Unknown registry selection'; END IF;
 INSERT INTO public.ac_owc_distribution_r5(item_id,global_scope,include_countries,exclude_countries,include_regions,exclude_regions,include_currencies,exclude_currencies,formula,updated_by)
 SELECT DISTINCT id,g,ic,ec,ir,er,iu,eu,f,p_actor FROM unnest(p_ids) x(id)
 ON CONFLICT(item_id) DO UPDATE SET global_scope=excluded.global_scope,include_countries=excluded.include_countries,exclude_countries=excluded.exclude_countries,include_regions=excluded.include_regions,exclude_regions=excluded.exclude_regions,include_currencies=excluded.include_currencies,exclude_currencies=excluded.exclude_currencies,formula=excluded.formula,updated_by=excluded.updated_by,updated_at=now();
 END IF;
 GET DIAGNOSTICS n=ROW_COUNT;
 INSERT INTO public.ac_owc_audit(actor_id,action,entity,entity_id,after_value) VALUES(p_actor,'distribution.apply.r5','catalogue','bulk',jsonb_build_object('count',n,'formula',f));
 RETURN n;
END;$$;
REVOKE ALL ON FUNCTION public.ac_owc_distribution_apply_r5(uuid[],jsonb,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_owc_distribution_apply_r5(uuid[],jsonb,text) TO service_role;
-- Server-only effective allow/deny decisions; unknown visitor never matches a restrictive inclusion.
CREATE OR REPLACE FUNCTION public.ac_owc_distribution_decisions_r5(p_country text)
RETURNS TABLE(item_id uuid,allowed boolean) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT d.item_id, (d.global_scope OR coalesce(p_country=ANY(d.include_countries),false) OR coalesce(c.region=ANY(d.include_regions),false) OR coalesce(c.currency=ANY(d.include_currencies),false))
 AND NOT (coalesce(p_country=ANY(d.exclude_countries),false) OR coalesce(c.region=ANY(d.exclude_regions),false) OR coalesce(c.currency=ANY(d.exclude_currencies),false))
 AND (p_country IS NOT NULL OR cardinality(d.exclude_countries)+cardinality(d.exclude_regions)+cardinality(d.exclude_currencies)=0)
 FROM public.ac_owc_distribution_r5 d LEFT JOIN public.ac_owc_countries c ON c.code=p_country;
$$;
REVOKE ALL ON FUNCTION public.ac_owc_distribution_decisions_r5(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_owc_distribution_decisions_r5(text) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
