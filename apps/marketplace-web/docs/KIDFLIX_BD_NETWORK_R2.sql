-- KidFlix BD Network R2: independent full operational parity.
-- R2.3: explicit JSON extraction and deletion precedence in FOT.
-- R2.2 compatibility: read legacy audit actor and scope via JSON, without altering R1.
-- Unscoped legacy rows remain stored but are excluded from scoped history/FOT.
-- Install R1 first. Retains all R1 references, configuration, and public lookup.
BEGIN;
SET LOCAL search_path=public,pg_temp;
SET LOCAL lock_timeout='30s';
DO $$ BEGIN
 IF to_regclass('public.ac_kidflix_bd_refs_r1') IS NULL OR to_regclass('public.ac_kidflix_bd_config_r1') IS NULL OR to_regclass('public.ac_kidflix_bd_audit_r1') IS NULL THEN RAISE EXCEPTION 'KIDFLIX_BD_R1_REQUIRED'; END IF;
END $$;
CREATE TABLE IF NOT EXISTS public.ac_kidflix_bd_rules_r2(
 scope_key text NOT NULL, record_id uuid NOT NULL REFERENCES public.ac_dce_records(id) ON DELETE CASCADE,
 batch_id uuid NOT NULL, mode text NOT NULL CHECK(mode IN('fixed','percent')),
 amount numeric NOT NULL CHECK(amount>0 AND amount<'1e64'::numeric),
 daily_frequency integer NOT NULL CHECK(daily_frequency BETWEEN 1 AND 1440),
 started_at timestamptz NOT NULL, ends_at timestamptz, finished_at timestamptz, next_due timestamptz NOT NULL,
 state text NOT NULL CHECK(state IN('running','waiting_reference','waiting_entity','waiting_positive_base','stopped','expired','limit')),
 slots bigint NOT NULL DEFAULT 0, applied bigint NOT NULL DEFAULT 0, missed bigint NOT NULL DEFAULT 0,
 initial_reference text,last_before text,last_after text,last_at timestamptz,actor uuid NOT NULL,
 PRIMARY KEY(scope_key,record_id),CHECK(mode<>'fixed' OR amount=trunc(amount)),CHECK(ends_at IS NULL OR ends_at>started_at)
);
CREATE INDEX IF NOT EXISTS kf_bd_due_r2 ON public.ac_kidflix_bd_rules_r2(scope_key,next_due) WHERE state IN('running','waiting_reference','waiting_entity','waiting_positive_base');
CREATE TABLE IF NOT EXISTS public.ac_kidflix_bd_manifests_r2(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),scope_key text NOT NULL,actor uuid NOT NULL,items jsonb NOT NULL CHECK(jsonb_typeof(items)='array'),created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.ac_kidflix_bd_receipts_r2(
 id uuid PRIMARY KEY,scope_key text NOT NULL,actor uuid NOT NULL,operation text NOT NULL,payload jsonb NOT NULL,result jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.ac_kidflix_bd_movements_r2(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,scope_key text NOT NULL,actor uuid NOT NULL,manifest_id uuid,changes jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.ac_kidflix_bd_health_r2(
 scope_key text PRIMARY KEY,last_tick timestamptz,last_changed integer NOT NULL DEFAULT 0,last_waiting integer NOT NULL DEFAULT 0,last_error text
);
ALTER TABLE public.ac_kidflix_bd_health_r2 ADD COLUMN IF NOT EXISTS last_error text;
CREATE INDEX IF NOT EXISTS kf_bd_receipts_scope_r2 ON public.ac_kidflix_bd_receipts_r2(scope_key,created_at DESC);
CREATE INDEX IF NOT EXISTS kf_bd_movements_scope_r2 ON public.ac_kidflix_bd_movements_r2(scope_key,created_at DESC);
CREATE INDEX IF NOT EXISTS kf_bd_manifests_scope_r2 ON public.ac_kidflix_bd_manifests_r2(scope_key,created_at DESC);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['ac_kidflix_bd_rules_r2','ac_kidflix_bd_manifests_r2','ac_kidflix_bd_receipts_r2','ac_kidflix_bd_movements_r2','ac_kidflix_bd_health_r2'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',t);
  EXECUTE format('GRANT SELECT,INSERT,UPDATE ON public.%I TO service_role',t);
 END LOOP;
END $$;
GRANT USAGE,SELECT ON SEQUENCE public.ac_kidflix_bd_movements_r2_id_seq TO service_role;

-- The original public-inventory boundary, one record per experience across its editions.
CREATE OR REPLACE VIEW public.ac_kidflix_bd_entities_r2 WITH(security_barrier=true) AS
 SELECT r.scope_key,r.id AS entity_id,r.family AS kind,r.family AS category,r.key AS seller,r.title,
 ARRAY(SELECT DISTINCT e.locale FROM public.ac_dce_editions e JOIN public.ac_dce_releases z ON z.id=e.active_release_id AND z.record_id=r.id WHERE e.record_id=r.id AND z.state='published' AND COALESCE(z.manifest->'definition'->>'visibility','free') IN('free','public') ORDER BY e.locale) AS locales
 FROM public.ac_dce_records r
 WHERE r.lifecycle<>'archived' AND r.kind IN('experience','bundle')
 AND r.family IN('documents','printables','stories','learning','video','audio','visual-cards','presentations','assessments','activities','tools','planners','forms','community','commerce','bundles')
 AND EXISTS(SELECT 1 FROM public.ac_dce_editions e JOIN public.ac_dce_releases z ON z.id=e.active_release_id AND z.record_id=r.id
 WHERE e.record_id=r.id AND z.state='published' AND COALESCE(z.manifest->'definition'->>'visibility','free') IN('free','public'));
CREATE OR REPLACE VIEW public.ac_kidflix_bd_inventory_r2 WITH(security_barrier=true) AS
 SELECT e.*,n.reference FROM public.ac_kidflix_bd_entities_r2 e LEFT JOIN public.ac_kidflix_bd_refs_r1 n ON n.scope_key=e.scope_key AND n.record_id=e.entity_id;
CREATE OR REPLACE VIEW public.ac_kidflix_bd_monitor_r2 WITH(security_barrier=true) AS
 SELECT coalesce(i.scope_key,r.scope_key) scope_key,coalesce(i.entity_id,r.record_id) entity_id,
 coalesce(i.kind,root.family,'documents') kind,coalesce(i.category,root.family,'') category,coalesce(i.seller,root.key,'') seller,
 coalesce(i.title,root.title,'[Hors catalogue]') title,(i.entity_id IS NOT NULL) published,n.reference,
 coalesce(r.state,'unconfigured') state,r.mode,r.amount::text amount,r.daily_frequency,r.started_at,r.ends_at,r.finished_at,r.next_due,
 coalesce(r.applied,0) applied,coalesce(r.missed,0) missed,r.initial_reference,r.last_before,r.last_after,r.last_at,r.batch_id
 FROM public.ac_kidflix_bd_inventory_r2 i FULL JOIN public.ac_kidflix_bd_rules_r2 r ON r.scope_key=i.scope_key AND r.record_id=i.entity_id
 LEFT JOIN public.ac_dce_records root ON root.id=coalesce(i.entity_id,r.record_id) AND root.scope_key=coalesce(i.scope_key,r.scope_key)
 LEFT JOIN public.ac_kidflix_bd_refs_r1 n ON n.scope_key=coalesce(i.scope_key,r.scope_key) AND n.record_id=coalesce(i.entity_id,r.record_id);
REVOKE ALL ON public.ac_kidflix_bd_entities_r2,public.ac_kidflix_bd_inventory_r2,public.ac_kidflix_bd_monitor_r2 FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.ac_kidflix_bd_entities_r2,public.ac_kidflix_bd_inventory_r2,public.ac_kidflix_bd_monitor_r2 TO service_role;

-- Same row lock as R1, so visual settings and worker updates cannot overwrite each other.
CREATE OR REPLACE FUNCTION public.ac_kidflix_bd_lock_r2(p_scope text)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF p_scope IS NULL OR length(p_scope) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'KF_BD_SCOPE_INVALID'; END IF;
 INSERT INTO public.ac_kidflix_bd_config_r1(scope_key) VALUES(p_scope) ON CONFLICT DO NOTHING;
 PERFORM 1 FROM public.ac_kidflix_bd_config_r1 WHERE scope_key=p_scope FOR UPDATE;
END $$;
CREATE OR REPLACE FUNCTION public.ac_kidflix_bd_next_r2(p_reference text,p_mode text,p_amount numeric)
RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog AS $$
DECLARE n numeric; result text;
BEGIN
 IF p_reference IS NULL OR p_reference !~ '^[0-9]{1,64}$' THEN RETURN NULL; END IF;
 IF p_mode IS NULL OR p_mode NOT IN('fixed','percent') OR p_amount IS NULL OR p_amount<=0 OR p_amount>='1e64'::numeric OR (p_mode='fixed' AND p_amount<>trunc(p_amount)) THEN RAISE EXCEPTION 'KF_BD_FORMULA_INVALID'; END IF;
 n:=p_reference::numeric;
 result:=trunc(n+CASE WHEN p_mode='fixed' THEN p_amount ELSE ceil(n*p_amount/100) END)::text;
 IF length(result)>64 THEN RETURN NULL; END IF;
 RETURN lpad(result,greatest(length(result),length(p_reference)),'0');
END $$;
CREATE OR REPLACE FUNCTION public.ac_kidflix_bd_filter_r2(p_scope text,p_filter jsonb)
RETURNS SETOF public.ac_kidflix_bd_inventory_r2 LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT i.* FROM public.ac_kidflix_bd_inventory_r2 i WHERE i.scope_key=p_scope
 AND (coalesce(p_filter->>'kind','catalogue')='catalogue' OR i.kind=p_filter->>'kind')
 AND (coalesce(jsonb_array_length(p_filter->'categories'),0)=0 OR i.category IN(SELECT jsonb_array_elements_text(p_filter->'categories')))
 AND (coalesce(p_filter->>'state','all')='all' OR (p_filter->>'state'='assigned' AND i.reference IS NOT NULL) OR (p_filter->>'state'='empty' AND i.reference IS NULL))
 AND (coalesce(p_filter->>'q','')='' OR strpos(lower(concat_ws(' ',i.title,i.category,i.seller,i.reference)),lower(p_filter->>'q'))>0);
$$;
CREATE OR REPLACE FUNCTION public.ac_kidflix_bd_registry_read_r2(p_scope text,p_filter jsonb,p_page integer,p_size integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE result jsonb;
BEGIN
 IF p_page IS NULL OR p_page<0 OR p_size IS NULL OR p_size NOT IN(20,100,1000) THEN RAISE EXCEPTION 'KF_BD_PAGE_INVALID'; END IF;
 WITH f AS MATERIALIZED(SELECT * FROM public.ac_kidflix_bd_filter_r2(p_scope,p_filter)),
 p AS (SELECT * FROM f ORDER BY kind,entity_id OFFSET p_page::bigint*p_size LIMIT p_size)
 SELECT jsonb_build_object('rows',coalesce((SELECT jsonb_agg((to_jsonb(p)-'scope_key'::text) ORDER BY kind,entity_id) FROM p),'[]'::jsonb),
 'total',(SELECT count(*) FROM f),'inventory',(SELECT count(*) FROM public.ac_kidflix_bd_inventory_r2 WHERE scope_key=p_scope),
 'assigned',(SELECT count(*) FROM public.ac_kidflix_bd_inventory_r2 WHERE scope_key=p_scope AND reference IS NOT NULL),
 'domainTotal',(SELECT count(*) FROM public.ac_kidflix_bd_inventory_r2 WHERE scope_key=p_scope AND (coalesce(p_filter->>'kind','catalogue')='catalogue' OR kind=p_filter->>'kind')),
 'categories',coalesce((SELECT jsonb_agg(category ORDER BY category) FROM (SELECT DISTINCT category FROM public.ac_kidflix_bd_inventory_r2 WHERE scope_key=p_scope AND (coalesce(p_filter->>'kind','catalogue')='catalogue' OR kind=p_filter->>'kind')) c),'[]'::jsonb)) INTO result;
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.ac_kidflix_bd_rule_filter_r2(p_scope text,p_filter jsonb)
RETURNS SETOF public.ac_kidflix_bd_monitor_r2 LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT m.* FROM public.ac_kidflix_bd_monitor_r2 m WHERE m.scope_key=p_scope
 AND (coalesce(p_filter->>'kind','all')='all' OR m.kind=p_filter->>'kind')
 AND (coalesce(p_filter->>'category','all')='all' OR m.category=p_filter->>'category')
 AND (coalesce(p_filter->>'state','all')='all' OR m.state=p_filter->>'state')
 AND (coalesce(p_filter->>'q','')='' OR strpos(lower(concat_ws(' ',m.title,m.category,m.seller,m.reference)),lower(p_filter->>'q'))>0);
$$;
CREATE OR REPLACE FUNCTION public.ac_kidflix_bd_targets_r2(p_scope text,p_selector jsonb,p_rules boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE keys jsonb; n integer;
BEGIN
 IF jsonb_typeof(p_selector) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'KF_BD_SELECTION_INVALID'; END IF;
 IF p_selector->>'type'='keys' THEN
  keys:=p_selector->'keys';
  IF jsonb_typeof(keys) IS DISTINCT FROM 'array' OR jsonb_array_length(keys) NOT BETWEEN 1 AND 20000 THEN RAISE EXCEPTION 'KF_BD_SELECTION_REQUIRED'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(keys) x WHERE coalesce(x->>'id','') !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$') THEN RAISE EXCEPTION 'KF_BD_TARGET_INVALID'; END IF;
  SELECT count(*) INTO n FROM jsonb_array_elements(keys) x JOIN public.ac_kidflix_bd_monitor_r2 m ON m.scope_key=p_scope AND m.kind=x->>'kind' AND m.entity_id=(x->>'id')::uuid WHERE p_rules OR m.published;
  IF n<>jsonb_array_length(keys) OR n<>(SELECT count(DISTINCT (x->>'id')::uuid) FROM jsonb_array_elements(keys) x) THEN RAISE EXCEPTION 'KF_BD_SELECTION_CHANGED'; END IF;
 ELSIF p_selector->>'type'='filter' THEN
  IF p_rules THEN SELECT coalesce(jsonb_agg(jsonb_build_object('kind',kind,'id',entity_id) ORDER BY kind,entity_id),'[]'::jsonb) INTO keys FROM (SELECT * FROM public.ac_kidflix_bd_rule_filter_r2(p_scope,p_selector) LIMIT 20001) s;
  ELSE SELECT coalesce(jsonb_agg(jsonb_build_object('kind',kind,'id',entity_id) ORDER BY kind,entity_id),'[]'::jsonb) INTO keys FROM (SELECT * FROM public.ac_kidflix_bd_filter_r2(p_scope,p_selector->'filter') LIMIT 20001) s; END IF;
 ELSE RAISE EXCEPTION 'KF_BD_SELECTION_INVALID'; END IF;
 IF jsonb_array_length(keys) NOT BETWEEN 1 AND 20000 THEN RAISE EXCEPTION 'KF_BD_SELECTION_EMPTY_OR_TOO_LARGE'; END IF;
 RETURN keys;
END $$;
CREATE OR REPLACE FUNCTION public.ac_kidflix_bd_rule_read_r2(p_scope text,p_filter jsonb,p_page integer,p_size integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE result jsonb;
BEGIN
 IF p_page IS NULL OR p_page<0 OR p_size IS NULL OR p_size NOT IN(20,100,1000) THEN RAISE EXCEPTION 'KF_BD_PAGE_INVALID'; END IF;
 WITH f AS MATERIALIZED(SELECT * FROM public.ac_kidflix_bd_rule_filter_r2(p_scope,p_filter)),
 p AS (SELECT * FROM f ORDER BY kind,entity_id OFFSET p_page::bigint*p_size LIMIT p_size),
 totals AS (SELECT jsonb_build_object('total',count(*),'running',count(*) FILTER(WHERE state='running'),'waiting',count(*) FILTER(WHERE state LIKE 'waiting_%'),'stopped',count(*) FILTER(WHERE state IN('stopped','expired','limit')),'applied',coalesce(sum(applied),0),'missed',coalesce(sum(missed),0)) kpis FROM public.ac_kidflix_bd_monitor_r2 WHERE scope_key=p_scope)
 SELECT jsonb_build_object('rows',coalesce((SELECT jsonb_agg((to_jsonb(p)-'scope_key'::text) ORDER BY kind,entity_id) FROM p),'[]'::jsonb),'total',(SELECT count(*) FROM f),'kpis',(SELECT kpis FROM totals),
 'categories',coalesce((SELECT jsonb_agg(category ORDER BY category) FROM (SELECT DISTINCT category FROM public.ac_kidflix_bd_monitor_r2 WHERE scope_key=p_scope) c),'[]'::jsonb),
 'health',coalesce((SELECT (to_jsonb(h)-'scope_key'::text)||jsonb_build_object('healthy',coalesce(h.last_tick>now()-interval '150 seconds' AND h.last_error IS NULL,false)) FROM public.ac_kidflix_bd_health_r2 h WHERE scope_key=p_scope),jsonb_build_object('healthy',false,'last_tick',NULL,'last_changed',0,'last_waiting',0)),
 'server_now',now()) INTO result;
 RETURN result;
END $$;

-- First tick is immediate. One latest due slot per cycle, no artificial catch-up.
CREATE OR REPLACE FUNCTION public.ac_kidflix_bd_tick_r2(p_scope text,p_batch uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE t timestamptz;n integer;changed integer;waiting integer;
BEGIN
 PERFORM public.ac_kidflix_bd_lock_r2(p_scope);
 t:=clock_timestamp();
 UPDATE public.ac_kidflix_bd_rules_r2 SET state='expired',finished_at=ends_at WHERE scope_key=p_scope AND state IN('running','waiting_reference','waiting_entity','waiting_positive_base') AND ends_at<=t AND (p_batch IS NULL OR batch_id=p_batch);
 WITH due AS MATERIALIZED(
 SELECT r.*,n.reference old_ref,(e.entity_id IS NOT NULL) visible,e.kind,
 greatest(r.slots+1,floor(extract(epoch FROM(t-r.started_at))*r.daily_frequency/86400)::bigint+1) next_slot
 FROM public.ac_kidflix_bd_rules_r2 r LEFT JOIN public.ac_kidflix_bd_refs_r1 n ON n.scope_key=r.scope_key AND n.record_id=r.record_id
 LEFT JOIN public.ac_kidflix_bd_entities_r2 e ON e.scope_key=r.scope_key AND e.entity_id=r.record_id
 WHERE r.scope_key=p_scope AND r.state IN('running','waiting_reference','waiting_entity','waiting_positive_base') AND r.next_due<=t AND (r.ends_at IS NULL OR t<r.ends_at) AND (p_batch IS NULL OR r.batch_id=p_batch)
 ), calc AS MATERIALIZED(SELECT d.*,CASE WHEN visible AND old_ref IS NOT NULL THEN public.ac_kidflix_bd_next_r2(old_ref,mode,amount) END new_ref FROM due d),
 written AS(UPDATE public.ac_kidflix_bd_refs_r1 n SET reference=c.new_ref,updated_at=t,actor_id=c.actor FROM calc c WHERE n.scope_key=p_scope AND n.record_id=c.record_id AND c.visible AND c.new_ref IS NOT NULL AND c.new_ref IS DISTINCT FROM c.old_ref RETURNING n.record_id),
 progress AS(UPDATE public.ac_kidflix_bd_rules_r2 r SET
 state=CASE WHEN NOT c.visible OR c.old_ref IS NULL OR c.new_ref=c.old_ref THEN 'stopped' WHEN c.new_ref IS NULL THEN 'limit' ELSE 'running' END,
 finished_at=CASE WHEN NOT c.visible OR c.old_ref IS NULL OR c.new_ref IS NULL OR c.new_ref=c.old_ref THEN t END,
 slots=c.next_slot,missed=r.missed+greatest(0,c.next_slot-r.slots-1)+CASE WHEN w.record_id IS NULL THEN 1 ELSE 0 END,
 applied=r.applied+CASE WHEN w.record_id IS NOT NULL THEN 1 ELSE 0 END,initial_reference=coalesce(r.initial_reference,c.old_ref),
 last_before=CASE WHEN w.record_id IS NOT NULL THEN c.old_ref ELSE r.last_before END,last_after=CASE WHEN w.record_id IS NOT NULL THEN c.new_ref ELSE r.last_after END,
 last_at=CASE WHEN w.record_id IS NOT NULL THEN t ELSE r.last_at END,next_due=r.started_at+make_interval(secs=>(c.next_slot::double precision*86400/r.daily_frequency))
 FROM calc c LEFT JOIN written w USING(record_id) WHERE r.scope_key=p_scope AND r.record_id=c.record_id
 RETURNING r.record_id,r.actor,c.kind,r.batch_id,w.record_id IS NOT NULL changed,c.old_ref,c.new_ref),
 audited AS(INSERT INTO public.ac_kidflix_bd_movements_r2(scope_key,actor,changes)
 SELECT p_scope,p.actor,jsonb_agg(jsonb_build_object('type','rule_tick','kind',p.kind,'id',p.record_id,'batch',p.batch_id,'before',p.old_ref,'after',p.new_ref,'at',t)) FROM progress p WHERE p.changed GROUP BY p.actor RETURNING id)
 SELECT count(*)::int,count(*) FILTER(WHERE p.changed)::int,count(*) FILTER(WHERE NOT p.changed)::int INTO n,changed,waiting FROM progress p;
 IF changed>0 THEN UPDATE public.ac_kidflix_bd_config_r1 SET revision=revision+1,updated_at=t WHERE scope_key=p_scope; END IF;
 IF p_batch IS NULL THEN INSERT INTO public.ac_kidflix_bd_health_r2(scope_key,last_tick,last_changed,last_waiting) VALUES(p_scope,t,changed,waiting)
 ON CONFLICT(scope_key) DO UPDATE SET last_tick=excluded.last_tick,last_changed=excluded.last_changed,last_waiting=excluded.last_waiting,last_error=NULL; END IF;
 RETURN jsonb_build_object('processed',n,'changed',changed,'waiting',waiting,'at',t);
END $$;

CREATE OR REPLACE FUNCTION public.ac_kidflix_bd_command_r2(p_scope text,p_actor uuid,p_request uuid,p_operation text,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE saved public.ac_kidflix_bd_receipts_r2%rowtype;g jsonb;v_mode text;v_amount numeric;f integer;t timestamptz;finish timestamptz;total integer;result jsonb;resolved jsonb:='[]'::jsonb;keys jsonb;
BEGIN
 IF p_actor IS NULL OR p_request IS NULL OR p_operation IS NULL OR p_operation NOT IN('start','stop') OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'KF_BD_COMMAND_INVALID'; END IF;
 PERFORM public.ac_kidflix_bd_lock_r2(p_scope);
 SELECT * INTO saved FROM public.ac_kidflix_bd_receipts_r2 WHERE id=p_request;
 IF FOUND THEN
  IF saved.scope_key<>p_scope OR saved.actor<>p_actor OR saved.operation<>p_operation OR saved.payload IS DISTINCT FROM p_payload THEN RAISE EXCEPTION 'KF_BD_REQUEST_CONFLICT'; END IF;
  RETURN saved.result;
 END IF;
 t:=clock_timestamp();
 IF p_operation='start' THEN
  IF jsonb_typeof(p_payload->'groups') IS DISTINCT FROM 'array' OR jsonb_array_length(p_payload->'groups') NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'KF_BD_GROUPS_REQUIRED'; END IF;
  FOR g IN SELECT value FROM jsonb_array_elements(p_payload->'groups') LOOP
   keys:=public.ac_kidflix_bd_targets_r2(p_scope,g->'selector',true);
   resolved:=resolved||jsonb_build_array(g||jsonb_build_object('targets',keys));
   IF (SELECT coalesce(sum(jsonb_array_length(x->'targets')),0) FROM jsonb_array_elements(resolved) x)>100000 THEN RAISE EXCEPTION 'KF_BD_BATCH_TOO_LARGE'; END IF;
  END LOOP;
  FOR g IN SELECT value FROM jsonb_array_elements(resolved) LOOP
   v_mode:=g->>'mode';
   IF v_mode IS NULL OR v_mode NOT IN('fixed','percent') OR coalesce(g->>'amount','') !~ '^[0-9]{1,64}([.][0-9]{1,12})?$' OR coalesce(g->>'frequency','') !~ '^[0-9]{1,4}$' THEN RAISE EXCEPTION 'KF_BD_FORMULA_INVALID'; END IF;
   v_amount:=(g->>'amount')::numeric;f:=(g->>'frequency')::integer;
   IF v_amount<=0 OR v_amount>='1e64'::numeric OR (v_mode='fixed' AND trunc(v_amount)<>v_amount) OR f NOT BETWEEN 1 AND 1440 THEN RAISE EXCEPTION 'KF_BD_FORMULA_INVALID'; END IF;
   finish:=CASE g->>'duration' WHEN '7d' THEN t+interval '168 hours' WHEN '1m' THEN ((t AT TIME ZONE 'UTC')+interval '1 month') AT TIME ZONE 'UTC' WHEN '1y' THEN ((t AT TIME ZONE 'UTC')+interval '1 year') AT TIME ZONE 'UTC' WHEN 'custom' THEN (g->>'ends_at')::timestamptz WHEN 'manual' THEN NULL END;
   IF coalesce(g->>'duration','') NOT IN('7d','1m','1y','custom','manual') OR (g->>'duration'<>'manual' AND (finish IS NULL OR finish<=t)) THEN RAISE EXCEPTION 'KF_BD_END_INVALID'; END IF;
   INSERT INTO public.ac_kidflix_bd_rules_r2(scope_key,record_id,batch_id,mode,amount,daily_frequency,started_at,ends_at,next_due,state,initial_reference,actor)
   SELECT p_scope,x.id,p_request,v_mode,v_amount,f,t,finish,t,'running',n.reference,p_actor FROM jsonb_to_recordset(g->'targets') x(kind text,id uuid)
   LEFT JOIN public.ac_kidflix_bd_refs_r1 n ON n.scope_key=p_scope AND n.record_id=x.id
   ON CONFLICT(scope_key,record_id) DO UPDATE SET batch_id=excluded.batch_id,mode=excluded.mode,amount=excluded.amount,daily_frequency=excluded.daily_frequency,started_at=excluded.started_at,ends_at=excluded.ends_at,next_due=excluded.next_due,state='running',finished_at=NULL,slots=0,applied=0,missed=0,initial_reference=excluded.initial_reference,last_before=NULL,last_after=NULL,last_at=NULL,actor=excluded.actor;
  END LOOP;
  IF EXISTS(SELECT 1 FROM public.ac_kidflix_bd_rules_r2 r LEFT JOIN public.ac_kidflix_bd_inventory_r2 i ON i.scope_key=r.scope_key AND i.entity_id=r.record_id WHERE r.scope_key=p_scope AND r.batch_id=p_request AND(i.entity_id IS NULL OR i.reference IS NULL OR public.ac_kidflix_bd_next_r2(i.reference,r.mode,r.amount) IS NULL OR public.ac_kidflix_bd_next_r2(i.reference,r.mode,r.amount)=i.reference)) THEN RAISE EXCEPTION 'KF_BD_RULE_REQUIRES_PUBLISHED_POSITIVE_BASE_AND_VALID_RESULT'; END IF;
  SELECT count(*)::int INTO total FROM public.ac_kidflix_bd_rules_r2 WHERE scope_key=p_scope AND batch_id=p_request;
  IF total>20000 THEN RAISE EXCEPTION 'KF_BD_BATCH_TOO_LARGE'; END IF;
  result:=public.ac_kidflix_bd_tick_r2(p_scope,p_request)||jsonb_build_object('started',total);
  IF (result->>'changed')::integer<>total THEN RAISE EXCEPTION 'KF_BD_FIRST_EXECUTION_NOT_APPLIED'; END IF;
 ELSE
  keys:=public.ac_kidflix_bd_targets_r2(p_scope,p_payload->'selector',true);
  UPDATE public.ac_kidflix_bd_rules_r2 r SET state='stopped',finished_at=t FROM jsonb_array_elements(keys) x WHERE r.scope_key=p_scope AND r.record_id=(x->>'id')::uuid AND r.state IN('running','waiting_reference','waiting_entity','waiting_positive_base');
  GET DIAGNOSTICS total=ROW_COUNT; result:=jsonb_build_object('stopped',total);
 END IF;
 INSERT INTO public.ac_kidflix_bd_receipts_r2(id,scope_key,actor,operation,payload,result) VALUES(p_request,p_scope,p_actor,p_operation,p_payload,result);
 INSERT INTO public.ac_kidflix_bd_movements_r2(scope_key,actor,changes) VALUES(p_scope,p_actor,jsonb_build_array(jsonb_build_object('type','rule_'||p_operation,'request',p_request,'targets',total)));
 RETURN result;
END $$;

-- All registry mutations resolve a complete server-side selection and execute atomically.
CREATE OR REPLACE FUNCTION public.ac_kidflix_bd_registry_write_r2(p_scope text,p_actor uuid,p_action text,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE keys jsonb;input jsonb;m jsonb;changes jsonb;manifest uuid;n integer;changed integer;result jsonb;v_id uuid;v_start text;v_step text;
BEGIN
 IF p_actor IS NULL OR p_action IS NULL OR p_action NOT IN('export','bulk','sequence','references') OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'KF_BD_COMMAND_INVALID'; END IF;
 PERFORM public.ac_kidflix_bd_lock_r2(p_scope);
 IF p_action IN('export','bulk','sequence') THEN keys:=public.ac_kidflix_bd_targets_r2(p_scope,p_payload->'selector',false); END IF;
 IF p_action='export' THEN
  SELECT jsonb_agg(jsonb_build_object('kind',i.kind,'id',i.entity_id,'title',CASE WHEN i.title ~ '^[=+@-]' OR left(i.title,1) IN(chr(9),chr(13),chr(10)) THEN chr(39)||i.title ELSE i.title END,'reference',coalesce(i.reference,'')) ORDER BY x.ord)
  INTO input FROM jsonb_array_elements(keys) WITH ORDINALITY x(v,ord) JOIN public.ac_kidflix_bd_inventory_r2 i ON i.scope_key=p_scope AND i.entity_id=(x.v->>'id')::uuid AND i.kind=x.v->>'kind';
  IF jsonb_array_length(input)<>jsonb_array_length(keys) THEN RAISE EXCEPTION 'KF_BD_SELECTION_CHANGED'; END IF;
  INSERT INTO public.ac_kidflix_bd_manifests_r2(scope_key,actor,items) VALUES(p_scope,p_actor,input) RETURNING id INTO v_id;
  RETURN jsonb_build_object('id',v_id,'items',input);
 ELSIF p_action='bulk' THEN
  SELECT jsonb_agg(x||jsonb_build_object('reference',p_payload->>'reference')) INTO input FROM jsonb_array_elements(keys) x;
 ELSIF p_action='sequence' THEN
  v_start:=p_payload->>'reference';v_step:=p_payload->>'step';
  IF coalesce(v_start,'') !~ '^[0-9]{1,64}$' OR coalesce(v_step,'') !~ '^[0-9]{1,64}$' OR v_step::numeric<=0 THEN RAISE EXCEPTION 'KF_BD_SEQUENCE_INVALID'; END IF;
  SELECT jsonb_agg(x.v||jsonb_build_object('reference',lpad(s.val,greatest(length(s.val),length(v_start)),'0')) ORDER BY x.ord) INTO input
  FROM jsonb_array_elements(keys) WITH ORDINALITY x(v,ord) CROSS JOIN LATERAL(SELECT trunc(v_start::numeric+(x.ord-1)*v_step::numeric)::text val) s;
 ELSE
  input:=p_payload->'rows';manifest:=nullif(p_payload->>'manifest','')::uuid;
  IF jsonb_typeof(input) IS DISTINCT FROM 'array' OR jsonb_array_length(input) NOT BETWEEN 1 AND 20000 THEN RAISE EXCEPTION 'KF_BD_ROWS_REQUIRED'; END IF;
  IF manifest IS NOT NULL THEN
   SELECT items INTO m FROM public.ac_kidflix_bd_manifests_r2 WHERE scope_key=p_scope AND id=manifest AND actor=p_actor;
   IF NOT FOUND OR jsonb_array_length(m)<>jsonb_array_length(input) THEN RAISE EXCEPTION 'BD_MANIFEST_MISMATCH'; END IF;
   IF EXISTS(SELECT 1 FROM jsonb_array_elements(m) WITH ORDINALITY a(v,i) JOIN jsonb_array_elements(input) WITH ORDINALITY b(v,i) USING(i) WHERE a.v->>'title' IS DISTINCT FROM b.v->>'title') THEN RAISE EXCEPTION 'BD_TITLE_ORDER_CHANGED'; END IF;
   SELECT jsonb_agg(jsonb_build_object('kind',a.v->>'kind','id',a.v->>'id','reference',b.v->'reference') ORDER BY a.i) INTO input FROM jsonb_array_elements(m) WITH ORDINALITY a(v,i) JOIN jsonb_array_elements(input) WITH ORDINALITY b(v,i) USING(i);
  END IF;
 END IF;
 IF jsonb_typeof(input) IS DISTINCT FROM 'array' OR jsonb_array_length(input) NOT BETWEEN 1 AND 20000 THEN RAISE EXCEPTION 'KF_BD_ROWS_REQUIRED'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(input) x WHERE jsonb_typeof(x->'reference') IS DISTINCT FROM 'string' OR x->>'reference' !~ '^[0-9]{0,64}$' OR coalesce(x->>'id','') !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$') THEN RAISE EXCEPTION 'BD_REFERENCE_MUST_BE_DIGITS_OR_BLANK'; END IF;
 n:=jsonb_array_length(input);
 IF n<>(SELECT count(DISTINCT (x->>'id')::uuid) FROM jsonb_array_elements(input) x) OR n<>(SELECT count(*) FROM jsonb_array_elements(input) x JOIN public.ac_kidflix_bd_entities_r2 e ON e.scope_key=p_scope AND e.kind=x->>'kind' AND e.entity_id=(x->>'id')::uuid) THEN RAISE EXCEPTION 'BD_PUBLIC_SELECTION_CHANGED'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('kind',x->>'kind','id',x->>'id','before',r.reference,'after',nullif(x->>'reference',''))),'[]'::jsonb) INTO changes FROM jsonb_array_elements(input) x LEFT JOIN public.ac_kidflix_bd_refs_r1 r ON r.scope_key=p_scope AND r.record_id=(x->>'id')::uuid WHERE r.reference IS DISTINCT FROM nullif(x->>'reference','');
 DELETE FROM public.ac_kidflix_bd_refs_r1 r USING jsonb_array_elements(changes) x WHERE r.scope_key=p_scope AND r.record_id=(x->>'id')::uuid AND x->>'after' IS NULL;
 UPDATE public.ac_kidflix_bd_rules_r2 r SET state='stopped',finished_at=clock_timestamp() FROM jsonb_array_elements(changes) x WHERE r.scope_key=p_scope AND r.record_id=(x->>'id')::uuid AND x->>'after' IS NULL AND r.state IN('running','waiting_reference','waiting_entity','waiting_positive_base');
 INSERT INTO public.ac_kidflix_bd_refs_r1(scope_key,record_id,reference,actor_id) SELECT p_scope,(x->>'id')::uuid,x->>'after',p_actor FROM jsonb_array_elements(changes) x WHERE x->>'after' IS NOT NULL
 ON CONFLICT(scope_key,record_id) DO UPDATE SET reference=excluded.reference,actor_id=excluded.actor_id,updated_at=now();
 changed:=jsonb_array_length(changes);
 IF changed>0 THEN
  INSERT INTO public.ac_kidflix_bd_movements_r2(scope_key,actor,manifest_id,changes) VALUES(p_scope,p_actor,manifest,changes);
  UPDATE public.ac_kidflix_bd_config_r1 SET revision=revision+1,updated_at=now(),actor_id=p_actor WHERE scope_key=p_scope;
 END IF;
 result:=jsonb_build_object('published',true,'processed',n,'changed',changed);
 INSERT INTO public.ac_kidflix_bd_receipts_r2(id,scope_key,actor,operation,payload,result) VALUES(gen_random_uuid(),p_scope,p_actor,p_action,jsonb_build_object('manifest',manifest,'processed',n),result);
 RETURN result;
END $$;

-- Patch only one config property under the original revision lock.
CREATE OR REPLACE FUNCTION public.ac_kidflix_bd_config_write_r2(p_scope text,p_actor uuid,p_key text,p_value jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE v_rev bigint; result jsonb;
BEGIN
 IF p_actor IS NULL OR p_key IS NULL OR p_key NOT IN('visible','visual','mode') OR p_value IS NULL THEN RAISE EXCEPTION 'KF_BD_CONFIG_INVALID'; END IF;
 IF (p_key='visible' AND jsonb_typeof(p_value)<>'boolean') OR (p_key='visual' AND(jsonb_typeof(p_value)<>'object' OR octet_length(p_value::text)>120000)) OR (p_key='mode' AND coalesce(p_value#>>'{}','') NOT IN('none','odometer','count-up','staggered-roll','slot-machine','ease-out')) THEN RAISE EXCEPTION 'KF_BD_CONFIG_INVALID'; END IF;
 PERFORM public.ac_kidflix_bd_lock_r2(p_scope);
 UPDATE public.ac_kidflix_bd_config_r1 SET config=jsonb_set(config,ARRAY[p_key],p_value,true),revision=revision+1,updated_at=now(),actor_id=p_actor WHERE scope_key=p_scope RETURNING revision,config->p_key INTO v_rev,result;
 INSERT INTO public.ac_kidflix_bd_receipts_r2(id,scope_key,actor,operation,payload,result) VALUES(gen_random_uuid(),p_scope,p_actor,p_key,'{}',jsonb_build_object('revision',v_rev::text,'published',true));
 INSERT INTO public.ac_kidflix_bd_movements_r2(scope_key,actor,changes) VALUES(p_scope,p_actor,jsonb_build_array(jsonb_build_object('type',CASE p_key WHEN 'visual' THEN 'global_visual' WHEN 'mode' THEN 'counter_presentation' ELSE 'visibility' END,'revision',v_rev::text)));
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.ac_kidflix_bd_history_r2(p_scope text,p_page integer,p_size integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE result jsonb;
BEGIN
 IF p_page IS NULL OR p_page<0 OR p_size IS NULL OR p_size NOT IN(20,100,1000) THEN RAISE EXCEPTION 'KF_BD_PAGE_INVALID'; END IF;
 WITH history AS MATERIALIZED(
 SELECT r.id::text AS id,r.actor::text AS actor,r.operation,r.created_at,r.result FROM public.ac_kidflix_bd_receipts_r2 r WHERE r.scope_key=p_scope
 UNION ALL SELECT 'r1-'||a.id::text,coalesce(to_jsonb(a)->>'actor',to_jsonb(a)->>'actor_id'),coalesce(to_jsonb(a)->>'action',to_jsonb(a)->>'operation','legacy'),a.created_at,jsonb_build_object('revision',to_jsonb(a)->>'revision','affected',to_jsonb(a)->'affected') FROM public.ac_kidflix_bd_audit_r1 a WHERE (CASE WHEN nullif(to_jsonb(a)->>'scope_key','') IS NOT NULL THEN to_jsonb(a)->>'scope_key' WHEN to_jsonb(a) ? 'tenant_id' AND to_jsonb(a) ? 'territory_id' THEN coalesce(nullif(to_jsonb(a)->>'tenant_id',''),'~')||'|'||coalesce(nullif(to_jsonb(a)->>'territory_id',''),'~') ELSE nullif(to_jsonb(a)->>'scope','') END)=p_scope
 UNION ALL SELECT 'export-'||id::text,actor::text,'export',created_at,jsonb_build_object('processed',jsonb_array_length(items)) FROM public.ac_kidflix_bd_manifests_r2 WHERE scope_key=p_scope
 UNION ALL SELECT 'tick-'||id::text,actor::text,'rule_tick',created_at,jsonb_build_object('changed',jsonb_array_length(changes)) FROM public.ac_kidflix_bd_movements_r2 WHERE scope_key=p_scope AND changes->0->>'type'='rule_tick'
 ), p AS(SELECT * FROM history ORDER BY created_at DESC,id OFFSET p_page::bigint*p_size LIMIT p_size)
 SELECT jsonb_build_object('total',(SELECT count(*) FROM history),'rows',coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY created_at DESC,id) FROM p),'[]'::jsonb)) INTO result;
 RETURN result;
END $$;

-- Scope-safe FOT source. Current database projection is not a browser observation.
CREATE OR REPLACE FUNCTION public.ac_kidflix_bd_fot_r2(p_scope text,p_filter jsonb,p_from timestamptz,p_to timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE result jsonb;cap constant integer:=20000;k text:=nullif(p_filter->>'kind','');cat text:=nullif(p_filter->>'category','');entity uuid:=nullif(p_filter->>'entity','')::uuid;batch uuid:=nullif(p_filter->>'batch','')::uuid;manifest uuid:=nullif(p_filter->>'manifest','')::uuid;who uuid:=nullif(p_filter->>'actor','')::uuid;refstate text:=coalesce(p_filter->>'reference','all');rulestate text:=coalesce(p_filter->>'state','all');
BEGIN
 IF jsonb_typeof(p_filter) IS DISTINCT FROM 'object' OR p_from IS NULL OR p_to IS NULL OR p_to<=p_from OR p_to-p_from>interval '366 days' OR refstate NOT IN('all','assigned','empty') OR rulestate NOT IN('all','unconfigured','running','waiting_reference','waiting_entity','waiting_positive_base','stopped','expired','limit') THEN RAISE EXCEPTION 'KF_BD_FOT_FILTER_INVALID'; END IF;
 WITH current_rows AS MATERIALIZED(
 SELECT m.*,r.actor::text rule_actor,n.updated_at reference_updated_at,n.actor_id::text reference_updated_by FROM public.ac_kidflix_bd_monitor_r2 m
 LEFT JOIN public.ac_kidflix_bd_rules_r2 r ON r.scope_key=m.scope_key AND r.record_id=m.entity_id
 LEFT JOIN public.ac_kidflix_bd_refs_r1 n ON n.scope_key=m.scope_key AND n.record_id=m.entity_id
 WHERE m.scope_key=p_scope AND (k IS NULL OR m.kind=k) AND(cat IS NULL OR m.category=cat) AND(entity IS NULL OR m.entity_id=entity)
 AND(manifest IS NULL OR EXISTS(SELECT 1 FROM public.ac_kidflix_bd_manifests_r2 x CROSS JOIN LATERAL jsonb_array_elements(x.items) z WHERE x.scope_key=p_scope AND x.id=manifest AND z->>'id'=m.entity_id::text))
 AND(batch IS NULL OR m.batch_id=batch) AND(refstate='all' OR refstate='assigned' AND m.reference IS NOT NULL OR refstate='empty' AND m.reference IS NULL)
 AND(rulestate='all' OR m.state=rulestate) AND(who IS NULL OR r.actor=who OR n.actor_id=who) ORDER BY m.kind,m.entity_id LIMIT cap+1
 ), manifests AS MATERIALIZED(
 SELECT m.id,m.actor,m.created_at,m.items FROM public.ac_kidflix_bd_manifests_r2 m WHERE m.scope_key=p_scope AND(manifest IS NULL OR m.id=manifest) AND(who IS NULL OR m.actor=who)
 AND(manifest IS NOT NULL OR m.created_at>=p_from AND m.created_at<p_to) AND((k IS NULL AND entity IS NULL) OR EXISTS(SELECT 1 FROM jsonb_array_elements(m.items) z WHERE(k IS NULL OR z->>'kind'=k) AND(entity IS NULL OR z->>'id'=entity::text))) ORDER BY m.created_at,m.id LIMIT cap+1
 ), audits AS MATERIALIZED(
 SELECT * FROM (
 SELECT a.id::text id,a.actor::text AS actor,a.manifest_id,a.created_at,a.changes FROM public.ac_kidflix_bd_movements_r2 a WHERE a.scope_key=p_scope AND(manifest IS NULL OR a.manifest_id=manifest) AND(who IS NULL OR a.actor=who)
 AND(manifest IS NOT NULL OR a.created_at>=p_from AND a.created_at<p_to) AND(batch IS NULL OR EXISTS(SELECT 1 FROM jsonb_array_elements(a.changes) b WHERE b->>'batch'=batch::text OR b->>'request'=batch::text)) AND((k IS NULL AND entity IS NULL) OR EXISTS(SELECT 1 FROM jsonb_array_elements(a.changes) z WHERE(k IS NULL OR z->>'kind'=k) AND(entity IS NULL OR z->>'id'=entity::text)))
 UNION ALL SELECT 'r1-'||a.id::text,coalesce(to_jsonb(a)->>'actor',to_jsonb(a)->>'actor_id'),NULL::uuid,a.created_at,jsonb_build_array(jsonb_build_object('type','r1_'||coalesce(to_jsonb(a)->>'action',to_jsonb(a)->>'operation','legacy'),'affected',to_jsonb(a)->'affected','revision',to_jsonb(a)->>'revision')) FROM public.ac_kidflix_bd_audit_r1 a WHERE (CASE WHEN nullif(to_jsonb(a)->>'scope_key','') IS NOT NULL THEN to_jsonb(a)->>'scope_key' WHEN to_jsonb(a) ? 'tenant_id' AND to_jsonb(a) ? 'territory_id' THEN coalesce(nullif(to_jsonb(a)->>'tenant_id',''),'~')||'|'||coalesce(nullif(to_jsonb(a)->>'territory_id',''),'~') ELSE nullif(to_jsonb(a)->>'scope','') END)=p_scope AND manifest IS NULL AND batch IS NULL AND k IS NULL AND entity IS NULL AND(who IS NULL OR coalesce(to_jsonb(a)->>'actor',to_jsonb(a)->>'actor_id')=who::text) AND a.created_at>=p_from AND a.created_at<p_to
 ) a ORDER BY created_at,id LIMIT cap+1
 ), receipts AS MATERIALIZED(
 SELECT r.id,r.actor,'catalogue'::text scope,r.operation,r.payload,r.result,r.created_at FROM public.ac_kidflix_bd_receipts_r2 r WHERE r.scope_key=p_scope AND manifest IS NULL AND(batch IS NULL OR r.id=batch) AND(who IS NULL OR r.actor=who) AND(batch IS NOT NULL OR r.created_at>=p_from AND r.created_at<p_to) ORDER BY r.created_at,r.id LIMIT cap+1
 ), projection AS MATERIALIZED(
 SELECT c.kind,c.entity_id,c.reference registry,CASE WHEN c.published AND coalesce((SELECT (config->>'visible')::boolean FROM public.ac_kidflix_bd_config_r1 WHERE scope_key=p_scope),true) THEN c.reference END projected FROM current_rows c
 )
 SELECT jsonb_build_object('at',statement_timestamp(),'revision',coalesce((SELECT revision::text FROM public.ac_kidflix_bd_config_r1 WHERE scope_key=p_scope),'0'),
 'rows',coalesce((SELECT jsonb_agg((to_jsonb(c)-'scope_key'::text)||jsonb_build_object('applied',c.applied::text,'missed',c.missed::text) ORDER BY c.kind,c.entity_id) FROM current_rows c),'[]'::jsonb),
 'manifests',coalesce((SELECT jsonb_agg(to_jsonb(m) ORDER BY m.created_at,m.id) FROM manifests m),'[]'::jsonb),'audit',coalesce((SELECT jsonb_agg(to_jsonb(a) ORDER BY a.created_at,a.id) FROM audits a),'[]'::jsonb),
 'receipts',coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY c.created_at,c.id) FROM receipts c),'[]'::jsonb),'projection',coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.kind,p.entity_id) FROM projection p),'[]'::jsonb),
 'health',(SELECT (to_jsonb(h)-'scope_key'::text)||jsonb_build_object('healthy',coalesce(h.last_tick>statement_timestamp()-interval '150 seconds' AND h.last_error IS NULL,false)) FROM public.ac_kidflix_bd_health_r2 h WHERE scope_key=p_scope),
 'visual',(SELECT ((config->'visual'::text)-'image_png'::text)||jsonb_build_object('updated_at',updated_at,'updated_by',actor_id) FROM public.ac_kidflix_bd_config_r1 WHERE scope_key=p_scope),
 'counter',(SELECT jsonb_build_object('mode',config->>'mode','updated_at',updated_at,'updated_by',actor_id) FROM public.ac_kidflix_bd_config_r1 WHERE scope_key=p_scope),
 'overflow',(SELECT count(*)>cap FROM current_rows) OR(SELECT count(*)>cap FROM manifests) OR(SELECT count(*)>cap FROM audits) OR(SELECT count(*)>cap FROM receipts)) INTO result;
 IF (result->>'overflow')::boolean OR octet_length(result::text)>20000000 THEN RAISE EXCEPTION 'KF_BD_FOT_SCOPE_TOO_LARGE'; END IF;
 RETURN result-'overflow'::text;
END $$;
CREATE OR REPLACE FUNCTION public.ac_kidflix_bd_tick_all_r2()
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE s text;
BEGIN
 FOR s IN SELECT scope_key FROM public.ac_kidflix_bd_config_r1 ORDER BY scope_key LOOP
  BEGIN
   PERFORM public.ac_kidflix_bd_tick_r2(s,NULL);
  EXCEPTION WHEN OTHERS THEN
   INSERT INTO public.ac_kidflix_bd_health_r2(scope_key,last_error) VALUES(s,left(SQLSTATE||' '||SQLERRM,500))
   ON CONFLICT(scope_key) DO UPDATE SET last_error=excluded.last_error;
  END;
 END LOOP;
END $$;
DO $$ DECLARE f record; BEGIN
 FOR f IN SELECT p.oid::regprocedure sig FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname LIKE 'ac_kidflix_bd_%_r2' LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated',f.sig);
  EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role',f.sig);
 END LOOP;
END $$;
CREATE EXTENSION IF NOT EXISTS pg_cron;
SELECT cron.schedule('kidflix-bd-network-r2','* * * * *',$job$SELECT public.ac_kidflix_bd_tick_all_r2();$job$);
DO $$ BEGIN
 IF public.ac_kidflix_bd_next_r2('000100','percent',5)<>'000105' OR public.ac_kidflix_bd_next_r2('000105','percent',10)<>'000116' OR public.ac_kidflix_bd_next_r2('999','fixed',1)<>'1000' OR public.ac_kidflix_bd_next_r2(repeat('9',64),'fixed',1) IS NOT NULL THEN RAISE EXCEPTION 'KF_BD_ARITHMETIC_FAILED'; END IF;
 IF has_table_privilege('anon','public.ac_kidflix_bd_rules_r2','SELECT') OR has_function_privilege('authenticated','public.ac_kidflix_bd_command_r2(text,uuid,uuid,text,jsonb)','EXECUTE') THEN RAISE EXCEPTION 'KF_BD_SECURITY_FAILED'; END IF;
 IF (SELECT count(*) FROM cron.job WHERE jobname='kidflix-bd-network-r2' AND active AND database=current_database())<>1 THEN RAISE EXCEPTION 'KF_BD_SCHEDULER_INSTALL_FAILED'; END IF;
END $$;
-- Rollback-only integration acceptance. Uses an existing published reference
-- inside a subtransaction and verifies that its prior state is unchanged.
DO $verify$
DECLARE target record;test_actor uuid:=gen_random_uuid();req uuid:=gen_random_uuid();stop_req uuid:=gen_random_uuid();
 selector jsonb;payload jsonb;answer jsonb;exported jsonb;prior_ref text;prior_rev bigint;observed text;test_manifest uuid;
BEGIN
 SELECT scope_key,entity_id,kind INTO target FROM public.ac_kidflix_bd_entities_r2 ORDER BY scope_key,entity_id LIMIT 1;
 IF NOT FOUND THEN
  RAISE NOTICE 'KIDFLIX_BD_R2_RUNTIME_SMOKE_SKIPPED_NO_PUBLISHED_TARGET';
  RETURN;
 END IF;
 SELECT reference INTO prior_ref FROM public.ac_kidflix_bd_refs_r1 WHERE scope_key=target.scope_key AND record_id=target.entity_id;
 SELECT revision INTO prior_rev FROM public.ac_kidflix_bd_config_r1 WHERE scope_key=target.scope_key;
 selector:=jsonb_build_object('type','keys','keys',jsonb_build_array(jsonb_build_object('kind',target.kind,'id',target.entity_id)));
 BEGIN
  answer:=public.ac_kidflix_bd_registry_write_r2(target.scope_key,test_actor,'bulk',jsonb_build_object('selector',selector,'reference','000100'));
  IF answer->>'published' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'KF_BD_BULK_SMOKE_FAILED'; END IF;
  exported:=public.ac_kidflix_bd_registry_write_r2(target.scope_key,test_actor,'export',jsonb_build_object('selector',selector));
  test_manifest:=(exported->>'id')::uuid;
  IF jsonb_array_length(exported->'items')<>1 OR exported->'items'->0->>'reference' IS DISTINCT FROM '000100' THEN RAISE EXCEPTION 'KF_BD_EXPORT_SMOKE_FAILED'; END IF;
  answer:=public.ac_kidflix_bd_registry_write_r2(target.scope_key,test_actor,'references',jsonb_build_object('manifest',test_manifest,'rows',jsonb_build_array(jsonb_build_object('title',exported->'items'->0->>'title','reference','000100'))));
  IF answer->>'published' IS DISTINCT FROM 'true' OR (answer->>'changed')::integer<>0 THEN RAISE EXCEPTION 'KF_BD_CSV_ROUNDTRIP_FAILED'; END IF;
  answer:=public.ac_kidflix_bd_registry_write_r2(target.scope_key,test_actor,'sequence',jsonb_build_object('selector',selector,'reference','000100','step','2'));
  IF answer->>'published' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'KF_BD_SEQUENCE_SMOKE_FAILED'; END IF;
  payload:=jsonb_build_object('groups',jsonb_build_array(jsonb_build_object('selector',selector,'mode','percent','amount','5','frequency',1440,'duration','7d','ends_at',NULL)));
  answer:=public.ac_kidflix_bd_command_r2(target.scope_key,test_actor,req,'start',payload);
  SELECT reference INTO observed FROM public.ac_kidflix_bd_refs_r1 WHERE scope_key=target.scope_key AND record_id=target.entity_id;
  IF observed IS DISTINCT FROM '000105' OR (answer->>'changed')::integer IS DISTINCT FROM 1 THEN RAISE EXCEPTION 'KF_BD_IMMEDIATE_INCREMENT_FAILED'; END IF;
  IF public.ac_kidflix_bd_command_r2(target.scope_key,test_actor,req,'start',payload) IS DISTINCT FROM answer THEN RAISE EXCEPTION 'KF_BD_IDEMPOTENCY_FAILED'; END IF;
  UPDATE public.ac_kidflix_bd_rules_r2 SET started_at=clock_timestamp()-interval '2 minutes',next_due=clock_timestamp()-interval '1 minute' WHERE scope_key=target.scope_key AND record_id=target.entity_id;
  PERFORM public.ac_kidflix_bd_tick_r2(target.scope_key,req);
  SELECT reference INTO observed FROM public.ac_kidflix_bd_refs_r1 WHERE scope_key=target.scope_key AND record_id=target.entity_id;
  IF observed IS DISTINCT FROM '000111' THEN RAISE EXCEPTION 'KF_BD_REPEAT_INCREMENT_FAILED'; END IF;
  answer:=public.ac_kidflix_bd_command_r2(target.scope_key,test_actor,stop_req,'stop',jsonb_build_object('selector',selector));
  IF (answer->>'stopped')::integer IS DISTINCT FROM 1 THEN RAISE EXCEPTION 'KF_BD_STOP_FAILED'; END IF;
  PERFORM public.ac_kidflix_bd_tick_r2(target.scope_key,req);
  SELECT reference INTO observed FROM public.ac_kidflix_bd_refs_r1 WHERE scope_key=target.scope_key AND record_id=target.entity_id;
  IF observed IS DISTINCT FROM '000111' THEN RAISE EXCEPTION 'KF_BD_STOP_REGRESSION'; END IF;
  UPDATE public.ac_kidflix_bd_rules_r2 SET state='running',finished_at=NULL,ends_at=clock_timestamp()-interval '1 second' WHERE scope_key=target.scope_key AND record_id=target.entity_id;
  PERFORM public.ac_kidflix_bd_tick_r2(target.scope_key,req);
  IF NOT EXISTS(SELECT 1 FROM public.ac_kidflix_bd_rules_r2 WHERE scope_key=target.scope_key AND record_id=target.entity_id AND state='expired' AND finished_at=ends_at) THEN RAISE EXCEPTION 'KF_BD_EXPIRY_FAILED'; END IF;
  IF public.ac_kidflix_bd_config_write_r2(target.scope_key,test_actor,'mode','"odometer"'::jsonb) IS DISTINCT FROM '"odometer"'::jsonb THEN RAISE EXCEPTION 'KF_BD_COUNTER_FAILED'; END IF;
  PERFORM public.ac_kidflix_bd_config_write_r2(target.scope_key,test_actor,'visible','false'::jsonb);
  PERFORM public.ac_kidflix_bd_registry_read_r2(target.scope_key,'{}',0,20);
  PERFORM public.ac_kidflix_bd_rule_read_r2(target.scope_key,'{}',0,20);
  PERFORM public.ac_kidflix_bd_history_r2(target.scope_key,0,20);
  answer:=public.ac_kidflix_bd_fot_r2(target.scope_key,jsonb_build_object('entity',target.entity_id),clock_timestamp()-interval '5 minutes',clock_timestamp()+interval '1 minute');
  IF jsonb_array_length(answer->'rows')<>1 THEN RAISE EXCEPTION 'KF_BD_FOT_SNAPSHOT_FAILED'; END IF;
  -- Also exercise unfiltered legacy audit extraction and operator-filtered history.
  PERFORM public.ac_kidflix_bd_fot_r2(target.scope_key,'{}'::jsonb,clock_timestamp()-interval '5 minutes',clock_timestamp()+interval '1 minute');
  PERFORM public.ac_kidflix_bd_fot_r2(target.scope_key,jsonb_build_object('actor',test_actor),clock_timestamp()-interval '5 minutes',clock_timestamp()+interval '1 minute');
  BEGIN
   PERFORM public.ac_kidflix_bd_targets_r2(target.scope_key||'-isolation-test',selector,false);
   RAISE EXCEPTION 'KF_BD_CROSS_SCOPE_NOT_REJECTED';
  EXCEPTION WHEN raise_exception THEN
   IF SQLERRM<>'KF_BD_SELECTION_CHANGED' THEN RAISE; END IF;
  END;
  RAISE EXCEPTION USING ERRCODE='PBD02',MESSAGE='KF_BD_SMOKE_ROLLBACK';
 EXCEPTION WHEN SQLSTATE 'PBD02' THEN NULL;
 END;
 IF (SELECT reference FROM public.ac_kidflix_bd_refs_r1 WHERE scope_key=target.scope_key AND record_id=target.entity_id) IS DISTINCT FROM prior_ref
 OR (SELECT revision FROM public.ac_kidflix_bd_config_r1 WHERE scope_key=target.scope_key) IS DISTINCT FROM prior_rev
 OR EXISTS(SELECT 1 FROM public.ac_kidflix_bd_receipts_r2 WHERE id IN(req,stop_req))
 OR EXISTS(SELECT 1 FROM public.ac_kidflix_bd_manifests_r2 WHERE id=test_manifest)
 THEN RAISE EXCEPTION 'KF_BD_SMOKE_ROLLBACK_FAILED'; END IF;
 RAISE NOTICE 'KIDFLIX_BD_R2_RUNTIME_SMOKE_ROLLBACK_PASS';
END $verify$;

NOTIFY pgrst,'reload schema';
COMMIT;
SELECT 'KIDFLIX_BD_NETWORK_R2_SQL_COMMITTED' AS result;
