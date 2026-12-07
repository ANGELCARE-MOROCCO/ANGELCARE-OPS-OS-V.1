-- BD Network R1 / autonomous numerical reference synchronization.
-- This updates BD references only, not traffic, reviews, orders, stock or sales.
BEGIN;
SET LOCAL search_path=public,pg_temp;
SET LOCAL lock_timeout='30s';
SELECT pg_advisory_xact_lock(hashtext('ac_bd_network_r1'));
DO $base$ BEGIN
 IF to_regclass('public.ac_bd_network_r1') IS NULL OR to_regclass('public.ac_bd_revision_r1') IS NULL OR to_regclass('public.ac_bd_inventory_r1') IS NULL THEN RAISE EXCEPTION 'BD_NETWORK_R1_BASE_REQUIRED'; END IF;
END $base$;
CREATE TABLE IF NOT EXISTS public.ac_bd_rules_r1(
 kind text NOT NULL CHECK(kind IN('product','service','academy','b2b')), entity_id uuid NOT NULL,
 scope text GENERATED ALWAYS AS ('catalogue'::text) STORED,
 batch_id uuid NOT NULL, mode text NOT NULL CHECK(mode IN('fixed','percent')),
 amount numeric NOT NULL CHECK(amount>0 AND amount<'1e64'::numeric),
 daily_frequency integer NOT NULL CHECK(daily_frequency BETWEEN 1 AND 1440),
 started_at timestamptz NOT NULL, ends_at timestamptz, finished_at timestamptz, next_due timestamptz NOT NULL,
 state text NOT NULL CHECK(state IN('running','waiting_reference','waiting_entity','waiting_positive_base','stopped','expired','limit')),
 slots bigint NOT NULL DEFAULT 0, applied bigint NOT NULL DEFAULT 0, missed bigint NOT NULL DEFAULT 0,
 initial_reference text, last_before text, last_after text, last_at timestamptz, actor text NOT NULL,
 PRIMARY KEY(kind,entity_id), CHECK(mode<>'fixed' OR amount=trunc(amount)), CHECK(ends_at IS NULL OR ends_at>started_at)
);
CREATE INDEX IF NOT EXISTS bd_rules_due_r1 ON public.ac_bd_rules_r1(scope,next_due) WHERE state IN('running','waiting_reference','waiting_entity','waiting_positive_base');
CREATE TABLE IF NOT EXISTS public.ac_bd_rule_receipts_r1(
 id uuid PRIMARY KEY, actor text NOT NULL, scope text NOT NULL, operation text NOT NULL, payload jsonb NOT NULL, result jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.ac_bd_rule_health_r1(
 scope text PRIMARY KEY CHECK(scope IN('catalogue')), last_tick timestamptz, last_changed integer NOT NULL DEFAULT 0, last_waiting integer NOT NULL DEFAULT 0
);
INSERT INTO public.ac_bd_rule_health_r1(scope) VALUES('catalogue') ON CONFLICT DO NOTHING;
ALTER TABLE public.ac_bd_rules_r1 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ac_bd_rule_receipts_r1 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ac_bd_rule_health_r1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ac_bd_rules_r1,public.ac_bd_rule_receipts_r1,public.ac_bd_rule_health_r1 FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.ac_bd_rules_r1,public.ac_bd_rule_health_r1 TO service_role;
GRANT SELECT,INSERT ON public.ac_bd_rule_receipts_r1 TO service_role;

-- Exact decimal arithmetic, preserving the original width for leading zeroes.
CREATE OR REPLACE FUNCTION public.ac_bd_rule_next_r1(p_reference text,p_mode text,p_amount numeric)
RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog AS $$
DECLARE n numeric; d numeric; result text;
BEGIN
 IF p_reference IS NULL OR p_reference !~ '^[0-9]{1,64}$' THEN RETURN NULL; END IF;
 IF p_mode NOT IN('fixed','percent') OR p_amount IS NULL OR p_amount<=0 OR (p_mode='fixed' AND p_amount<>trunc(p_amount)) THEN RAISE EXCEPTION 'BD_RULE_FORMULA_INVALID'; END IF;
 n:=p_reference::numeric;
 d:=CASE WHEN p_mode='fixed' THEN p_amount ELSE ceil(n*p_amount/100) END;
 result:=trunc(n+d)::text;
 IF length(result)>64 THEN RETURN NULL; END IF;
 RETURN lpad(result,greatest(length(result),length(p_reference)),'0');
END $$;

CREATE OR REPLACE VIEW public.ac_bd_rule_monitor_r1 WITH(security_barrier=true) AS
 SELECT coalesce(i.kind,r.kind) kind,coalesce(i.entity_id,r.entity_id) entity_id,
 coalesce(i.title,'[Hors catalogue]') title,coalesce(i.category,'') category,coalesce(i.seller,'') seller,
 (i.entity_id IS NOT NULL) published,
 n.reference,
 'catalogue'::text scope,
 coalesce(r.state,'unconfigured') state,r.mode,r.amount::text amount,r.daily_frequency,r.started_at,r.ends_at,r.finished_at,r.next_due,
 coalesce(r.applied,0) applied,coalesce(r.missed,0) missed,r.initial_reference,r.last_before,r.last_after,r.last_at,r.batch_id
 FROM public.ac_bd_inventory_r1 i FULL JOIN public.ac_bd_rules_r1 r USING(kind,entity_id)
 LEFT JOIN public.ac_bd_network_r1 n ON n.kind=coalesce(i.kind,r.kind) AND n.entity_id=coalesce(i.entity_id,r.entity_id);
REVOKE ALL ON public.ac_bd_rule_monitor_r1 FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.ac_bd_rule_monitor_r1 TO service_role;

-- All-selection is resolved by the database; explicit selections can span pages.
CREATE OR REPLACE FUNCTION public.ac_bd_rule_targets_r1(p_scope text,p_selector jsonb)
RETURNS TABLE(kind text,entity_id uuid) LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF p_scope NOT IN('catalogue') OR p_scope IS NULL OR jsonb_typeof(p_selector) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'BD_RULE_SCOPE_INVALID'; END IF;
 IF p_selector->>'type'='keys' THEN
  IF jsonb_typeof(p_selector->'keys') IS DISTINCT FROM 'array' OR jsonb_array_length(p_selector->'keys')=0 THEN RAISE EXCEPTION 'BD_RULE_SELECTION_REQUIRED'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_selector->'keys') x WHERE x->>'kind' IS NULL OR x->>'kind' NOT IN('product','service','academy','b2b') OR coalesce(x->>'id','') !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$') THEN RAISE EXCEPTION 'BD_RULE_TARGET_SCOPE_INVALID'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_selector->'keys') x WHERE NOT EXISTS(SELECT 1 FROM public.ac_bd_rule_monitor_r1 m WHERE m.kind=x->>'kind' AND m.entity_id=(x->>'id')::uuid AND m.scope=p_scope)) THEN RAISE EXCEPTION 'BD_RULE_TARGET_NOT_FOUND'; END IF;
  RETURN QUERY SELECT DISTINCT x->>'kind',(x->>'id')::uuid FROM jsonb_array_elements(p_selector->'keys') x;
 ELSIF p_selector->>'type'='filter' THEN
  RETURN QUERY SELECT m.kind,m.entity_id FROM public.ac_bd_rule_monitor_r1 m WHERE m.scope=p_scope
   AND (coalesce(p_selector->>'kind','all')='all' OR m.kind=p_selector->>'kind')
   AND (coalesce(p_selector->>'category','all')='all' OR m.category=p_selector->>'category')
   AND (coalesce(p_selector->>'state','all')='all' OR m.state=p_selector->>'state')
   AND (coalesce(p_selector->>'q','')='' OR strpos(lower(concat_ws(' ',m.title,m.category,m.seller,m.reference)),lower(p_selector->>'q'))>0);
 ELSE RAISE EXCEPTION 'BD_RULE_SELECTION_INVALID';
 END IF;
