BEGIN;
-- MAD is the catalogue authority; historical USD reference rates retain their meaning.
ALTER TABLE public.ac_owc_configuration
 ADD COLUMN IF NOT EXISTS pricing_currency text NOT NULL DEFAULT 'MAD' CHECK(pricing_currency='MAD'),
 ADD COLUMN IF NOT EXISTS safe_zone_bp integer NOT NULL DEFAULT 0 CHECK(safe_zone_bp BETWEEN 0 AND 10000),
 ADD COLUMN IF NOT EXISTS max_age_days integer NOT NULL DEFAULT 7 CHECK(max_age_days BETWEEN 1 AND 90),
 ADD COLUMN IF NOT EXISTS allow_stale_display boolean NOT NULL DEFAULT false,
 ADD COLUMN IF NOT EXISTS last_sync_at timestamptz,
 ADD COLUMN IF NOT EXISTS last_sync_status text,
 ADD COLUMN IF NOT EXISTS last_sync_error text;
ALTER TABLE public.ac_owc_simulations ADD COLUMN IF NOT EXISTS base_mad text;
ALTER TABLE public.ac_owc_simulations ALTER COLUMN base_usd DROP NOT NULL;
-- One authorized operation; validation and rate replacement are in the same transaction.
CREATE OR REPLACE FUNCTION public.ac_owc_publish_rates_r4(p_rows jsonb,p_source text,p_label text,p_actor text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE b uuid; n integer;
BEGIN
 IF p_actor IS NULL OR btrim(p_actor)='' OR p_source NOT IN ('manual','csv','frankfurter')
 OR jsonb_typeof(p_rows)<>'array' OR jsonb_array_length(p_rows) NOT BETWEEN 1 AND 300
 THEN RAISE EXCEPTION 'Invalid rate publication'; END IF;
 PERFORM pg_advisory_xact_lock(812734201);
 IF EXISTS (SELECT 1 FROM jsonb_to_recordset(p_rows) AS x(currency text,rate numeric,observed_on date)
 WHERE currency IS NULL OR currency !~ '^[A-Z]{3}$' OR currency='USD' OR rate IS NULL OR rate<=0
 OR rate::text IN ('NaN','Infinity','-Infinity') OR scale(rate)>12 OR observed_on IS NULL OR observed_on>current_date)
 OR EXISTS (SELECT 1 FROM jsonb_to_recordset(p_rows) AS x(currency text,rate numeric,observed_on date)
 GROUP BY currency HAVING count(*)>1) THEN RAISE EXCEPTION 'Invalid or duplicate rate'; END IF;
 INSERT INTO public.ac_owc_rate_batches(source,status,label,created_by,approved_by,approved_at)
 VALUES(p_source,'active',p_label,p_actor,p_actor,now()) RETURNING id INTO b;
 -- Do not let an older provider observation replace a newer active observation.
 WITH incoming AS (SELECT * FROM jsonb_to_recordset(p_rows) AS x(currency text,rate numeric,observed_on date)),
 accepted AS (SELECT i.* FROM incoming i WHERE NOT EXISTS
 (SELECT 1 FROM public.ac_owc_rates r WHERE r.currency=i.currency AND r.status='active' AND r.observed_on>i.observed_on))
 INSERT INTO public.ac_owc_rates(batch_id,currency,rate,observed_on,source,status)
 SELECT b,currency,rate,observed_on,p_source,'staged' FROM accepted;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n=0 THEN DELETE FROM public.ac_owc_rate_batches WHERE id=b; RETURN jsonb_build_object('activated',0,'unchanged',true); END IF;
 UPDATE public.ac_owc_rates SET status='superseded' WHERE status='active'
 AND currency IN (SELECT currency FROM public.ac_owc_rates WHERE batch_id=b);
 UPDATE public.ac_owc_rates SET status='active' WHERE batch_id=b;
 UPDATE public.ac_owc_rate_batches q SET status='superseded' WHERE q.status='active' AND q.id<>b
 AND NOT EXISTS(SELECT 1 FROM public.ac_owc_rates r WHERE r.batch_id=q.id AND r.status='active');
 INSERT INTO public.ac_owc_audit(actor_id,action,entity,entity_id,after_value)
 VALUES(p_actor,'rates.publish.r4','rate_batch',b::text,jsonb_build_object('activated',n,'source',p_source));
 RETURN jsonb_build_object('batchId',b,'activated',n);
END;$$;
REVOKE ALL ON FUNCTION public.ac_owc_publish_rates_r4(jsonb,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_owc_publish_rates_r4(jsonb,text,text,text) TO service_role;
-- Live calculation projection: 1 MAD = USD-quote / USD-MAD.
CREATE OR REPLACE VIEW public.ac_owc_market_projection_r4 AS
SELECT c.code,c.name,c.region,c.currency,c.enabled,k.mode,k.pricing_currency,
 k.safe_zone_bp,k.max_age_days,k.allow_stale_display,
 CASE WHEN c.currency='MAD' THEN 1::numeric ELSE t.rate / NULLIF(m.rate,0) END AS mad_rate,
 CASE WHEN c.currency='MAD' THEN 0 ELSE COALESCE(mc.uplift_bp,mr.uplift_bp,mg.uplift_bp,c.uplift_bp,0) END AS margin_bp,
 CASE WHEN c.currency='MAD' THEN 0 ELSE k.safe_zone_bp END AS buffer_bp,
 CASE WHEN c.currency='MAD' THEN current_date WHEN c.currency='USD' THEN m.observed_on
 ELSE LEAST(t.observed_on,m.observed_on) END AS observed_on,
 CASE WHEN c.currency='MAD' THEN false WHEN m.rate IS NULL OR t.rate IS NULL THEN true
 WHEN c.currency='USD' THEN current_date-m.observed_on>k.max_age_days
 ELSE current_date-LEAST(t.observed_on,m.observed_on)>k.max_age_days END AS stale,
 t.id AS rate_id,
 m.rate::text AS mad_per_usd,t.rate::text AS target_per_usd,
 CASE WHEN c.currency='MAD' THEN '1' ELSE round(t.rate/NULLIF(m.rate,0)*(10000+COALESCE(mc.uplift_bp,mr.uplift_bp,mg.uplift_bp,c.uplift_bp,0)+k.safe_zone_bp)/10000,12)::text END AS effective_rate
FROM public.ac_owc_countries c CROSS JOIN public.ac_owc_configuration k
LEFT JOIN public.ac_owc_rates m ON m.currency='MAD' AND m.status='active'
LEFT JOIN public.ac_owc_rates t ON t.currency=c.currency AND t.status='active'
LEFT JOIN public.ac_owc_margin_rules mc ON mc.scope='country' AND mc.scope_key=c.code AND mc.enabled
LEFT JOIN public.ac_owc_margin_rules mr ON mr.scope='region' AND mr.scope_key=c.region AND mr.enabled
LEFT JOIN public.ac_owc_margin_rules mg ON mg.scope='global' AND mg.scope_key='*' AND mg.enabled
WHERE k.id=1;
REVOKE ALL ON public.ac_owc_market_projection_r4 FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.ac_owc_market_projection_r4 TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
