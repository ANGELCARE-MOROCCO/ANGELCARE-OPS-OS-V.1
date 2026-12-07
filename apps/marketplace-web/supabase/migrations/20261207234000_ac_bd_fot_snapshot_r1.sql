-- BD-FOT R01: read-only, consistent statement snapshot; no new tables.
BEGIN;
CREATE OR REPLACE FUNCTION public.ac_bd_fot_snapshot_r1(p_filter jsonb,p_from timestamptz,p_to timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE result jsonb; cap constant integer:=20000; k text:=nullif(p_filter->>'kind',''); cat text:=nullif(p_filter->>'category',''); entity uuid:=nullif(p_filter->>'entity','')::uuid; batch uuid:=nullif(p_filter->>'batch','')::uuid; manifest uuid:=nullif(p_filter->>'manifest','')::uuid; who text:=nullif(p_filter->>'actor',''); refstate text:=coalesce(p_filter->>'reference','all'); rulestate text:=coalesce(p_filter->>'state','all');
BEGIN
 IF p_filter IS NULL OR jsonb_typeof(p_filter)<>'object' OR p_from IS NULL OR p_to IS NULL OR p_to<=p_from OR p_to-p_from>interval '366 days' OR (k IS NOT NULL AND k NOT IN('product','service','academy','b2b')) OR refstate NOT IN('all','assigned','empty') OR rulestate NOT IN('all','unconfigured','running','waiting_reference','waiting_entity','waiting_positive_base','stopped','expired','limit') THEN RAISE EXCEPTION 'BD_FOT_FILTER_INVALID'; END IF;
 WITH current_rows AS MATERIALIZED (
 SELECT m.*,r.actor AS rule_actor,n.updated_at AS reference_updated_at,n.updated_by AS reference_updated_by
 FROM public.ac_bd_rule_monitor_r1 m LEFT JOIN public.ac_bd_rules_r1 r USING(kind,entity_id) LEFT JOIN public.ac_bd_network_r1 n USING(kind,entity_id)
 WHERE (k IS NULL OR m.kind=k) AND (cat IS NULL OR m.category=cat) AND (entity IS NULL OR m.entity_id=entity)
 AND (manifest IS NULL OR EXISTS(SELECT 1 FROM public.ac_bd_manifests_r1 x CROSS JOIN LATERAL jsonb_array_elements(x.items) z WHERE x.id=manifest AND z->>'kind'=m.kind AND z->>'id'=m.entity_id::text))
 AND (batch IS NULL OR m.batch_id=batch) AND (refstate='all' OR (refstate='assigned' AND m.reference IS NOT NULL) OR (refstate='empty' AND m.reference IS NULL)) AND (rulestate='all' OR m.state=rulestate)
 AND (who IS NULL OR r.actor=who OR n.updated_by=who)
 ORDER BY m.kind,m.entity_id LIMIT cap+1
 ), manifests AS MATERIALIZED (
 SELECT m.id,m.actor,m.created_at,m.items FROM public.ac_bd_manifests_r1 m
 WHERE (manifest IS NULL OR m.id=manifest) AND (who IS NULL OR m.actor=who)
 AND (manifest IS NOT NULL OR (m.created_at>=p_from AND m.created_at<p_to))
 AND ((k IS NULL AND entity IS NULL) OR EXISTS(SELECT 1 FROM jsonb_array_elements(m.items) z WHERE (k IS NULL OR z->>'kind'=k) AND (entity IS NULL OR z->>'id'=entity::text)))
 ORDER BY m.created_at,m.id LIMIT cap+1
 ), audits AS MATERIALIZED (
 SELECT a.id::text id,a.actor,a.manifest_id,a.created_at,a.changes FROM public.ac_bd_audit_r1 a
 WHERE (manifest IS NULL OR a.manifest_id=manifest) AND (who IS NULL OR a.actor=who)
 AND (manifest IS NOT NULL OR (a.created_at>=p_from AND a.created_at<p_to))
 AND ((k IS NULL AND entity IS NULL) OR EXISTS(SELECT 1 FROM jsonb_array_elements(a.changes) z WHERE (k IS NULL OR z->>'kind'=k) AND (entity IS NULL OR z->>'id'=entity::text)))
 ORDER BY a.created_at,a.id LIMIT cap+1
 ), receipts AS MATERIALIZED (
 SELECT c.id,c.actor,c.scope,c.operation,c.payload,c.result,c.created_at FROM public.ac_bd_rule_receipts_r1 c
 WHERE c.scope='catalogue' AND manifest IS NULL AND (batch IS NULL OR c.id=batch) AND (who IS NULL OR c.actor=who)
 AND (batch IS NOT NULL OR (c.created_at>=p_from AND c.created_at<p_to))
 ORDER BY c.created_at,c.id LIMIT cap+1
 ), projection AS MATERIALIZED (
 SELECT c.kind,c.entity_id,c.reference AS registry,p.reference AS projected FROM current_rows c LEFT JOIN public.ac_bd_public_r1 p ON p.lookup_key=c.kind||':'||c.entity_id::text
 )
 SELECT jsonb_build_object(
 'at',statement_timestamp(),'revision',(SELECT revision::text FROM public.ac_bd_revision_r1 WHERE singleton),
 'rows',coalesce((SELECT jsonb_agg(to_jsonb(c)||jsonb_build_object('applied',c.applied::text,'missed',c.missed::text) ORDER BY c.kind,c.entity_id) FROM current_rows c),'[]'::jsonb),
 'manifests',coalesce((SELECT jsonb_agg(to_jsonb(m) ORDER BY m.created_at,m.id) FROM manifests m),'[]'::jsonb),
 'audit',coalesce((SELECT jsonb_agg(to_jsonb(a) ORDER BY a.created_at,a.id) FROM audits a),'[]'::jsonb),
 'receipts',coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY c.created_at,c.id) FROM receipts c),'[]'::jsonb),
 'projection',coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.kind,p.entity_id) FROM projection p),'[]'::jsonb),
 'health',(SELECT to_jsonb(h)||jsonb_build_object('healthy',coalesce(h.last_tick>statement_timestamp()-interval '150 seconds',false)) FROM public.ac_bd_rule_health_r1 h WHERE scope='catalogue'),
 'visual',(SELECT to_jsonb(v)-'image_png' FROM public.ac_bd_visual_r1 v WHERE singleton),
 'counter',(SELECT to_jsonb(c) FROM public.ac_bd_counter_r1 c WHERE scope='catalogue'),
 'overflow',(SELECT count(*)>cap FROM current_rows) OR (SELECT count(*)>cap FROM manifests) OR (SELECT count(*)>cap FROM audits) OR (SELECT count(*)>cap FROM receipts)
 ) INTO result;
 IF (result->>'overflow')::boolean OR octet_length(result::text)>20000000 THEN RAISE EXCEPTION 'BD_FOT_SCOPE_TOO_LARGE: réduire période ou périmètre; aucune troncature'; END IF;
 RETURN result-'overflow';
END $$;
REVOKE ALL ON FUNCTION public.ac_bd_fot_snapshot_r1(jsonb,timestamptz,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_bd_fot_snapshot_r1(jsonb,timestamptz,timestamptz) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
