BEGIN;
-- Additive to the already installed R7 migrations.
CREATE OR REPLACE FUNCTION public.ac_ec_r7_bulk_directory(p_world text,p_actor text,p_op text,p_ids uuid[],p_parent uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE v uuid; n integer:=0; item public.ac_ec_r7_resources%ROWTYPE; new_id uuid;
BEGIN
 IF p_op NOT IN ('move','archive','restore','duplicate') OR coalesce(cardinality(p_ids),0) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'INVALID_BATCH'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ac_ec_r7'),hashtext(p_world));
 FOR v IN SELECT DISTINCT unnest(p_ids) ORDER BY 1 LOOP
  IF p_op='duplicate' THEN
   SELECT * INTO item FROM public.ac_ec_r7_resources WHERE id=v AND world_id=p_world AND kind='csv' AND archived_at IS NULL;
   IF NOT FOUND THEN RAISE EXCEPTION 'CSV_REQUIRED'; END IF;
   IF p_parent IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_resources WHERE world_id=p_world AND id=p_parent AND kind='folder' AND archived_at IS NULL) THEN RAISE EXCEPTION 'INVALID_PARENT'; END IF;
   INSERT INTO public.ac_ec_r7_resources(world_id,parent_id,kind,name,locale,country,region,actor)
   VALUES(p_world,p_parent,'csv',left(item.name,190)||' (copie)',item.locale,item.country,item.region,p_actor) RETURNING id INTO new_id;
   INSERT INTO public.ac_ec_r7_file_memberships(world_id,resource_id,contact_id)
   SELECT world_id,new_id,contact_id FROM public.ac_ec_r7_file_memberships WHERE world_id=p_world AND resource_id=v;
   INSERT INTO public.ac_ec_r7_audit(world_id,actor,operation,resource_id) VALUES(p_world,p_actor,'duplicate',new_id);
  ELSE
   PERFORM public.ac_ec_r7_directory(p_world,p_actor,p_op,v,p_parent,NULL);
  END IF;
  n:=n+1;
 END LOOP;
 RETURN n;
END $$;
CREATE OR REPLACE FUNCTION public.ac_ec_r7_reschedule(p_world text,p_actor text,p_id uuid,p_at timestamptz)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 IF p_at IS NULL OR p_at<now() THEN RAISE EXCEPTION 'FUTURE_DATE_REQUIRED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ac_ec_r7_campaign_claim'));
 PERFORM pg_advisory_xact_lock(hashtext('ac_ec_r7'),hashtext(p_world));
 PERFORM 1 FROM public.ac_ec_r7_campaigns WHERE world_id=p_world AND id=p_id AND state IN ('draft','scheduled','paused') FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'CAMPAIGN_STATE_CONFLICT'; END IF;
 IF EXISTS(SELECT 1 FROM public.ac_ec_r7_deliveries WHERE world_id=p_world AND campaign_id=p_id AND (attempts>0 OR state='processing')) THEN RAISE EXCEPTION 'CAMPAIGN_ALREADY_STARTED'; END IF;
 UPDATE public.ac_ec_r7_campaigns SET scheduled_at=p_at,updated_at=now() WHERE world_id=p_world AND id=p_id;
 UPDATE public.ac_ec_r7_deliveries SET available_at=p_at,updated_at=now() WHERE world_id=p_world AND campaign_id=p_id AND state='queued';
 INSERT INTO public.ac_ec_r7_audit(world_id,actor,operation,resource_id) VALUES(p_world,p_actor,'reschedule',p_id);
 RETURN true;
END $$;
CREATE OR REPLACE FUNCTION public.ac_ec_r7_retry(p_world text,p_actor text,p_ids uuid[])
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE n integer;
BEGIN
 IF coalesce(cardinality(p_ids),0) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'INVALID_BATCH'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ac_ec_r7'),hashtext(p_world));
 -- Retry only known temporary rejection, never uncertain acknowledgement or accepted mail.
 UPDATE public.ac_ec_r7_deliveries d SET state='retry_wait',available_at=now(),updated_at=now()
 WHERE d.world_id=p_world AND d.id=ANY(p_ids) AND d.state='retry_wait' AND d.attempts<3
 AND EXISTS(SELECT 1 FROM public.ac_ec_r7_campaigns c WHERE c.id=d.campaign_id AND c.world_id=p_world AND c.state='scheduled');
 GET DIAGNOSTICS n=ROW_COUNT;
 INSERT INTO public.ac_ec_r7_audit(world_id,actor,operation) VALUES(p_world,p_actor,'retry_due');
 RETURN n;
