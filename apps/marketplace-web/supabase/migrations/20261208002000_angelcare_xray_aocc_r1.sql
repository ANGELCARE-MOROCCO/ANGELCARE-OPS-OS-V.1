-- Read-only AOCC reporting authority. No ingestion or public policy changes.
BEGIN;
CREATE OR REPLACE FUNCTION public.ac_xray_aocc_label_r1(p text)
RETURNS text LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path=pg_catalog AS $$
 SELECT CASE WHEN p IS NULL OR btrim(p)='' THEN 'Non renseigné'
 WHEN length(p)>100 OR p ~* '(@|[?=&#:]|[0-9a-f]{8}-[0-9a-f]{4}-|[0-9a-f]{24,}|([0-9]{1,3}\.){3}[0-9]{1,3}|[0-9]{7,}|[0-9][0-9 .()+-]{7,}[0-9]|https?://)' THEN '[Masqué]'
 ELSE regexp_replace(p,'[[:cntrl:]]','','g') END
$$;
CREATE OR REPLACE FUNCTION public.ac_xray_aocc_route_r1(p text)
RETURNS text LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path=pg_catalog AS $$
 SELECT CASE WHEN p IS NULL THEN 'Non renseigné' ELSE
 coalesce('/'||string_agg(CASE WHEN lower(s) IN ('angelcare-marketplace','fr','en','ar','marketplace','products','product','produits','services','service','academy','courses','course','b2b','solutions','sanila','partner-os','kidflix','jobkix','cart','checkout','booking','orders','search','contact','families','account','legal','privacy','terms','cookies','home','catalog','catalogue','professionals','hospitality','partners','development','kits','health','enterprise','quality-check','storefront','detail','item','confirmation','success') THEN lower(s) ELSE ':segment' END,'/' ORDER BY ord),'/') END
 FROM regexp_split_to_table(split_part(split_part(coalesce(p,''),'?',1),'#',1),'/') WITH ORDINALITY AS t(s,ord) WHERE s<>''
