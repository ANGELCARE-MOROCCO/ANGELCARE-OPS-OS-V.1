-- Read-only verification. Discovery uses existing native authorities; no installation SQL is required.
SELECT key,data->>'liveHost' AS public_host,tenant_id,territory_id
FROM public.ac_dce_records WHERE kind='setting' AND key='kidflix-homepage' AND lifecycle<>'archived';
SELECT e.locale,count(*) AS public_experiences FROM public.ac_dce_records h
JOIN public.ac_dce_records x ON x.tenant_id IS NOT DISTINCT FROM h.tenant_id AND x.territory_id IS NOT DISTINCT FROM h.territory_id
JOIN public.ac_dce_editions e ON e.record_id=x.id AND e.tenant_id IS NOT DISTINCT FROM h.tenant_id AND e.territory_id IS NOT DISTINCT FROM h.territory_id
JOIN public.ac_dce_releases z ON z.id=e.active_release_id AND z.record_id=x.id AND z.tenant_id IS NOT DISTINCT FROM h.tenant_id AND z.territory_id IS NOT DISTINCT FROM h.territory_id
WHERE h.kind='setting' AND h.key='kidflix-homepage' AND h.lifecycle<>'archived'
 AND lower(h.data->>'liveHost')='my.angelcarehub.com'
 AND public.ac_kidflix_home('my.angelcarehub.com',e.locale)->>'configured'='true'
 AND x.kind IN ('experience','bundle') AND x.lifecycle<>'archived' AND z.state='published'
 AND z.manifest->>'editionLocale'=e.locale AND coalesce(z.manifest->'definition'->>'visibility','free')='free'
GROUP BY e.locale ORDER BY e.locale;
SELECT count(*) AS published_offers FROM public.ac_owc_discovery_r5(p_country=>NULL,p_territory_code=>NULL,p_territory_id=>NULL,p_native_all=>true) WHERE status='published';
SELECT public.jobkix_sitemap_page(1)->>'total' AS jobkix_public_urls;
SELECT value->>'publishedAt' AS sanila_published_at FROM public.angelcare_marketplace_configurations
WHERE config_key='sanila.world.sovereign.v1' AND territory_id IS NULL AND tenant_id IS NULL AND locale IS NULL;
