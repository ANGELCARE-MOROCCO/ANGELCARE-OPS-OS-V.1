-- Additive four-world authority. Does not rewrite R6–R17 or commerce data.
BEGIN;
CREATE TABLE IF NOT EXISTS public.angelcare_xray_events_r18(
 id uuid PRIMARY KEY,received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 world text NOT NULL CHECK(world IN('angelcare','kidflix','jobkix','sanila')),hostname text NOT NULL,pathname text NOT NULL,category text NOT NULL DEFAULT '',resource text NOT NULL DEFAULT '',
 kind text NOT NULL CHECK(kind IN('page_view','document_request','click','scroll','player_play','player_pause','player_complete','resource_open','resource_download','print','share','qr_open','error','heartbeat')),
 country text NOT NULL DEFAULT '??',source text NOT NULL DEFAULT 'Direct',medium text NOT NULL DEFAULT '',campaign text NOT NULL DEFAULT '',qr text NOT NULL DEFAULT '',platform text NOT NULL DEFAULT 'unknown',session_key text,visitor_key text,
 CHECK(world<>'kidflix' OR(session_key IS NULL AND visitor_key IS NULL)),CHECK(length(pathname)<=500 AND length(hostname)<=150 AND length(campaign)<=80),CHECK(pathname ~ '^/' AND pathname !~ '[?%\\]')
);
CREATE INDEX IF NOT EXISTS ac_xray_r18_time ON public.angelcare_xray_events_r18(received_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS ac_xray_r18_world ON public.angelcare_xray_events_r18(world,received_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS ac_xray_r18_session ON public.angelcare_xray_events_r18(session_key,received_at DESC) WHERE session_key IS NOT NULL;
CREATE TABLE IF NOT EXISTS public.angelcare_xray_buckets_r18(bucket timestamptz NOT NULL,world text NOT NULL,hostname text NOT NULL,country text NOT NULL,category text NOT NULL,kind text NOT NULL,source text NOT NULL,medium text NOT NULL,campaign text NOT NULL,platform text NOT NULL,qr text NOT NULL,total bigint NOT NULL DEFAULT 0,PRIMARY KEY(bucket,world,hostname,country,category,kind,source,medium,campaign,platform,qr));
CREATE INDEX IF NOT EXISTS ac_xray_r18_bucket_time ON public.angelcare_xray_buckets_r18(bucket DESC);
CREATE TABLE IF NOT EXISTS public.angelcare_xray_diagnostics_r18(bucket timestamptz PRIMARY KEY,received bigint NOT NULL DEFAULT 0,accepted bigint NOT NULL DEFAULT 0,rejected bigint NOT NULL DEFAULT 0,duplicates bigint NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS public.angelcare_xray_maintenance_r18(id boolean PRIMARY KEY DEFAULT true CHECK(id),last_cleanup timestamptz);
ALTER TABLE public.angelcare_xray_events_r18 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.angelcare_xray_buckets_r18 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.angelcare_xray_diagnostics_r18 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.angelcare_xray_maintenance_r18 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.angelcare_xray_events_r18,public.angelcare_xray_buckets_r18,public.angelcare_xray_diagnostics_r18,public.angelcare_xray_maintenance_r18 FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.angelcare_xray_events_r18,public.angelcare_xray_buckets_r18,public.angelcare_xray_diagnostics_r18,public.angelcare_xray_maintenance_r18 TO service_role;
CREATE OR REPLACE FUNCTION public.angelcare_xray_ingest_r18(p_events jsonb,p_received integer)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE n integer;submitted integer;at_minute timestamptz:=date_trunc('minute',clock_timestamp());
BEGIN
 IF jsonb_typeof(p_events)<>'array' OR jsonb_array_length(p_events)>50 OR p_received<1 OR p_received>50 OR jsonb_array_length(p_events)>p_received THEN RAISE EXCEPTION 'XRAY_R18_INVALID_BATCH';END IF;
 submitted:=jsonb_array_length(p_events);
 WITH inserted AS(
 INSERT INTO public.angelcare_xray_events_r18(id,world,hostname,pathname,category,resource,kind,country,source,medium,campaign,qr,platform,session_key,visitor_key)
 SELECT x.id,x.world,left(x.hostname,150),left(x.pathname,500),left(coalesce(x.category,''),80),left(coalesce(x.resource,''),100),x.kind,left(coalesce(x.country,'??'),2),left(coalesce(x.source,'Direct'),80),left(coalesce(x.medium,''),80),left(coalesce(x.campaign,''),80),left(coalesce(x.qr,''),80),left(coalesce(x.platform,'unknown'),40),CASE WHEN x.world='kidflix' THEN NULL ELSE left(x.session_key,100) END,CASE WHEN x.world='kidflix' THEN NULL ELSE left(x.visitor_key,100) END
 FROM jsonb_to_recordset(p_events)AS x(id uuid,world text,hostname text,pathname text,category text,resource text,kind text,country text,source text,medium text,campaign text,qr text,platform text,session_key text,visitor_key text)
 ON CONFLICT(id)DO NOTHING RETURNING *),rolled AS(
 INSERT INTO public.angelcare_xray_buckets_r18(bucket,world,hostname,country,category,kind,source,medium,campaign,platform,qr,total)
 SELECT date_trunc('minute',received_at),world,hostname,country,category,kind,source,medium,campaign,platform,qr,count(*)FROM inserted GROUP BY 1,2,3,4,5,6,7,8,9,10,11
 ON CONFLICT(bucket,world,hostname,country,category,kind,source,medium,campaign,platform,qr)DO UPDATE SET total=angelcare_xray_buckets_r18.total+EXCLUDED.total)
 SELECT count(*)INTO n FROM inserted;
 INSERT INTO public.angelcare_xray_diagnostics_r18(bucket,received,accepted,rejected,duplicates)VALUES(at_minute,p_received,n,p_received-submitted,submitted-n)
 ON CONFLICT(bucket)DO UPDATE SET received=angelcare_xray_diagnostics_r18.received+EXCLUDED.received,accepted=angelcare_xray_diagnostics_r18.accepted+EXCLUDED.accepted,rejected=angelcare_xray_diagnostics_r18.rejected+EXCLUDED.rejected,duplicates=angelcare_xray_diagnostics_r18.duplicates+EXCLUDED.duplicates;
 RETURN jsonb_build_object('recorded',n,'rejected',p_received-submitted,'duplicates',submitted-n);
END $$;
CREATE OR REPLACE FUNCTION public.angelcare_xray_snapshot_r18(p_minutes integer DEFAULT 1440,p_world text DEFAULT '',p_host text DEFAULT '',p_country text DEFAULT '',p_campaign text DEFAULT '',p_before_at timestamptz DEFAULT NULL,p_before_id uuid DEFAULT NULL)RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
WITH limits AS(SELECT date_trunc('minute',now())-make_interval(mins=>greatest(5,least(43200,p_minutes)))AS since,now()AS until),
 b AS MATERIALIZED(SELECT a.* FROM public.angelcare_xray_buckets_r18 a,limits l WHERE a.bucket>=l.since AND a.bucket<=l.until AND(p_world='' OR a.world=p_world)AND(p_host='' OR a.hostname=p_host)AND(p_country='' OR a.country=p_country)AND(p_campaign='' OR a.campaign=p_campaign)),
 e AS MATERIALIZED(SELECT a.* FROM public.angelcare_xray_events_r18 a,limits l WHERE a.received_at>=l.since AND a.received_at<=l.until AND a.session_key IS NOT NULL AND(p_world='' OR a.world=p_world)AND(p_host='' OR a.hostname=p_host)AND(p_country='' OR a.country=p_country)AND(p_campaign='' OR a.campaign=p_campaign)),
 ledger AS MATERIALIZED(SELECT a.* FROM public.angelcare_xray_events_r18 a,limits l WHERE a.received_at>=l.since AND a.received_at<=l.until AND(p_world='' OR a.world=p_world)AND(p_host='' OR a.hostname=p_host)AND(p_country='' OR a.country=p_country)AND(p_campaign='' OR a.campaign=p_campaign)AND(p_before_at IS NULL OR(a.received_at,a.id)<(p_before_at,p_before_id))ORDER BY a.received_at DESC,a.id DESC LIMIT 101),
 page AS(SELECT * FROM ledger ORDER BY received_at DESC,id DESC LIMIT 100),
 countries AS(SELECT country AS code,sum(total)AS count FROM b WHERE kind='page_view' GROUP BY country),
 worlds AS(SELECT world AS key,sum(total)AS count FROM b WHERE kind='page_view' GROUP BY world),
 hosts AS(SELECT hostname AS key,sum(total)AS count FROM b WHERE kind='page_view' GROUP BY hostname),
 categories AS(SELECT category AS key,sum(total)AS count FROM b WHERE kind='page_view' GROUP BY category),
 platforms AS(SELECT platform AS key,sum(total)AS count FROM b WHERE kind='page_view' GROUP BY platform),
 campaigns AS(SELECT campaign AS key,source,medium,sum(total)AS count FROM b WHERE kind='page_view' GROUP BY campaign,source,medium),
 timeline AS(SELECT date_trunc('hour',bucket)AS bucket,sum(total)AS count FROM b WHERE kind='page_view' GROUP BY 1),
 d AS(SELECT coalesce(sum(received),0)AS received,coalesce(sum(accepted),0)AS accepted,coalesce(sum(rejected),0)AS rejected,coalesce(sum(duplicates),0)AS duplicates FROM public.angelcare_xray_diagnostics_r18 a,limits l WHERE a.bucket>=l.since AND a.bucket<=l.until)
SELECT jsonb_build_object('generatedAt',now(),'from',(SELECT since FROM limits),'to',(SELECT until FROM limits),
 'events',coalesce((SELECT sum(total)FROM b),0),'pages',coalesce((SELECT sum(total)FROM b WHERE kind='page_view'),0),'documents',coalesce((SELECT sum(total)FROM b WHERE kind='document_request'),0),
 'adultSessions',(SELECT count(DISTINCT session_key)FROM e),'adultVisitors',(SELECT count(DISTINCT visitor_key)FROM e),'activeSessions',(SELECT count(DISTINCT session_key)FROM e WHERE received_at>now()-interval '90 seconds' AND kind IN('page_view','heartbeat','click','scroll','player_play')),
 'unknownCountry',coalesce((SELECT count FROM countries WHERE code='??'),0),
 'countries',coalesce((SELECT jsonb_agg(to_jsonb(x)ORDER BY count DESC,code)FROM countries x),'[]'::jsonb),
 'worlds',coalesce((SELECT jsonb_agg(to_jsonb(x)ORDER BY count DESC,key)FROM worlds x),'[]'::jsonb),
 'hosts',coalesce((SELECT jsonb_agg(to_jsonb(x)ORDER BY count DESC,key)FROM hosts x),'[]'::jsonb),
 'categories',coalesce((SELECT jsonb_agg(to_jsonb(x)ORDER BY count DESC,key)FROM categories x),'[]'::jsonb),
 'platforms',coalesce((SELECT jsonb_agg(to_jsonb(x)ORDER BY count DESC,key)FROM platforms x),'[]'::jsonb),
 'campaigns',coalesce((SELECT jsonb_agg(to_jsonb(x)ORDER BY count DESC,key,source,medium)FROM campaigns x),'[]'::jsonb),
 'timeline',coalesce((SELECT jsonb_agg(to_jsonb(x)ORDER BY bucket)FROM timeline x),'[]'::jsonb),
 'diagnostics',(SELECT to_jsonb(d)FROM d),'rows',coalesce((SELECT jsonb_agg(to_jsonb(x)ORDER BY received_at DESC,id DESC)FROM page x),'[]'::jsonb),
 'next',CASE WHEN(SELECT count(*)FROM ledger)>100 THEN(SELECT jsonb_build_object('at',received_at,'id',id)FROM page ORDER BY received_at,id LIMIT 1)ELSE NULL END,
 'retention',jsonb_build_object('eventsDays',30,'aggregatesDays',400,'lastCleanup',(SELECT last_cleanup FROM public.angelcare_xray_maintenance_r18 WHERE id)));
$$;
CREATE OR REPLACE FUNCTION public.angelcare_xray_cleanup_r18()RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE n bigint;b bigint;BEGIN
 DELETE FROM public.angelcare_xray_events_r18 WHERE received_at<now()-interval '30 days';GET DIAGNOSTICS n=ROW_COUNT;
 DELETE FROM public.angelcare_xray_buckets_r18 WHERE bucket<now()-interval '400 days';GET DIAGNOSTICS b=ROW_COUNT;
 DELETE FROM public.angelcare_xray_diagnostics_r18 WHERE bucket<now()-interval '30 days';
 INSERT INTO public.angelcare_xray_maintenance_r18(id,last_cleanup)VALUES(true,now())ON CONFLICT(id)DO UPDATE SET last_cleanup=EXCLUDED.last_cleanup;
 RETURN jsonb_build_object('eventsRemoved',n,'bucketsRemoved',b);END $$;
REVOKE ALL ON FUNCTION public.angelcare_xray_ingest_r18(jsonb,integer),public.angelcare_xray_snapshot_r18(integer,text,text,text,text,timestamptz,uuid),public.angelcare_xray_cleanup_r18()FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.angelcare_xray_ingest_r18(jsonb,integer),public.angelcare_xray_snapshot_r18(integer,text,text,text,text,timestamptz,uuid),public.angelcare_xray_cleanup_r18()TO service_role;
COMMIT;
NOTIFY pgrst,'reload schema';
