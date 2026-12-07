-- BD Network R1: independent numeric publication registry.
BEGIN;
SET LOCAL search_path=public,pg_temp;
CREATE TABLE IF NOT EXISTS public.ac_bd_network_r1(
 kind text NOT NULL CHECK(kind IN('product','service','academy','b2b')),
 entity_id uuid NOT NULL, reference text NOT NULL CHECK(reference ~ '^[0-9]{1,64}$'),
 updated_at timestamptz NOT NULL DEFAULT now(), updated_by text NOT NULL, PRIMARY KEY(kind,entity_id)
);
CREATE TABLE IF NOT EXISTS public.ac_bd_manifests_r1(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor text NOT NULL,
 items jsonb NOT NULL CHECK(jsonb_typeof(items)='array'), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.ac_bd_audit_r1(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor text NOT NULL,
 manifest_id uuid, changes jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
-- Native invalidation signal contains no reference, identity, agreement or actor data.
CREATE TABLE IF NOT EXISTS public.ac_bd_revision_r1(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 revision bigint NOT NULL DEFAULT 0
);
INSERT INTO public.ac_bd_revision_r1(singleton) VALUES(true) ON CONFLICT DO NOTHING;
ALTER TABLE public.ac_bd_revision_r1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ac_bd_revision_r1 FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.ac_bd_revision_r1 TO anon,authenticated;
GRANT SELECT,UPDATE ON public.ac_bd_revision_r1 TO service_role;
DROP POLICY IF EXISTS bd_revision_public_read ON public.ac_bd_revision_r1;
CREATE POLICY bd_revision_public_read ON public.ac_bd_revision_r1 FOR SELECT TO anon,authenticated USING(true);
DO $realtime$
BEGIN
 IF EXISTS(SELECT 1 FROM pg_publication WHERE pubname='supabase_realtime' AND NOT puballtables)
 AND NOT EXISTS(SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='ac_bd_revision_r1') THEN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.ac_bd_revision_r1;
 END IF;
END $realtime$;
ALTER TABLE public.ac_bd_network_r1 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ac_bd_manifests_r1 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ac_bd_audit_r1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ac_bd_network_r1,public.ac_bd_manifests_r1,public.ac_bd_audit_r1 FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.ac_bd_network_r1 TO service_role;
GRANT SELECT,INSERT ON public.ac_bd_manifests_r1,public.ac_bd_audit_r1 TO service_role;
GRANT USAGE,SELECT ON SEQUENCE public.ac_bd_audit_r1_id_seq TO service_role;

CREATE OR REPLACE VIEW public.ac_bd_entities_r1 WITH(security_barrier=true) AS
 SELECT CASE i.experience_schema_key
 WHEN 'home-childcare-one-time' THEN 'service'
 WHEN 'home-childcare-recurring' THEN 'service'
 WHEN 'school-pickup-care' THEN 'service'
 WHEN 'overnight-extended-care' THEN 'service'
 WHEN 'emergency-last-minute-care' THEN 'service'
 WHEN 'hotel-travel-childcare' THEN 'service'
 WHEN 'events-group-childcare' THEN 'service'
 WHEN 'holiday-excursion-programme' THEN 'service'
 WHEN 'montessori-home-service' THEN 'service'
 WHEN 'learning-homework-support' THEN 'service'
 WHEN 'non-medical-support-service' THEN 'service'
 WHEN 'flashcards-learning-product' THEN 'product'
 WHEN 'montessori-development-kit' THEN 'product'
 WHEN 'development-game' THEN 'product'
 WHEN 'activity-subscription-box' THEN 'product'
 WHEN 'digital-learning-resource' THEN 'product'
 WHEN 'preschool-admission' THEN 'academy'
 WHEN 'academy-course' THEN 'academy'
 WHEN 'academy-cohort' THEN 'academy'
 WHEN 'certification-pathway' THEN 'academy'
 WHEN 'parent-workshop' THEN 'academy'
 WHEN 'institutional-training' THEN 'academy'
 WHEN 'school-managed-programme' THEN 'b2b'
 WHEN 'school-staff-reinforcement' THEN 'b2b'
 WHEN 'hospitality-kids-programme' THEN 'b2b'
 WHEN 'corporate-childcare-benefit' THEN 'b2b'
 WHEN 'health-adjacent-programme' THEN 'b2b'
 WHEN 'event-venue-programme' THEN 'b2b'
 WHEN 'partner-os-plan' THEN 'b2b'
 WHEN 'quality-check-assessment' THEN 'b2b'
 WHEN 'custom-managed-solution' THEN 'b2b'
 ELSE CASE WHEN i.kind IN ('product','kit') THEN 'product' WHEN i.kind='training' THEN 'academy' WHEN i.kind='service' THEN 'service' ELSE 'b2b' END END AS kind,
 i.id AS entity_id,coalesce(nullif(i.name_fr,''),nullif(i.name_en,''),nullif(i.name_ar,''),i.id::text) AS title,
 coalesce(i.experience_schema_key,i.kind::text) AS category,''::text AS seller
 FROM public.angelcare_marketplace_catalog_items i WHERE i.status='published';

CREATE OR REPLACE VIEW public.ac_bd_inventory_r1 WITH(security_barrier=true) AS
 SELECT e.*,r.reference FROM public.ac_bd_entities_r1 e LEFT JOIN public.ac_bd_network_r1 r USING(kind,entity_id);
REVOKE ALL ON public.ac_bd_entities_r1,public.ac_bd_inventory_r1 FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.ac_bd_entities_r1,public.ac_bd_inventory_r1 TO service_role;

-- Private projection. Public resolution is through the country-aware server action.
CREATE OR REPLACE VIEW public.ac_bd_public_r1 WITH(security_barrier=true) AS
 SELECT e.kind||':'||e.entity_id::text AS lookup_key,r.reference,e.entity_id
 FROM public.ac_bd_entities_r1 e JOIN public.ac_bd_network_r1 r USING(kind,entity_id);
REVOKE ALL ON public.ac_bd_public_r1 FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.ac_bd_public_r1 TO service_role;

CREATE OR REPLACE FUNCTION public.ac_bd_export_r1(p_actor text,p_keys jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE v_items jsonb; v_id uuid; n integer;
BEGIN
 IF nullif(p_actor,'') IS NULL OR jsonb_typeof(p_keys) IS DISTINCT FROM 'array' OR jsonb_array_length(p_keys)=0 THEN RAISE EXCEPTION 'BD_SELECTION_REQUIRED'; END IF;
 SELECT count(*),jsonb_agg(jsonb_build_object('kind',e.kind,'id',e.entity_id,'title',e.title,'reference',coalesce(e.reference,'')) ORDER BY k.ord)
 INTO n,v_items FROM jsonb_array_elements(p_keys) WITH ORDINALITY k(v,ord)
 JOIN public.ac_bd_inventory_r1 e ON e.kind=k.v->>'kind' AND e.entity_id=(k.v->>'id')::uuid;
 IF n<>jsonb_array_length(p_keys) OR n<>(SELECT count(DISTINCT (v->>'kind',v->>'id')) FROM jsonb_array_elements(p_keys) v) THEN RAISE EXCEPTION 'BD_SELECTION_CHANGED'; END IF;
 INSERT INTO public.ac_bd_manifests_r1(actor,items) VALUES(p_actor,v_items) RETURNING id INTO v_id;
 RETURN jsonb_build_object('id',v_id,'items',v_items);
END $$;

CREATE OR REPLACE FUNCTION public.ac_bd_publish_r1(p_actor text,p_manifest uuid,p_rows jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE m jsonb; input jsonb; n integer; changes jsonb; changed integer;
BEGIN
 IF nullif(p_actor,'') IS NULL OR jsonb_typeof(p_rows) IS DISTINCT FROM 'array' OR jsonb_array_length(p_rows)=0 THEN RAISE EXCEPTION 'BD_ROWS_REQUIRED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ac_bd_network_r1'));
 IF p_manifest IS NOT NULL THEN
  SELECT items INTO m FROM public.ac_bd_manifests_r1 WHERE id=p_manifest AND actor=p_actor;
  IF NOT FOUND OR jsonb_array_length(m)<>jsonb_array_length(p_rows) THEN RAISE EXCEPTION 'BD_MANIFEST_MISMATCH'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(m) WITH ORDINALITY a(v,i) JOIN jsonb_array_elements(p_rows) WITH ORDINALITY b(v,i) USING(i) WHERE a.v->>'title' IS DISTINCT FROM b.v->>'title') THEN RAISE EXCEPTION 'BD_TITLE_ORDER_CHANGED'; END IF;
  SELECT jsonb_agg(jsonb_build_object('kind',a.v->>'kind','id',a.v->>'id','reference',b.v->>'reference') ORDER BY a.i)
  INTO input FROM jsonb_array_elements(m) WITH ORDINALITY a(v,i) JOIN jsonb_array_elements(p_rows) WITH ORDINALITY b(v,i) USING(i);
 ELSE input:=p_rows; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(input) x WHERE jsonb_typeof(x->'reference') IS DISTINCT FROM 'string' OR x->>'reference' !~ '^([0-9]{1,64})?$') THEN RAISE EXCEPTION 'BD_REFERENCE_MUST_BE_DIGITS_OR_BLANK'; END IF;
 n:=jsonb_array_length(input);
 IF n<>(SELECT count(DISTINCT (x->>'kind',x->>'id')) FROM jsonb_array_elements(input) x) OR n<>(SELECT count(*) FROM jsonb_array_elements(input) x JOIN public.ac_bd_entities_r1 e ON e.kind=x->>'kind' AND e.entity_id=(x->>'id')::uuid) THEN RAISE EXCEPTION 'BD_PUBLIC_SELECTION_CHANGED'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('kind',x->>'kind','id',x->>'id','before',r.reference,'after',nullif(x->>'reference',''))),'[]'::jsonb)
 INTO changes FROM jsonb_array_elements(input) x LEFT JOIN public.ac_bd_network_r1 r ON r.kind=x->>'kind' AND r.entity_id=(x->>'id')::uuid
 WHERE r.reference IS DISTINCT FROM nullif(x->>'reference','');
 DELETE FROM public.ac_bd_network_r1 r USING jsonb_array_elements(changes) x WHERE r.kind=x->>'kind' AND r.entity_id=(x->>'id')::uuid AND x->>'after' IS NULL;
 IF to_regclass('public.ac_bd_rules_r1') IS NOT NULL THEN
  EXECUTE $stop$UPDATE public.ac_bd_rules_r1 r SET state='stopped',finished_at=clock_timestamp() FROM jsonb_array_elements($1) x WHERE r.kind=x->>'kind' AND r.entity_id=(x->>'id')::uuid AND x->>'after' IS NULL AND r.state IN ('running','waiting_reference','waiting_entity','waiting_positive_base')$stop$ USING changes;
 END IF;
 INSERT INTO public.ac_bd_network_r1(kind,entity_id,reference,updated_by)
 SELECT x->>'kind',(x->>'id')::uuid,x->>'after',p_actor FROM jsonb_array_elements(changes) x WHERE x->>'after' IS NOT NULL
 ON CONFLICT(kind,entity_id) DO UPDATE SET reference=excluded.reference,updated_by=excluded.updated_by,updated_at=now();
 changed:=jsonb_array_length(changes);
 IF changed>0 THEN
  INSERT INTO public.ac_bd_audit_r1(actor,manifest_id,changes) VALUES(p_actor,p_manifest,changes);
  UPDATE public.ac_bd_revision_r1 SET revision=revision+1 WHERE singleton;
 END IF;
 RETURN jsonb_build_object('published',true,'processed',n,'changed',changed);
