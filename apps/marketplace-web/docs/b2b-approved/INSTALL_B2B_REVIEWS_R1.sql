-- Additive B2B-only public reviews. Canonical catalogue and historical metadata remain unchanged.
BEGIN;
CREATE TABLE IF NOT EXISTS public.angelcare_marketplace_b2b_reviews_r1 (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 item_id uuid NOT NULL REFERENCES public.angelcare_marketplace_catalog_items(id),
 request_id uuid NOT NULL UNIQUE,
 visitor_hash text NOT NULL CHECK(length(visitor_hash)=64),
 display_name text NOT NULL CHECK(length(btrim(display_name)) BETWEEN 1 AND 80),
 rating integer NOT NULL CHECK(rating BETWEEN 1 AND 5),
 body text NOT NULL CHECK(length(btrim(body)) BETWEEN 10 AND 2400),
 locale text NOT NULL CHECK(locale IN ('fr','en','ar')),
 status text NOT NULL DEFAULT 'published' CHECK(status IN ('published','hidden')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ac_b2b_reviews_target_r1 ON public.angelcare_marketplace_b2b_reviews_r1(item_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS ac_b2b_reviews_visitor_r1 ON public.angelcare_marketplace_b2b_reviews_r1(visitor_hash,created_at DESC);
ALTER TABLE public.angelcare_marketplace_b2b_reviews_r1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.angelcare_marketplace_b2b_reviews_r1 FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.angelcare_marketplace_b2b_reviews_r1 TO service_role;
CREATE OR REPLACE FUNCTION public.ac_b2b_reviews_read_r1(p_item uuid,p_page integer DEFAULT 1,p_sort text DEFAULT 'newest',p_star integer DEFAULT 0) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE result jsonb;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.angelcare_marketplace_catalog_items c WHERE c.id=p_item AND c.status='published' AND c.kind IN ('service','solution','b2b','managed_solution','saas_module','audit','programme') AND c.experience_schema_key IN ('school-managed-programme','school-staff-reinforcement','hospitality-kids-programme','corporate-childcare-benefit','health-adjacent-programme','event-venue-programme','partner-os-plan','quality-check-assessment','custom-managed-solution')) THEN RAISE EXCEPTION 'REVIEW_TARGET_NOT_FOUND'; END IF;
 SELECT jsonb_build_object('rating',avg(rating),'count',count(*),'distribution',jsonb_build_array(count(*) FILTER(WHERE rating=5),count(*) FILTER(WHERE rating=4),count(*) FILTER(WHERE rating=3),count(*) FILTER(WHERE rating=2),count(*) FILTER(WHERE rating=1)),
 'page',greatest(1,least(p_page,10000)),'pageSize',3,'total',count(*) FILTER(WHERE p_star=0 OR rating=p_star)) INTO result FROM public.angelcare_marketplace_b2b_reviews_r1 WHERE item_id=p_item AND status='published';
 RETURN result||jsonb_build_object('rows',coalesce((SELECT jsonb_agg(row_to_json(x)) FROM (
 SELECT id,display_name AS "displayName",rating,body,locale,created_at AS "createdAt" FROM public.angelcare_marketplace_b2b_reviews_r1 WHERE item_id=p_item AND status='published' AND (p_star=0 OR rating=p_star)
 ORDER BY CASE WHEN p_sort='highest' THEN rating END DESC,CASE WHEN p_sort='lowest' THEN rating END ASC,created_at DESC,id OFFSET ((greatest(1,least(p_page,10000))-1)*3) LIMIT 3) x),'[]'::jsonb));
END $$;
CREATE OR REPLACE FUNCTION public.ac_b2b_review_submit_r1(p_item uuid,p_request uuid,p_visitor text,p_name text,p_rating integer,p_body text,p_locale text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE existing public.angelcare_marketplace_b2b_reviews_r1; created uuid;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.angelcare_marketplace_catalog_items c WHERE c.id=p_item AND c.status='published' AND c.kind IN ('service','solution','b2b','managed_solution','saas_module','audit','programme') AND c.experience_schema_key IN ('school-managed-programme','school-staff-reinforcement','hospitality-kids-programme','corporate-childcare-benefit','health-adjacent-programme','event-venue-programme','partner-os-plan','quality-check-assessment','custom-managed-solution')) THEN RAISE EXCEPTION 'REVIEW_TARGET_NOT_FOUND'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_visitor,41));
 SELECT * INTO existing FROM public.angelcare_marketplace_b2b_reviews_r1 WHERE request_id=p_request;
 IF FOUND THEN
  IF existing.item_id<>p_item OR existing.visitor_hash<>p_visitor OR existing.rating<>p_rating OR existing.body<>btrim(p_body) OR existing.display_name<>btrim(p_name) OR existing.locale<>p_locale THEN RAISE EXCEPTION 'REVIEW_REQUEST_CONFLICT'; END IF;
  RETURN jsonb_build_object('id',existing.id,'recorded',true);
 END IF;
 IF (SELECT count(*) FROM public.angelcare_marketplace_b2b_reviews_r1 WHERE visitor_hash=p_visitor AND created_at>now()-interval '10 minutes')>=5 THEN RAISE EXCEPTION 'REVIEW_RATE_LIMIT'; END IF;
 INSERT INTO public.angelcare_marketplace_b2b_reviews_r1(item_id,request_id,visitor_hash,display_name,rating,body,locale) VALUES(p_item,p_request,p_visitor,btrim(p_name),p_rating,btrim(p_body),p_locale) RETURNING id INTO created;
 RETURN jsonb_build_object('id',created,'recorded',true);
END $$;
REVOKE ALL ON FUNCTION public.ac_b2b_reviews_read_r1(uuid,integer,text,integer) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.ac_b2b_review_submit_r1(uuid,uuid,text,text,integer,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_b2b_reviews_read_r1(uuid,integer,text,integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.ac_b2b_review_submit_r1(uuid,uuid,text,text,integer,text,text) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
