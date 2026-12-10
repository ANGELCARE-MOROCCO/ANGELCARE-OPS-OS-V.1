-- KIDFLIX BD NETWORK R1: independent, scoped identity registry. Apply once in Supabase.
BEGIN;
CREATE TABLE IF NOT EXISTS public.ac_kidflix_bd_config_r1(
 scope_key text PRIMARY KEY, revision bigint NOT NULL DEFAULT 0,
 config jsonb NOT NULL DEFAULT '{"visible":true,"visual":{"enabled":false,"source":"preset","preset_id":"v-network","image_png":null,"motion":"none","schedule":"always","start_date":null,"end_date":null,"months":[]},"mode":"none"}',
 updated_at timestamptz NOT NULL DEFAULT now(), actor_id uuid
);
CREATE TABLE IF NOT EXISTS public.ac_kidflix_bd_refs_r1(
 scope_key text NOT NULL, record_id uuid NOT NULL REFERENCES public.ac_dce_records(id) ON DELETE CASCADE,
 reference text NOT NULL CHECK(reference ~ '^[0-9]{1,64}$'),
 updated_at timestamptz NOT NULL DEFAULT now(), actor_id uuid NOT NULL,
 PRIMARY KEY(scope_key,record_id)
);
CREATE TABLE IF NOT EXISTS public.ac_kidflix_bd_audit_r1(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,scope_key text NOT NULL,actor_id uuid NOT NULL,
 revision bigint NOT NULL, action text NOT NULL, affected integer NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ac_kidflix_bd_config_r1 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ac_kidflix_bd_refs_r1 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ac_kidflix_bd_audit_r1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ac_kidflix_bd_config_r1,public.ac_kidflix_bd_refs_r1,public.ac_kidflix_bd_audit_r1 FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.ac_kidflix_bd_config_r1,public.ac_kidflix_bd_refs_r1,public.ac_kidflix_bd_audit_r1 TO service_role;
CREATE OR REPLACE FUNCTION public.ac_kidflix_bd_inventory_r1(p_scope text,p_q text DEFAULT '',p_family text DEFAULT '',p_state text DEFAULT '',p_page integer DEFAULT 1,p_size integer DEFAULT 100)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$
WITH published AS (
 SELECT r.id,r.key,r.title,r.family,array_agg(DISTINCT e.locale ORDER BY e.locale) AS locales
 FROM ac_dce_records r JOIN ac_dce_editions e ON e.record_id=r.id JOIN ac_dce_releases z ON z.id=e.active_release_id AND z.record_id=r.id
 WHERE r.scope_key=p_scope AND r.lifecycle<>'archived' AND r.kind IN ('experience','bundle') AND z.state='published'
 AND COALESCE(z.manifest->'definition'->>'visibility','free') IN ('free','public')
 GROUP BY r.id,r.key,r.title,r.family
), rows AS (
 SELECT p.*,COALESCE(b.reference,'') reference FROM published p LEFT JOIN ac_kidflix_bd_refs_r1 b ON b.record_id=p.id AND b.scope_key=p_scope
), filtered AS (
 SELECT * FROM rows WHERE (p_family='' OR family=p_family) AND (p_q='' OR position(lower(p_q) in lower(title||' '||key||' '||reference))>0)
 AND (p_state='' OR (p_state='assigned' AND reference<>'') OR (p_state='missing' AND reference=''))
), page AS (
 SELECT * FROM filtered ORDER BY key,id LIMIT greatest(1,least(p_size,1000)) OFFSET greatest(p_page-1,0)::bigint*greatest(1,least(p_size,1000))
)
SELECT jsonb_build_object('rows',COALESCE((SELECT jsonb_agg(to_jsonb(page) ORDER BY key,id) FROM page),'[]'::jsonb),
 'total',(SELECT count(*) FROM filtered),'inventory',(SELECT count(*) FROM rows),'assigned',(SELECT count(*) FROM rows WHERE reference<>''),
 'revision',COALESCE((SELECT revision::text FROM ac_kidflix_bd_config_r1 WHERE scope_key=p_scope),'0'),
 'config',(SELECT config FROM ac_kidflix_bd_config_r1 WHERE scope_key=p_scope));
$$;
CREATE OR REPLACE FUNCTION public.ac_kidflix_bd_publish_r1(p_scope text,p_actor uuid,p_expected text,p_changes jsonb,p_config jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE v_rev bigint;v_count integer;v_item jsonb;v_id uuid;v_ref text;
BEGIN
 IF p_actor IS NULL OR p_scope IS NULL OR p_scope='' OR p_expected !~ '^[0-9]+$' OR jsonb_typeof(p_changes) IS DISTINCT FROM 'array' OR jsonb_array_length(p_changes)>1000 OR (jsonb_array_length(p_changes)=0 AND p_config IS NULL) THEN RAISE EXCEPTION 'KF_BD_INVALID'; END IF;
 INSERT INTO ac_kidflix_bd_config_r1(scope_key) VALUES(p_scope) ON CONFLICT DO NOTHING;
 SELECT revision INTO v_rev FROM ac_kidflix_bd_config_r1 WHERE scope_key=p_scope FOR UPDATE;
 IF v_rev::text<>p_expected THEN RAISE EXCEPTION 'KF_BD_REVISION_CONFLICT'; END IF;
 SELECT count(DISTINCT x->>'id') INTO v_count FROM jsonb_array_elements(p_changes) x;
 IF v_count<>jsonb_array_length(p_changes) THEN RAISE EXCEPTION 'KF_BD_DUPLICATE'; END IF;
 FOR v_item IN SELECT * FROM jsonb_array_elements(p_changes) LOOP
  v_id:=(v_item->>'id')::uuid;v_ref:=v_item->>'reference';
  IF v_ref IS NULL OR v_ref !~ '^[0-9]{0,64}$' THEN RAISE EXCEPTION 'KF_BD_INVALID_REFERENCE'; END IF;
  PERFORM 1 FROM ac_dce_records r WHERE r.id=v_id AND r.scope_key=p_scope AND r.lifecycle<>'archived' AND r.kind IN ('experience','bundle') AND EXISTS(
    SELECT 1 FROM ac_dce_editions e JOIN ac_dce_releases z ON z.id=e.active_release_id AND z.record_id=r.id WHERE e.record_id=r.id AND z.state='published' AND COALESCE(z.manifest->'definition'->>'visibility','free') IN ('free','public')
  ) FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'KF_BD_RECORD_NOT_PUBLISHED'; END IF;
  IF v_ref='' THEN DELETE FROM ac_kidflix_bd_refs_r1 WHERE scope_key=p_scope AND record_id=v_id;
  ELSE INSERT INTO ac_kidflix_bd_refs_r1(scope_key,record_id,reference,actor_id) VALUES(p_scope,v_id,v_ref,p_actor)
   ON CONFLICT(scope_key,record_id) DO UPDATE SET reference=EXCLUDED.reference,actor_id=p_actor,updated_at=now(); END IF;
 END LOOP;
 IF p_config IS NOT NULL AND (jsonb_typeof(p_config) IS DISTINCT FROM 'object' OR jsonb_typeof(p_config->'visible') IS DISTINCT FROM 'boolean' OR jsonb_typeof(p_config->'visual') IS DISTINCT FROM 'object' OR COALESCE(p_config->>'mode','') NOT IN ('none','odometer','count-up','staggered-roll','slot-machine','ease-out') OR octet_length(p_config::text)>120000) THEN RAISE EXCEPTION 'KF_BD_CONFIG_INVALID'; END IF;
 UPDATE ac_kidflix_bd_config_r1 SET revision=revision+1,config=COALESCE(p_config,config),actor_id=p_actor,updated_at=now() WHERE scope_key=p_scope RETURNING revision INTO v_rev;
 INSERT INTO ac_kidflix_bd_audit_r1(scope_key,actor_id,revision,action,affected) VALUES(p_scope,p_actor,v_rev,CASE WHEN p_config IS NULL THEN 'references' ELSE 'visual' END,v_count);
 RETURN jsonb_build_object('published',true,'revision',v_rev::text,'processed',v_count);
END;$$;
REVOKE ALL ON FUNCTION public.ac_kidflix_bd_inventory_r1(text,text,text,text,integer,integer),public.ac_kidflix_bd_publish_r1(text,uuid,text,jsonb,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_kidflix_bd_inventory_r1(text,text,text,text,integer,integer),public.ac_kidflix_bd_publish_r1(text,uuid,text,jsonb,jsonb) TO service_role;
COMMIT;
SELECT 'KIDFLIX_BD_NETWORK_R1_SQL_READY' AS result;