END $$;
REVOKE ALL ON FUNCTION public.ac_bd_export_r1(text,jsonb),public.ac_bd_publish_r1(text,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_bd_export_r1(text,jsonb),public.ac_bd_publish_r1(text,uuid,jsonb) TO service_role;

-- The same native filter contract drives pages, export and bulk mutation.
CREATE OR REPLACE FUNCTION public.ac_bd_registry_filter_r1(p_filter jsonb)
RETURNS SETOF public.ac_bd_inventory_r1 LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $fn$
 SELECT i.* FROM public.ac_bd_inventory_r1 i
 WHERE (coalesce(p_filter->>'kind','catalogue')='catalogue' OR i.kind=p_filter->>'kind')
 AND (coalesce(jsonb_array_length(p_filter->'categories'),0)=0 OR i.category IN (SELECT jsonb_array_elements_text(p_filter->'categories')))
 AND (coalesce(p_filter->>'state','all')='all' OR (p_filter->>'state'='assigned' AND i.reference IS NOT NULL) OR (p_filter->>'state'='empty' AND i.reference IS NULL))
 AND (coalesce(p_filter->>'q','')='' OR strpos(lower(concat_ws(' ',i.title,i.category,i.reference)),lower(p_filter->>'q'))>0)
$fn$;
CREATE OR REPLACE FUNCTION public.ac_bd_registry_read_r1(p_filter jsonb,p_page integer,p_size integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $fn$
DECLARE result jsonb;
BEGIN
 IF p_page IS NULL OR p_page<0 OR p_size IS NULL OR p_size NOT IN(50,100,500,1000) THEN RAISE EXCEPTION 'BD_PAGE_INVALID'; END IF;
 WITH f AS MATERIALIZED (SELECT * FROM public.ac_bd_registry_filter_r1(p_filter)),
 page AS (SELECT * FROM f ORDER BY kind,entity_id OFFSET p_page::bigint*p_size LIMIT p_size)
 SELECT jsonb_build_object(
 'rows',coalesce((SELECT jsonb_agg(to_jsonb(page) ORDER BY kind,entity_id) FROM page),'[]'::jsonb),
 'total',(SELECT count(*) FROM f),
 'inventory',(SELECT count(*) FROM public.ac_bd_inventory_r1),
 'assigned',(SELECT count(*) FROM public.ac_bd_inventory_r1 WHERE reference IS NOT NULL),
 'domainTotal',(SELECT count(*) FROM public.ac_bd_inventory_r1 i WHERE coalesce(p_filter->>'kind','catalogue')='catalogue' OR i.kind=p_filter->>'kind'),
 'categories',coalesce((SELECT jsonb_agg(category ORDER BY category) FROM (SELECT DISTINCT category FROM public.ac_bd_inventory_r1 i WHERE coalesce(p_filter->>'kind','catalogue')='catalogue' OR i.kind=p_filter->>'kind') c),'[]'::jsonb)
 ) INTO result;
 RETURN result;
END $fn$;
CREATE OR REPLACE FUNCTION public.ac_bd_registry_keys_r1(p_selector jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $fn$
DECLARE keys jsonb;
BEGIN
 IF p_selector->>'type'='keys' THEN keys:=p_selector->'keys';
 ELSIF p_selector->>'type'='filter' THEN
 SELECT coalesce(jsonb_agg(jsonb_build_object('kind',kind,'id',entity_id) ORDER BY kind,entity_id),'[]'::jsonb) INTO keys FROM public.ac_bd_registry_filter_r1(p_selector->'filter');
 ELSE RAISE EXCEPTION 'BD_SELECTION_INVALID'; END IF;
 IF jsonb_typeof(keys) IS DISTINCT FROM 'array' OR jsonb_array_length(keys)=0 THEN RAISE EXCEPTION 'BD_SELECTION_REQUIRED'; END IF;
 RETURN keys;
END $fn$;
CREATE OR REPLACE FUNCTION public.ac_bd_registry_export_r1(p_actor text,p_selector jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $fn$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('ac_bd_network_r1'));
 RETURN public.ac_bd_export_r1(p_actor,public.ac_bd_registry_keys_r1(p_selector));
END $fn$;
CREATE OR REPLACE FUNCTION public.ac_bd_registry_bulk_r1(p_actor text,p_selector jsonb,p_reference text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $fn$
DECLARE input jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('ac_bd_network_r1'));
 SELECT jsonb_agg(x||jsonb_build_object('reference',p_reference)) INTO input FROM jsonb_array_elements(public.ac_bd_registry_keys_r1(p_selector)) x;
 RETURN public.ac_bd_publish_r1(p_actor,NULL,input);
END $fn$;
REVOKE ALL ON FUNCTION public.ac_bd_registry_filter_r1(jsonb),public.ac_bd_registry_read_r1(jsonb,integer,integer),public.ac_bd_registry_keys_r1(jsonb),public.ac_bd_registry_export_r1(text,jsonb),public.ac_bd_registry_bulk_r1(text,jsonb,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_bd_registry_filter_r1(jsonb),public.ac_bd_registry_read_r1(jsonb,integer,integer),public.ac_bd_registry_keys_r1(jsonb),public.ac_bd_registry_export_r1(text,jsonb),public.ac_bd_registry_bulk_r1(text,jsonb,text) TO service_role;

DO $verify$
BEGIN
 IF has_table_privilege('anon','public.ac_bd_network_r1','SELECT') OR has_table_privilege('anon','public.ac_bd_manifests_r1','SELECT') OR has_function_privilege('authenticated','public.ac_bd_publish_r1(text,uuid,jsonb)','EXECUTE') THEN RAISE EXCEPTION 'BD_SECURITY_FAILED'; END IF;
 IF has_table_privilege('anon','public.ac_bd_public_r1','SELECT') THEN RAISE EXCEPTION 'BD_PUBLIC_READ_FAILED'; END IF;
 PERFORM count(*) FROM public.ac_bd_inventory_r1;
 PERFORM count(*) FROM public.ac_bd_public_r1;
 RAISE NOTICE 'ANGELCARE_BD_NETWORK_R1_SCHEMA_PASS';
END $verify$;
NOTIFY pgrst,'reload schema';
COMMIT;
SELECT 'ANGELCARE_BD_NETWORK_R1_DATABASE_COMMITTED_PASS' AS result;