END $$;

-- Native worker. One lock shared with the original manual/CSV BD writer.
-- First event occurs immediately; subsequent slots are anchored to start time.
-- If a worker was offline, apply only the newest due event; record older missed
-- slots rather than producing an artificial catch-up burst. No event after expiry.
CREATE OR REPLACE FUNCTION public.ac_bd_rules_tick_r1(p_scope text,p_batch uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE t timestamptz; n integer; changed integer; waiting integer;
BEGIN
 IF p_scope NOT IN('catalogue') OR p_scope IS NULL THEN RAISE EXCEPTION 'BD_RULE_SCOPE_INVALID'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ac_bd_network_r1'));
 t:=clock_timestamp();
 UPDATE public.ac_bd_rules_r1 SET state='expired',finished_at=ends_at WHERE scope=p_scope AND state IN('running','waiting_reference','waiting_entity','waiting_positive_base') AND ends_at<=t AND (p_batch IS NULL OR batch_id=p_batch);
 WITH due AS MATERIALIZED (
  SELECT r.*,n.reference AS old_ref,(e.entity_id IS NOT NULL) AS visible,
  greatest(r.slots+1,floor(extract(epoch FROM (t-r.started_at))*r.daily_frequency/86400)::bigint+1) AS next_slot
  FROM public.ac_bd_rules_r1 r
  LEFT JOIN public.ac_bd_network_r1 n USING(kind,entity_id)
  LEFT JOIN public.ac_bd_entities_r1 e USING(kind,entity_id)
  WHERE r.scope=p_scope AND r.state IN('running','waiting_reference','waiting_entity','waiting_positive_base')
  AND r.next_due<=t AND (r.ends_at IS NULL OR t<r.ends_at) AND (p_batch IS NULL OR r.batch_id=p_batch)
 ), calculated AS MATERIALIZED (
  SELECT d.*,CASE WHEN visible AND old_ref IS NOT NULL THEN public.ac_bd_rule_next_r1(old_ref,mode,amount) ELSE NULL END AS new_ref FROM due d
 ), written AS (
  UPDATE public.ac_bd_network_r1 n SET reference=c.new_ref,updated_at=t,updated_by=c.actor
  FROM calculated c WHERE n.kind=c.kind AND n.entity_id=c.entity_id AND c.visible AND c.new_ref IS NOT NULL AND c.new_ref IS DISTINCT FROM c.old_ref
  RETURNING n.kind,n.entity_id
 ), progress AS (
  UPDATE public.ac_bd_rules_r1 r SET
   state=CASE WHEN NOT c.visible OR c.old_ref IS NULL OR c.new_ref=c.old_ref THEN 'stopped' WHEN c.new_ref IS NULL THEN 'limit' ELSE 'running' END,
   finished_at=CASE WHEN NOT c.visible OR c.old_ref IS NULL OR c.new_ref IS NULL OR c.new_ref=c.old_ref THEN t ELSE NULL END,
   slots=c.next_slot,missed=r.missed+greatest(0,c.next_slot-r.slots-1)+CASE WHEN w.entity_id IS NULL THEN 1 ELSE 0 END,
   applied=r.applied+CASE WHEN w.entity_id IS NOT NULL THEN 1 ELSE 0 END,
   initial_reference=coalesce(r.initial_reference,c.old_ref),
   last_before=CASE WHEN w.entity_id IS NOT NULL THEN c.old_ref ELSE r.last_before END,
   last_after=CASE WHEN w.entity_id IS NOT NULL THEN c.new_ref ELSE r.last_after END,
   last_at=CASE WHEN w.entity_id IS NOT NULL THEN t ELSE r.last_at END,
   next_due=r.started_at+make_interval(secs=>(c.next_slot::double precision*86400/r.daily_frequency))
  FROM calculated c LEFT JOIN written w USING(kind,entity_id)
  WHERE r.kind=c.kind AND r.entity_id=c.entity_id
  RETURNING r.kind,r.entity_id,r.state,w.entity_id IS NOT NULL AS changed,c.old_ref,c.new_ref,r.actor
 ), audited AS (
  INSERT INTO public.ac_bd_audit_r1(actor,changes)
  SELECT actor,jsonb_agg(jsonb_build_object('type','rule_tick','kind',kind,'id',entity_id,'before',old_ref,'after',new_ref,'at',t))
  FROM progress p WHERE p.changed GROUP BY actor RETURNING id
 )
 SELECT count(*)::int,count(*) FILTER(WHERE p.changed)::int,count(*) FILTER(WHERE NOT p.changed)::int INTO n,changed,waiting FROM progress p;
 IF changed>0 THEN
  UPDATE public.ac_bd_revision_r1 SET revision=revision+1 WHERE singleton;
  IF NOT FOUND THEN RAISE EXCEPTION 'BD_RULE_REVISION_MISSING'; END IF;
 END IF;
 IF p_batch IS NULL THEN UPDATE public.ac_bd_rule_health_r1 SET last_tick=t,last_changed=changed,last_waiting=waiting WHERE scope=p_scope; END IF;
 RETURN jsonb_build_object('processed',n,'changed',changed,'waiting',waiting,'at',t);
END $$;

CREATE OR REPLACE FUNCTION public.ac_bd_rule_command_r1(p_actor text,p_scope text,p_request uuid,p_operation text,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE saved public.ac_bd_rule_receipts_r1%rowtype; g jsonb; v_mode text; v_amount numeric; f integer; t timestamptz; finish timestamptz; n integer; total integer:=0; result jsonb; resolved jsonb:='[]'::jsonb; target_keys jsonb;
BEGIN
 IF nullif(trim(p_actor),'') IS NULL OR p_request IS NULL OR p_scope NOT IN('catalogue') OR p_scope IS NULL OR p_operation NOT IN('start','stop') OR p_operation IS NULL OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'BD_RULE_COMMAND_INVALID'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ac_bd_network_r1'));
 SELECT * INTO saved FROM public.ac_bd_rule_receipts_r1 WHERE id=p_request;
 IF FOUND THEN
  IF saved.actor IS DISTINCT FROM p_actor OR saved.scope IS DISTINCT FROM p_scope OR saved.operation IS DISTINCT FROM p_operation OR saved.payload IS DISTINCT FROM p_payload THEN RAISE EXCEPTION 'BD_RULE_REQUEST_CONFLICT'; END IF;
  RETURN saved.result;
 END IF;
 t:=clock_timestamp();
 IF p_operation='start' THEN
  IF jsonb_typeof(p_payload->'groups') IS DISTINCT FROM 'array' OR jsonb_array_length(p_payload->'groups')=0 THEN RAISE EXCEPTION 'BD_RULE_GROUPS_REQUIRED'; END IF;
  -- Freeze all target selections against the same pre-command inventory.
  -- Changing the first group's state cannot change the second group's filter.
  FOR g IN SELECT value FROM jsonb_array_elements(p_payload->'groups') LOOP
   SELECT coalesce(jsonb_agg(jsonb_build_object('kind',x.kind,'id',x.entity_id)),'[]'::jsonb) INTO target_keys
   FROM public.ac_bd_rule_targets_r1(p_scope,g->'selector') x;
   IF jsonb_array_length(target_keys)=0 THEN RAISE EXCEPTION 'BD_RULE_SELECTION_EMPTY'; END IF;
   resolved:=resolved||jsonb_build_array(g||jsonb_build_object('selector',jsonb_build_object('type','keys','keys',target_keys)));
  END LOOP;
  FOR g IN SELECT value FROM jsonb_array_elements(resolved) LOOP
   v_mode:=g->>'mode';
   IF v_mode IS NULL OR v_mode NOT IN('fixed','percent') OR coalesce(g->>'amount','') !~ '^[0-9]{1,64}([.][0-9]{1,12})?$' OR coalesce(g->>'frequency','') !~ '^[0-9]{1,4}$' THEN RAISE EXCEPTION 'BD_RULE_FORMULA_INVALID'; END IF;
   v_amount:=(g->>'amount')::numeric;f:=(g->>'frequency')::integer;
   IF v_amount<=0 OR v_amount>='1e64'::numeric OR (v_mode='fixed' AND trunc(v_amount)<>v_amount) OR f NOT BETWEEN 1 AND 1440 THEN RAISE EXCEPTION 'BD_RULE_FORMULA_INVALID'; END IF;
   finish:=CASE g->>'duration'
     WHEN '7d' THEN t+interval '168 hours'
     WHEN '1m' THEN ((t AT TIME ZONE 'UTC')+interval '1 month') AT TIME ZONE 'UTC'
     WHEN '1y' THEN ((t AT TIME ZONE 'UTC')+interval '1 year') AT TIME ZONE 'UTC'
     WHEN 'custom' THEN (g->>'ends_at')::timestamptz
     WHEN 'manual' THEN NULL ELSE NULL END;
   IF coalesce(g->>'duration','') NOT IN('7d','1m','1y','custom','manual') OR (g->>'duration'<>'manual' AND (finish IS NULL OR finish<=t)) THEN RAISE EXCEPTION 'BD_RULE_END_INVALID'; END IF;
   INSERT INTO public.ac_bd_rules_r1(kind,entity_id,batch_id,mode,amount,daily_frequency,started_at,ends_at,next_due,state,initial_reference,actor)
   SELECT x.kind,x.id,p_request,v_mode,v_amount,f,t,finish,t,'running',n.reference,p_actor
   FROM jsonb_to_recordset(g->'selector'->'keys') x(kind text,id uuid) LEFT JOIN public.ac_bd_network_r1 n ON n.kind=x.kind AND n.entity_id=x.id
   ON CONFLICT(kind,entity_id) DO UPDATE SET batch_id=excluded.batch_id,mode=excluded.mode,amount=excluded.amount,daily_frequency=excluded.daily_frequency,started_at=excluded.started_at,ends_at=excluded.ends_at,next_due=excluded.next_due,state='running',finished_at=NULL,slots=0,applied=0,missed=0,initial_reference=excluded.initial_reference,last_before=NULL,last_after=NULL,last_at=NULL,actor=excluded.actor;
   GET DIAGNOSTICS n=ROW_COUNT;
   IF n=0 THEN RAISE EXCEPTION 'BD_RULE_SELECTION_EMPTY'; END IF;
  END LOOP;
  IF EXISTS(SELECT 1 FROM public.ac_bd_rules_r1 r LEFT JOIN public.ac_bd_inventory_r1 i USING(kind,entity_id) WHERE r.batch_id=p_request AND (i.entity_id IS NULL OR i.reference IS NULL OR public.ac_bd_rule_next_r1(i.reference,r.mode,r.amount) IS NULL OR public.ac_bd_rule_next_r1(i.reference,r.mode,r.amount)=i.reference)) THEN RAISE EXCEPTION 'BD_RULE_REQUIRES_PUBLISHED_POSITIVE_BASE_AND_VALID_RESULT'; END IF;
 SELECT count(*)::int INTO total FROM public.ac_bd_rules_r1 WHERE batch_id=p_request;
  result:=public.ac_bd_rules_tick_r1(p_scope,p_request)||jsonb_build_object('started',total);
  IF (result->>'changed')::integer<>total THEN RAISE EXCEPTION 'BD_FIRST_EXECUTION_NOT_APPLIED'; END IF;
 ELSE
  UPDATE public.ac_bd_rules_r1 r SET state='stopped',finished_at=t FROM public.ac_bd_rule_targets_r1(p_scope,p_payload->'selector') x
  WHERE r.kind=x.kind AND r.entity_id=x.entity_id AND r.state IN('running','waiting_reference','waiting_entity','waiting_positive_base');
  GET DIAGNOSTICS total=ROW_COUNT;
  result:=jsonb_build_object('stopped',total);
 END IF;
 INSERT INTO public.ac_bd_rule_receipts_r1(id,actor,scope,operation,payload,result) VALUES(p_request,p_actor,p_scope,p_operation,p_payload,result);
 INSERT INTO public.ac_bd_audit_r1(actor,changes) VALUES(p_actor,jsonb_build_array(jsonb_build_object('type','rule_'||p_operation,'scope',p_scope,'request',p_request,'targets',total)));
 RETURN result;
END $$;

-- Server-side paging. KPIs cover the entire workspace, never just the current page.
CREATE OR REPLACE FUNCTION public.ac_bd_rule_read_r1(p_scope text,p_filter jsonb,p_page integer,p_size integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE out jsonb; totals jsonb; categories jsonb; n bigint; rows jsonb;
BEGIN
 IF p_scope NOT IN('catalogue') OR p_scope IS NULL OR p_page IS NULL OR p_page<0 OR p_size IS NULL OR p_size NOT IN(20,100,1000) THEN RAISE EXCEPTION 'BD_RULE_PAGE_INVALID'; END IF;
 SELECT jsonb_build_object('total',count(*),'running',count(*) FILTER(WHERE state='running'),'waiting',count(*) FILTER(WHERE state LIKE 'waiting_%'),'stopped',count(*) FILTER(WHERE state IN('stopped','expired','limit')),'applied',coalesce(sum(applied),0),'missed',coalesce(sum(missed),0)) INTO totals FROM public.ac_bd_rule_monitor_r1 WHERE scope=p_scope;
 SELECT coalesce(jsonb_agg(c ORDER BY c),'[]'::jsonb) INTO categories FROM (SELECT DISTINCT category c FROM public.ac_bd_rule_monitor_r1 WHERE scope=p_scope AND category<>'') t;
 WITH filtered AS MATERIALIZED (
  SELECT m.* FROM public.ac_bd_rule_monitor_r1 m
  WHERE m.scope=p_scope AND (coalesce(p_filter->>'kind','all')='all' OR m.kind=p_filter->>'kind')
   AND (coalesce(p_filter->>'category','all')='all' OR m.category=p_filter->>'category')
   AND (coalesce(p_filter->>'state','all')='all' OR m.state=p_filter->>'state')
   AND (coalesce(p_filter->>'q','')='' OR strpos(lower(concat_ws(' ',m.title,m.category,m.seller,m.reference)),lower(p_filter->>'q'))>0)
 ), page AS (SELECT * FROM filtered ORDER BY kind,entity_id OFFSET p_page::bigint*p_size LIMIT p_size)
 SELECT (SELECT count(*) FROM filtered),coalesce(jsonb_agg(to_jsonb(page) ORDER BY kind,entity_id),'[]'::jsonb) INTO n,rows FROM page;
 SELECT jsonb_build_object('last_tick',h.last_tick,'last_changed',h.last_changed,'last_waiting',h.last_waiting,'healthy',coalesce(h.last_tick>now()-interval '150 seconds',false)) INTO out FROM public.ac_bd_rule_health_r1 h WHERE scope=p_scope;
 RETURN jsonb_build_object('rows',rows,'total',n,'kpis',totals,'categories',categories,'health',out,'server_now',now());
END $$;

REVOKE ALL ON FUNCTION public.ac_bd_rule_next_r1(text,text,numeric),public.ac_bd_rule_targets_r1(text,jsonb),public.ac_bd_rules_tick_r1(text,uuid),public.ac_bd_rule_command_r1(text,text,uuid,text,jsonb),public.ac_bd_rule_read_r1(text,jsonb,integer,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_bd_rule_next_r1(text,text,numeric),public.ac_bd_rule_targets_r1(text,jsonb),public.ac_bd_rules_tick_r1(text,uuid),public.ac_bd_rule_command_r1(text,text,uuid,text,jsonb),public.ac_bd_rule_read_r1(text,jsonb,integer,integer) TO service_role;

-- One native catalogue job; no application session or external bridge.
CREATE EXTENSION IF NOT EXISTS pg_cron;
SELECT cron.schedule('angelcare-bd-catalogue-r1','* * * * *',$job$SELECT public.ac_bd_rules_tick_r1('catalogue');$job$);

DO $verify$
DECLARE v_scope text; target record; req uuid; payload jsonb; answer jsonb; initial_revision bigint; observed text; stop_req uuid;
BEGIN
 IF public.ac_bd_rule_next_r1('000100','percent',5)<>'000105' OR public.ac_bd_rule_next_r1('000105','percent',10)<>'000116' OR public.ac_bd_rule_next_r1('999','fixed',1)<>'1000' OR public.ac_bd_rule_next_r1(repeat('9',64),'fixed',1) IS NOT NULL THEN RAISE EXCEPTION 'BD_RULE_ARITHMETIC_FAILED'; END IF;
 IF has_function_privilege('anon','public.ac_bd_rule_command_r1(text,text,uuid,text,jsonb)','EXECUTE') OR has_function_privilege('authenticated','public.ac_bd_rules_tick_r1(text,uuid)','EXECUTE') OR has_table_privilege('anon','public.ac_bd_rules_r1','SELECT') THEN RAISE EXCEPTION 'BD_RULE_SECURITY_FAILED'; END IF;
 IF (SELECT count(*) FROM cron.job WHERE jobname IN('angelcare-bd-catalogue-r1') AND active AND database=current_database())<>1 THEN RAISE EXCEPTION 'BD_RULE_SCHEDULER_INSTALL_FAILED'; END IF;
 PERFORM public.ac_bd_rule_read_r1('catalogue','{}',0,20);
 SELECT revision INTO initial_revision FROM public.ac_bd_revision_r1 WHERE singleton;
 FOREACH v_scope IN ARRAY ARRAY['catalogue'] LOOP
  SELECT m.kind,m.entity_id INTO target FROM public.ac_bd_rule_monitor_r1 m WHERE m.scope=v_scope AND m.published ORDER BY m.kind,m.entity_id LIMIT 1;
  IF NOT FOUND THEN RAISE NOTICE 'BD_RULE_RUNTIME_SMOKE_NO_PUBLISHED_TARGET: %',v_scope; CONTINUE; END IF;
  BEGIN
   req:=gen_random_uuid();stop_req:=gen_random_uuid();
   INSERT INTO public.ac_bd_network_r1(kind,entity_id,reference,updated_by) VALUES(target.kind,target.entity_id,'000100','BD_RULE_SCHEMA_TEST')
    ON CONFLICT(kind,entity_id) DO UPDATE SET reference=excluded.reference,updated_by=excluded.updated_by;
   payload:=jsonb_build_object('groups',jsonb_build_array(jsonb_build_object(
    'selector',jsonb_build_object('type','keys','keys',jsonb_build_array(jsonb_build_object('kind',target.kind,'id',target.entity_id))),
    'mode','percent','amount','5','frequency',1440,'duration','7d','ends_at',NULL)));
   answer:=public.ac_bd_rule_command_r1('BD_RULE_SCHEMA_TEST',v_scope,req,'start',payload);
   SELECT reference INTO observed FROM public.ac_bd_network_r1 WHERE kind=target.kind AND entity_id=target.entity_id;
   IF observed IS DISTINCT FROM '000105' OR (answer->>'changed')::integer IS DISTINCT FROM 1 THEN RAISE EXCEPTION 'BD_RULE_START_SMOKE_FAILED: %',v_scope; END IF;
   IF public.ac_bd_rule_command_r1('BD_RULE_SCHEMA_TEST',v_scope,req,'start',payload) IS DISTINCT FROM answer THEN RAISE EXCEPTION 'BD_RULE_IDEMPOTENCY_FAILED'; END IF;
   UPDATE public.ac_bd_rules_r1 SET started_at=clock_timestamp()-interval '2 minutes',next_due=clock_timestamp()-interval '1 minute' WHERE kind=target.kind AND entity_id=target.entity_id;
   PERFORM public.ac_bd_rules_tick_r1(v_scope,req);
   SELECT reference INTO observed FROM public.ac_bd_network_r1 WHERE kind=target.kind AND entity_id=target.entity_id;
   IF observed IS DISTINCT FROM '000111' THEN RAISE EXCEPTION 'BD_RULE_REPEAT_SMOKE_FAILED: %',v_scope; END IF;
   answer:=public.ac_bd_rule_command_r1('BD_RULE_SCHEMA_TEST',v_scope,stop_req,'stop',jsonb_build_object('selector',payload->'groups'->0->'selector'));
   IF (answer->>'stopped')::integer IS DISTINCT FROM 1 THEN RAISE EXCEPTION 'BD_RULE_STOP_SMOKE_FAILED'; END IF;
   PERFORM public.ac_bd_rules_tick_r1(v_scope,req);
   SELECT reference INTO observed FROM public.ac_bd_network_r1 WHERE kind=target.kind AND entity_id=target.entity_id;
   IF observed IS DISTINCT FROM '000111' THEN RAISE EXCEPTION 'BD_RULE_STOP_REGRESSION'; END IF;
   UPDATE public.ac_bd_rules_r1 SET state='running',finished_at=NULL,ends_at=clock_timestamp()-interval '1 second' WHERE kind=target.kind AND entity_id=target.entity_id;
   PERFORM public.ac_bd_rules_tick_r1(v_scope,req);
   SELECT reference INTO observed FROM public.ac_bd_network_r1 WHERE kind=target.kind AND entity_id=target.entity_id;
   IF observed IS DISTINCT FROM '000111' OR NOT EXISTS(SELECT 1 FROM public.ac_bd_rules_r1 WHERE kind=target.kind AND entity_id=target.entity_id AND state='expired' AND finished_at=ends_at) THEN RAISE EXCEPTION 'BD_RULE_EXPIRY_REGRESSION'; END IF;
   RAISE EXCEPTION USING ERRCODE='PBD02',MESSAGE='BD_RULE_SMOKE_ROLLBACK';
  EXCEPTION WHEN SQLSTATE 'PBD02' THEN NULL;
  END;
  IF EXISTS(SELECT 1 FROM public.ac_bd_rule_receipts_r1 WHERE id IN(req,stop_req)) OR (SELECT revision FROM public.ac_bd_revision_r1 WHERE singleton) IS DISTINCT FROM initial_revision THEN RAISE EXCEPTION 'BD_RULE_SMOKE_ROLLBACK_FAILED'; END IF;
  RAISE NOTICE 'BD_RULE_START_REPEAT_STOP_ROLLBACK_PASS: %',v_scope;
 END LOOP;
 RAISE NOTICE 'ANGELCARE_BD_RULES_R1_SCHEMA_AND_SCHEDULER_PASS';
END $verify$;
NOTIFY pgrst,'reload schema';
COMMIT;
SELECT 'ANGELCARE_BD_RULES_R1_DATABASE_COMMITTED_PASS' AS result;