END $$;
CREATE OR REPLACE FUNCTION public.ac_ec_r7_metrics(p_world text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT jsonb_build_object(
 'contacts',(SELECT count(*) FROM public.ac_ec_r7_memberships WHERE world_id=p_world),
 'optedIn',(SELECT count(*) FROM public.ac_ec_r7_memberships WHERE world_id=p_world AND marketing_state='opt_in'),
 'suppressed',(SELECT count(*) FROM public.ac_ec_r7_suppressions WHERE world_id=p_world),
 'campaigns',(SELECT count(*) FROM public.ac_ec_r7_campaigns WHERE world_id=p_world),
 'queued',count(*) FILTER(WHERE state IN ('queued','retry_wait')),
 'processing',count(*) FILTER(WHERE state='processing'),
 'accepted',count(*) FILTER(WHERE state='provider_accepted'),
 'failed',count(*) FILTER(WHERE state='failed'),
 'unknown',count(*) FILTER(WHERE state='delivery_unknown'),
 'opened',count(*) FILTER(WHERE open_count>0),
 'openRequests',coalesce(sum(open_count),0),
 'lastAttempt',max(last_attempt_at)) FROM public.ac_ec_r7_deliveries WHERE world_id=p_world;
$$;
-- Native JobKix directory: join only identities explicitly owned by JobKix.
CREATE OR REPLACE FUNCTION public.ac_ec_r7_jobkix_directory(p_limit integer,p_offset integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE result jsonb;
BEGIN
 IF to_regclass('public.jobkix_accounts') IS NULL OR to_regclass('auth.users') IS NULL THEN RETURN NULL; END IF;
 EXECUTE $q$ SELECT jsonb_build_object('total',(SELECT count(*) FROM public.jobkix_accounts),
 'rows',coalesce((SELECT jsonb_agg(to_jsonb(x)) FROM (SELECT a.user_id AS id,u.email,a.display_name,a.status,'en'::text AS preferred_locale,u.email_confirmed_at AS email_verified_at
 FROM public.jobkix_accounts a JOIN auth.users u ON u.id=a.user_id ORDER BY a.created_at DESC,a.user_id LIMIT $1 OFFSET $2)x),'[]'::jsonb)) $q$
 INTO result USING greatest(1,least(p_limit,1000)),greatest(0,p_offset);
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.ac_ec_r7_bulk_directory(text,text,text,uuid[],uuid),public.ac_ec_r7_reschedule(text,text,uuid,timestamptz),public.ac_ec_r7_retry(text,text,uuid[]),public.ac_ec_r7_metrics(text),public.ac_ec_r7_jobkix_directory(integer,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_ec_r7_bulk_directory(text,text,text,uuid[],uuid),public.ac_ec_r7_reschedule(text,text,uuid,timestamptz),public.ac_ec_r7_retry(text,text,uuid[]),public.ac_ec_r7_metrics(text),public.ac_ec_r7_jobkix_directory(integer,integer) TO service_role;
-- Operational heartbeats are separate from provider acceptance and contain no recipient data.
CREATE TABLE IF NOT EXISTS public.ac_ec_r7_heartbeats(
 world_id text NOT NULL REFERENCES public.ac_ec_r7_worlds(id), lane text NOT NULL,
 state text NOT NULL CHECK(state IN ('running','idle','degraded')), observed_at timestamptz NOT NULL DEFAULT now(),
 diagnostic text, PRIMARY KEY(world_id,lane)
);
ALTER TABLE public.ac_ec_r7_heartbeats ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ac_ec_r7_heartbeats FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.ac_ec_r7_heartbeats TO service_role;
CREATE OR REPLACE FUNCTION public.ac_ec_r7_import_batch(p_world text,p_actor text,p_parent uuid,p_locale text,p_country text,p_region text,p_files jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE f jsonb; results jsonb:='[]'::jsonb; count_rows integer:=0;
BEGIN
 IF jsonb_typeof(p_files) IS DISTINCT FROM 'array' OR jsonb_array_length(p_files) NOT BETWEEN 1 AND 30 THEN RAISE EXCEPTION 'INVALID_BATCH'; END IF;
 FOR f IN SELECT value FROM jsonb_array_elements(p_files) LOOP
  IF jsonb_typeof(f->'emails') IS DISTINCT FROM 'array' OR jsonb_array_length(f->'emails')<1 THEN RAISE EXCEPTION 'INVALID_FILE'; END IF;
  count_rows:=count_rows+jsonb_array_length(f->'emails');
 END LOOP;
 IF count_rows>10000 THEN RAISE EXCEPTION 'BATCH_SIZE'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ac_ec_r7'),hashtext(p_world));
 FOR f IN SELECT value FROM jsonb_array_elements(p_files) LOOP
  results:=results||jsonb_build_array(public.ac_ec_r7_import(p_world,p_actor,(f->>'requestId')::uuid,p_parent,f->>'name',p_locale,p_country,p_region,f->'emails'));
 END LOOP;
 RETURN results;
END $$;
REVOKE ALL ON FUNCTION public.ac_ec_r7_import_batch(text,text,uuid,text,text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_ec_r7_import_batch(text,text,uuid,text,text,text,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