$$;
CREATE OR REPLACE FUNCTION public.ac_xray_aocc_period_r1(p_start timestamptz,p_end timestamptz,p_gran text,p_zone text,p_filter jsonb,p_detail boolean)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,public AS $$
WITH settings AS (
 SELECT (p_filter - 'country')='{}'::jsonb AS coarse,
 CASE WHEN p_start=date_trunc('minute',p_start) THEN p_start ELSE date_trunc('minute',p_start)+interval '1 minute' END AS minute_start,
 date_trunc('minute',p_end) AS minute_end
), raw AS MATERIALIZED (
 SELECT e.id,e.created_at,e.event_type, nullif(e.session_key,'') sid,
 nullif(e.metadata->>'visitorKey','') vid,e.customer_account_id IS NOT NULL AS known,
 CASE WHEN upper(coalesce(e.metadata#>>'{network,countryCode}',''))~'^[A-Z]{2}$' THEN upper(e.metadata#>>'{network,countryCode}') ELSE '??' END AS country,
 public.ac_xray_aocc_route_r1(e.pathname) AS route,
 public.ac_xray_aocc_label_r1(e.device_class) AS device,
 public.ac_xray_aocc_label_r1(e.metadata#>>'{device,browser}') AS browser,
 public.ac_xray_aocc_label_r1(e.metadata#>>'{network,region}') AS region,
 public.ac_xray_aocc_label_r1(e.metadata#>>'{network,city}') AS city,
 public.ac_xray_aocc_label_r1(e.metadata#>>'{traffic,source}') AS source,
 public.ac_xray_aocc_label_r1(e.metadata#>>'{traffic,medium}') AS medium,
 public.ac_xray_aocc_label_r1(e.metadata#>>'{traffic,campaign}') AS campaign,
 public.ac_xray_aocc_label_r1(e.metadata#>>'{traffic,referrerDomain}') AS referrer,
 public.ac_xray_aocc_label_r1(e.metadata#>>'{firstTouch,source}') AS first_touch,
 public.ac_xray_aocc_label_r1(e.metadata#>>'{lastTouch,source}') AS last_touch,
 CASE WHEN e.metadata->>'intent' IN ('browse','product','service','course','booking','cart','checkout','order','quote','contact','demo','search','support') THEN e.metadata->>'intent' ELSE 'Non renseigné' END AS intent,
 CASE WHEN e.metadata->>'businessEvent' IN ('order.created','order.paid','order.observed','order.failed','checkout.completed','checkout.started','checkout.failed','checkout.price_resolved','checkout.price_failed','booking.confirmed','booking.started','booking.observed','booking.failed','booking.availability_viewed','booking.availability_failed','cart.opened','cart.item_added','cart.item_removed','cart.failed','quote.submitted','quote.observed','quote.failed','contact.submitted','contact.failed','demo.submitted','demo.failed','course.enrollment','course.enrollment_failed','search.results','search.failed') THEN e.metadata->>'businessEvent' ELSE 'Autre / absent' END AS business,
 (e.event_type='xray_api_call' AND (e.metadata->>'status'~'^[45][0-9]{2}$' OR e.metadata->>'ok'='false')) AS api_failure,
 CASE WHEN e.metadata->>'lcpMs'~'^[0-9]{1,8}(\.[0-9]{1,3})?$' THEN (e.metadata->>'lcpMs')::numeric END AS lcp,
 CASE WHEN e.metadata->>'inpMs'~'^[0-9]{1,8}(\.[0-9]{1,3})?$' THEN (e.metadata->>'inpMs')::numeric END AS inp,
 CASE WHEN e.event_type='xray_api_call' AND e.metadata->>'durationMs'~'^[0-9]{1,8}(\.[0-9]{1,3})?$' THEN (e.metadata->>'durationMs')::numeric END AS latency,
 CASE WHEN e.metadata->>'batchIndex'~'^[0-9]{1,5}$' THEN (e.metadata->>'batchIndex')::integer ELSE 0 END AS seq
 FROM public.angelcare_marketplace_live_experience_interactions e
 WHERE e.event_type LIKE 'xray_%' AND e.created_at>=p_start AND e.created_at<p_end
 AND (NOT p_filter?'country' OR CASE WHEN upper(coalesce(e.metadata#>>'{network,countryCode}',''))~'^[A-Z]{2}$' THEN upper(e.metadata#>>'{network,countryCode}') ELSE '??' END=p_filter->>'country')
 AND (NOT p_filter?'device' OR e.device_class=p_filter->>'device')
 AND (NOT p_filter?'route' OR strpos(e.pathname,p_filter->>'route')>0)
 AND (NOT p_filter?'source' OR e.metadata#>>'{traffic,source}'=p_filter->>'source')
 AND (NOT p_filter?'campaign' OR e.metadata#>>'{traffic,campaign}'=p_filter->>'campaign')
 AND (NOT p_filter?'locale' OR e.locale=p_filter->>'locale')
 AND (NOT p_filter?'event' OR e.event_type='xray_'||(p_filter->>'event'))
 AND (NOT p_filter?'intent' OR e.metadata->>'intent'=p_filter->>'intent')
), rows AS MATERIALIZED (
 SELECT *, (event_type IN ('xray_error','xray_resource_error','xray_dead_click','xray_rage_click','xray_form_invalid') OR api_failure) AS risk,
 (business ~ '^(order\.(created|paid)|checkout\.completed|booking\.confirmed|quote\.submitted|contact\.submitted|demo\.submitted)$') AS commerce,
 (intent IN ('cart','checkout','order','booking','quote','demo','contact')) AS high_intent
 FROM raw
), page_min AS MATERIALIZED (
 SELECT bucket,country,channel,n FROM public.ac_xray_r14_pages,settings WHERE coarse AND bucket>=minute_start AND bucket<minute_end
 AND (NOT p_filter?'country' OR country=p_filter->>'country')
 UNION ALL
 SELECT bucket,country,'browser',page_signals FROM public.angelcare_xray_page_counts_r13,settings WHERE coarse AND bucket>=minute_start AND bucket<minute_end
 AND (NOT p_filter?'country' OR country=p_filter->>'country')
), geo AS (
 SELECT country code,count(*) events,count(DISTINCT sid) sessions,count(DISTINCT sid) FILTER(WHERE high_intent) intent,count(*) FILTER(WHERE commerce) commerce,count(*) FILTER(WHERE risk) risk FROM rows GROUP BY country
), coarse_geo AS (
 SELECT country code,sum(n) FILTER(WHERE channel='origin') origin,sum(n) FILTER(WHERE channel='browser') pages FROM page_min GROUP BY country
), countries AS (
 SELECT coalesce(g.code,c.code) code,coalesce(g.events,0) events,coalesce(g.sessions,0) sessions,coalesce(g.intent,0) intent,coalesce(g.commerce,0) commerce,coalesce(g.risk,0) risk,
 CASE WHEN (SELECT coarse FROM settings) THEN coalesce(c.origin,0) END origin,CASE WHEN (SELECT coarse FROM settings) THEN coalesce(c.pages,0) END pages
 FROM geo g FULL JOIN coarse_geo c USING(code)
), dispatch_geo AS (
 SELECT country code,count(*) events,count(DISTINCT sid) sessions,count(DISTINCT sid) FILTER(WHERE high_intent) intent,count(*) FILTER(WHERE commerce) commerce,count(*) FILTER(WHERE risk) risk FROM rows WHERE created_at<least(p_end,date_trunc('day',p_start,'UTC')+interval '1 day') GROUP BY country
), dispatch_page AS (
 SELECT country code,sum(n) FILTER(WHERE channel='origin') origin,sum(n) FILTER(WHERE channel='browser') pages FROM page_min WHERE bucket<least(p_end,date_trunc('day',p_start,'UTC')+interval '1 day') GROUP BY country
), dispatch_countries AS (
 SELECT coalesce(g.code,c.code) code,coalesce(g.events,0) events,coalesce(g.sessions,0) sessions,coalesce(g.intent,0) intent,coalesce(g.commerce,0) commerce,coalesce(g.risk,0) risk,
 CASE WHEN (SELECT coarse FROM settings) THEN coalesce(c.origin,0) END origin,CASE WHEN (SELECT coarse FROM settings) THEN coalesce(c.pages,0) END pages
 FROM dispatch_geo g FULL JOIN dispatch_page c USING(code)
), timed AS (
 SELECT CASE WHEN p_gran='hour' THEN date_trunc('hour',created_at,'UTC') ELSE date_trunc(p_gran,created_at,p_zone) END bucket,count(*) events,count(DISTINCT sid) sessions,count(*) FILTER(WHERE commerce) commerce,count(*) FILTER(WHERE risk) risk FROM rows GROUP BY 1
), page_time AS (
 SELECT CASE WHEN p_gran='hour' THEN date_trunc('hour',bucket,'UTC') ELSE date_trunc(p_gran,bucket,p_zone) END period,sum(n) FILTER(WHERE channel='origin') origin,sum(n) FILTER(WHERE channel='browser') pages FROM page_min GROUP BY 1
), timeline AS (
 SELECT coalesce(t.bucket,c.period) bucket,coalesce(t.events,0) events,coalesce(t.sessions,0) sessions,coalesce(t.commerce,0) commerce,coalesce(t.risk,0) risk,
 CASE WHEN (SELECT coarse FROM settings) THEN coalesce(c.origin,0) END origin,CASE WHEN (SELECT coarse FROM settings) THEN coalesce(c.pages,0) END pages FROM timed t FULL JOIN page_time c ON c.period=t.bucket
), hour_raw AS (
 SELECT date_trunc('hour',created_at,'UTC') bucket,count(*) events,count(DISTINCT sid) sessions FROM rows WHERE created_at<least(p_end,date_trunc('day',p_start,'UTC')+interval '1 day') GROUP BY 1
), hour_page AS (
 SELECT date_trunc('hour',bucket,'UTC') period,sum(n) FILTER(WHERE channel='origin') origin,sum(n) FILTER(WHERE channel='browser') pages FROM page_min WHERE bucket<least(p_end,date_trunc('day',p_start,'UTC')+interval '1 day') GROUP BY 1
), hours AS (
 SELECT coalesce(t.bucket,c.period) bucket,coalesce(t.events,0) events,coalesce(t.sessions,0) sessions,CASE WHEN (SELECT coarse FROM settings) THEN coalesce(c.origin,0) END origin,CASE WHEN (SELECT coarse FROM settings) THEN coalesce(c.pages,0) END pages FROM hour_raw t FULL JOIN hour_page c ON c.period=t.bucket
), country_day AS (
 SELECT date_trunc('day',created_at,p_zone) bucket,country code,count(DISTINCT sid) sessions,count(*) events FROM rows GROUP BY 1,2
), locations AS (
 SELECT country code,region,city,count(DISTINCT sid) sessions,count(*) events FROM rows WHERE country<>'??' AND city NOT IN ('Non renseigné','[Masqué]') GROUP BY 1,2,3 HAVING count(DISTINCT sid)>=3
), detail AS MATERIALIZED (
 SELECT * FROM rows WHERE p_detail ORDER BY created_at DESC,id DESC LIMIT 10000
), sessions AS MATERIALIZED (
 SELECT sid,min(created_at) first_at,max(created_at) last_at,count(*) events,count(*) FILTER(WHERE event_type='xray_page_view') views,bool_or(known) known,
 (array_agg(country ORDER BY created_at DESC,seq DESC,id DESC))[1] country,
 (array_agg(device ORDER BY created_at DESC,seq DESC,id DESC))[1] device,
 (array_agg(browser ORDER BY created_at DESC,seq DESC,id DESC))[1] browser,
 (array_agg(route ORDER BY created_at,seq,id))[1] entry,
 (array_agg(route ORDER BY created_at DESC,seq DESC,id DESC))[1] last_route,
 round(extract(epoch FROM max(created_at)-min(created_at))) duration_seconds,
 count(*) FILTER(WHERE risk) risk,count(*) FILTER(WHERE commerce) commerce
 FROM detail WHERE sid IS NOT NULL GROUP BY sid
), session_export AS (
 SELECT row_number() OVER(ORDER BY last_at DESC,sid) AS dossier,first_at,last_at,events,views,known,country,device,browser,entry,last_route,duration_seconds,risk,commerce FROM sessions
), routes AS (
 SELECT route,count(*) events,count(DISTINCT sid) sessions,count(*) FILTER(WHERE risk) risk FROM detail GROUP BY route
), page_steps AS (
 SELECT sid,route,lag(route) OVER(PARTITION BY sid ORDER BY created_at,seq,id) previous FROM detail WHERE sid IS NOT NULL AND event_type='xray_page_view'
), transitions AS (SELECT previous AS "from",route AS "to",count(*) n FROM page_steps WHERE previous IS NOT NULL AND previous<>route GROUP BY 1,2),
 dims AS (
 SELECT d.dimension,d.label,count(*) n FROM detail CROSS JOIN LATERAL(VALUES ('source',source),('medium',medium),('campaign',campaign),('referrer',referrer),('first_touch',first_touch),('last_touch',last_touch),('device',device),('browser',browser),('intent',intent),('event',event_type),('business',business)) d(dimension,label) GROUP BY 1,2
), cross_dims AS (
 SELECT 'commerce_source' dimension,source label,count(*) n FROM detail WHERE commerce GROUP BY source
 UNION ALL SELECT 'risk_device',device,count(*) FROM detail WHERE risk GROUP BY device
 UNION ALL SELECT 'entry',entry,count(*) FROM sessions GROUP BY entry
 UNION ALL SELECT 'last_route',last_route,count(*) FROM sessions GROUP BY last_route
), all_dims AS (
 SELECT dimension,CASE WHEN dimension IN ('source','medium','campaign','referrer','first_touch','last_touch','commerce_source') AND n<3 AND label NOT IN ('Non renseigné','[Masqué]') THEN '[Faible effectif masqué]' ELSE label END AS label,sum(n) n
 FROM (SELECT * FROM dims UNION ALL SELECT * FROM cross_dims) d GROUP BY 1,2
),
 live AS (
 SELECT country code,count(*) active FROM public.ac_xray_r14_sessions,settings WHERE p_detail AND coarse AND last_seen>=statement_timestamp()-interval '90 seconds' AND last_seen<=statement_timestamp() AND kind<>'xray_exit' AND (NOT p_filter?'country' OR country=p_filter->>'country') GROUP BY country
)
SELECT jsonb_build_object(
 'from',p_start,'to',p_end,'coarse',(SELECT coarse FROM settings),'minuteFrom',(SELECT minute_start FROM settings),'minuteTo',(SELECT minute_end FROM settings),
 'events',(SELECT count(*) FROM rows),'sessions',(SELECT count(DISTINCT sid) FROM rows),'known',(SELECT count(DISTINCT sid) FROM rows WHERE known),'visitors',(SELECT count(DISTINCT vid) FROM rows),'unlinkedEvents',(SELECT count(*) FROM rows WHERE sid IS NULL),
 'origin',(SELECT CASE WHEN (SELECT coarse FROM settings) THEN coalesce(sum(n) FILTER(WHERE channel='origin'),0) END FROM page_min),
 'pages',(SELECT CASE WHEN (SELECT coarse FROM settings) THEN coalesce(sum(n) FILTER(WHERE channel='browser'),0) END FROM page_min),
 'commerce',(SELECT count(*) FROM rows WHERE commerce),'risk',(SELECT count(*) FROM rows WHERE risk),'intent',(SELECT count(DISTINCT sid) FROM rows WHERE high_intent),
 'firstObserved',(SELECT min(created_at) FROM rows),'lastObserved',(SELECT max(created_at) FROM rows),
 'countries',coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY sessions DESC,code) FROM countries c),'[]'),
 'dispatchCountries',coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY sessions DESC,code) FROM dispatch_countries c),'[]'),
 'timeline',coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY bucket) FROM timeline t),'[]'),
 'hours',coalesce((SELECT jsonb_agg(to_jsonb(h) ORDER BY bucket) FROM hours h),'[]'),
 'countryTimeline',coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY bucket,code) FROM country_day t),'[]'),
 'locations',coalesce((SELECT jsonb_agg(to_jsonb(l) ORDER BY sessions DESC,code,city) FROM (SELECT * FROM locations ORDER BY sessions DESC,code,city LIMIT 800) l),'[]'),
 'geoCellsTotal',(SELECT count(*) FROM locations),'locationThreshold',3,
 'sampleEvents',(SELECT count(*) FROM detail),'sampleSessions',(SELECT count(*) FROM sessions),
 'sampleFirst',(SELECT min(created_at) FROM detail),'sampleLast',(SELECT max(created_at) FROM detail),
 'sessionRegister',coalesce((SELECT jsonb_agg(to_jsonb(s) ORDER BY dossier) FROM session_export s),'[]'),
 'routes',coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY events DESC,route) FROM routes r),'[]'),
 'transitions',coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY n DESC,"from","to") FROM transitions t),'[]'),
 'dimensions',coalesce((SELECT jsonb_agg(to_jsonb(d) ORDER BY dimension,n DESC,label) FROM all_dims d),'[]'),
 'technical',(SELECT jsonb_build_object('js',count(*) FILTER(WHERE event_type='xray_error'),'api',count(*) FILTER(WHERE api_failure),'resource',count(*) FILTER(WHERE event_type='xray_resource_error'),'dead',count(*) FILTER(WHERE event_type='xray_dead_click'),'rage',count(*) FILTER(WHERE event_type='xray_rage_click'),'invalid',count(*) FILTER(WHERE event_type='xray_form_invalid'),'lcpAvg',round(avg(lcp) FILTER(WHERE lcp>0),1),'lcpN',count(lcp) FILTER(WHERE lcp>0),'inpAvg',round(avg(inp) FILTER(WHERE inp>0),1),'inpN',count(inp) FILTER(WHERE inp>0),'apiAvg',round(avg(latency),1),'apiN',count(latency)) FROM detail),
 'live',CASE WHEN p_detail AND (SELECT coarse FROM settings) THEN coalesce((SELECT jsonb_agg(to_jsonb(l) ORDER BY active DESC,code) FROM live l),'[]') END
)
$$;
CREATE OR REPLACE FUNCTION public.ac_xray_aocc_snapshot_r1(p_start timestamptz,p_end timestamptz,p_gran text,p_zone text,p_filter jsonb,p_compare_start timestamptz DEFAULT NULL,p_compare_end timestamptz DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE result jsonb;
BEGIN
 IF p_start IS NULL OR p_end IS NULL OR p_end<=p_start OR p_end>statement_timestamp()+interval '1 minute' OR p_end-p_start>interval '367 days'
 OR p_gran NOT IN ('hour','day','week','month') OR (p_gran='hour' AND p_end-p_start>interval '31 days')
 OR NOT EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=p_zone)
 OR p_filter IS NULL OR jsonb_typeof(p_filter)<>'object' OR EXISTS(SELECT 1 FROM jsonb_each_text(p_filter) x WHERE x.key NOT IN ('country','device','route','source','campaign','intent','locale','event') OR length(x.value)>240)
 OR (p_compare_start IS NULL)<>(p_compare_end IS NULL)
 OR (p_compare_start IS NOT NULL AND (p_compare_end<=p_compare_start OR p_compare_end>statement_timestamp() OR p_compare_end-p_compare_start>interval '367 days' OR (p_gran='hour' AND p_compare_end-p_compare_start>interval '31 days'))) THEN RAISE EXCEPTION 'XR_AOCC_INVALID_SCOPE'; END IF;
 SELECT jsonb_build_object('at',statement_timestamp(),'current',public.ac_xray_aocc_period_r1(p_start,p_end,p_gran,p_zone,p_filter,true),
 'compare',CASE WHEN p_compare_start IS NOT NULL THEN public.ac_xray_aocc_period_r1(p_compare_start,p_compare_end,p_gran,p_zone,p_filter,false) END,
 'health',public.angelcare_xray_health_r14(30),'epoch',(SELECT installed_at FROM public.ac_xray_r14_epoch WHERE singleton),
 'retentionVerified',false) INTO result;
 IF octet_length(result::text)>25000000 THEN RAISE EXCEPTION 'XR_AOCC_SCOPE_TOO_LARGE'; END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.ac_xray_aocc_label_r1(text),public.ac_xray_aocc_route_r1(text),public.ac_xray_aocc_period_r1(timestamptz,timestamptz,text,text,jsonb,boolean),public.ac_xray_aocc_snapshot_r1(timestamptz,timestamptz,text,text,jsonb,timestamptz,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_xray_aocc_label_r1(text),public.ac_xray_aocc_route_r1(text),public.ac_xray_aocc_period_r1(timestamptz,timestamptz,text,text,jsonb,boolean),public.ac_xray_aocc_snapshot_r1(timestamptz,timestamptz,text,text,jsonb,timestamptz,timestamptz) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
