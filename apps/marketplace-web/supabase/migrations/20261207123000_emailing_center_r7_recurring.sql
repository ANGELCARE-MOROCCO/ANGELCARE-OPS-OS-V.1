BEGIN;
-- Recurring schedules reuse the existing campaign, audience snapshot and dispatch authorities.
CREATE TABLE IF NOT EXISTS public.ac_ec_r7_series(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),world_id text NOT NULL REFERENCES public.ac_ec_r7_worlds(id),
 name text NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 160),
 resource_id uuid NOT NULL,template_id uuid NOT NULL,
 frequency text NOT NULL CHECK(frequency IN ('daily','weekly')),
 next_at timestamptz NOT NULL,state text NOT NULL DEFAULT 'active' CHECK(state IN ('active','paused','cancelled')),
 last_result text,last_campaign_id uuid,occurrences integer NOT NULL DEFAULT 0,
 actor text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(world_id,resource_id) REFERENCES public.ac_ec_r7_resources(world_id,id),
 FOREIGN KEY(world_id,template_id) REFERENCES public.ac_ec_r7_campaign_templates(world_id,id),
 FOREIGN KEY(world_id,last_campaign_id) REFERENCES public.ac_ec_r7_campaigns(world_id,id)
);
CREATE INDEX IF NOT EXISTS ac_ec_r7_series_due ON public.ac_ec_r7_series(next_at,id) WHERE state='active';
ALTER TABLE public.ac_ec_r7_series ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ac_ec_r7_series FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.ac_ec_r7_series TO service_role;
CREATE OR REPLACE FUNCTION public.ac_ec_r7_series_prepare(p_world text,p_actor text,p_name text,p_resource uuid,p_template uuid,p_frequency text,p_next timestamptz)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE v_id uuid;
BEGIN
 IF p_next IS NULL OR p_next<now() OR p_frequency NOT IN ('daily','weekly') THEN RAISE EXCEPTION 'INVALID_SCHEDULE'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ac_ec_r7'),hashtext(p_world));
 IF NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_resources WHERE world_id=p_world AND id=p_resource AND kind='csv' AND archived_at IS NULL) THEN RAISE EXCEPTION 'INVALID_AUDIENCE'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_campaign_templates WHERE world_id=p_world AND id=p_template) THEN RAISE EXCEPTION 'INVALID_TEMPLATE'; END IF;
 INSERT INTO public.ac_ec_r7_series(world_id,name,resource_id,template_id,frequency,next_at,actor)
 VALUES(p_world,trim(p_name),p_resource,p_template,p_frequency,p_next,p_actor) RETURNING id INTO v_id;
 INSERT INTO public.ac_ec_r7_audit(world_id,actor,operation,resource_id) VALUES(p_world,p_actor,'series_create',v_id);
 RETURN v_id;
END $$;
CREATE OR REPLACE FUNCTION public.ac_ec_r7_series_action(p_world text,p_actor text,p_id uuid,p_action text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('ac_ec_r7'),hashtext(p_world));
 UPDATE public.ac_ec_r7_series SET state=CASE p_action WHEN 'pause' THEN 'paused' WHEN 'resume' THEN 'active' ELSE 'cancelled' END,updated_at=now()
 WHERE id=p_id AND world_id=p_world AND ((p_action='pause' AND state='active') OR (p_action='resume' AND state='paused') OR (p_action='cancel' AND state IN ('active','paused')));
 IF NOT FOUND THEN RAISE EXCEPTION 'SERIES_STATE_CONFLICT'; END IF;
 INSERT INTO public.ac_ec_r7_audit(world_id,actor,operation,resource_id) VALUES(p_world,p_actor,'series_'||p_action,p_id);
 RETURN true;
END $$;
CREATE OR REPLACE FUNCTION public.ac_ec_r7_series_tick()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE x public.ac_ec_r7_series%ROWTYPE; v_id uuid; v_world text; v_next timestamptz; v_seconds integer; v_steps bigint; v_result text; v_campaign uuid;
BEGIN
 IF NOT pg_try_advisory_xact_lock(hashtext('ac_ec_r7_series_tick')) THEN RETURN NULL; END IF;
 SELECT id,world_id INTO v_id,v_world FROM public.ac_ec_r7_series WHERE state='active' AND next_at<=now() ORDER BY next_at,id LIMIT 1;
 IF NOT FOUND THEN RETURN NULL; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ac_ec_r7'),hashtext(v_world));
 SELECT * INTO x FROM public.ac_ec_r7_series WHERE id=v_id AND world_id=v_world AND state='active' AND next_at<=now() FOR UPDATE;
 IF NOT FOUND THEN RETURN NULL; END IF;
 -- Absolute UTC intervals. After downtime, create at most one occurrence; never replay an entire backlog.
 v_seconds:=CASE x.frequency WHEN 'daily' THEN 86400 ELSE 604800 END;
 v_steps:=floor(extract(epoch FROM (now()-x.next_at))/v_seconds)::bigint+1;
 v_next:=x.next_at+make_interval(secs=>v_steps::double precision*v_seconds);
 BEGIN
  v_campaign:=public.ac_ec_r7_campaign_prepare(x.world_id,x.actor,NULL,left(x.name,137)||' · '||to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI'),x.resource_id,x.template_id,now());
  PERFORM public.ac_ec_r7_campaign_action(x.world_id,x.actor,v_campaign,'schedule');
  v_result:='scheduled';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM NOT IN ('NO_ELIGIBLE_RECIPIENTS','INVALID_AUDIENCE','INVALID_TEMPLATE') THEN RAISE; END IF;
  v_result:=SQLERRM;v_campaign:=NULL;
 END;
 UPDATE public.ac_ec_r7_series SET next_at=v_next,last_result=v_result,last_campaign_id=coalesce(v_campaign,last_campaign_id),occurrences=occurrences+CASE WHEN v_campaign IS NOT NULL THEN 1 ELSE 0 END,updated_at=now() WHERE id=x.id;
 RETURN jsonb_build_object('id',x.id,'world',x.world_id,'result',v_result,'campaignId',v_campaign,'nextAt',v_next);
END $$;
REVOKE ALL ON FUNCTION public.ac_ec_r7_series_prepare(text,text,text,uuid,uuid,text,timestamptz),public.ac_ec_r7_series_action(text,text,uuid,text),public.ac_ec_r7_series_tick() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_ec_r7_series_prepare(text,text,text,uuid,uuid,text,timestamptz),public.ac_ec_r7_series_action(text,text,uuid,text),public.ac_ec_r7_series_tick() TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
