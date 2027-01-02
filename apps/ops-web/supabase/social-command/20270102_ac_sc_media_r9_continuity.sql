-- Additive only. No existing records, workflows, or grants are modified.
BEGIN;
SET LOCAL lock_timeout = '3s';

CREATE OR REPLACE FUNCTION public.ac_sc_media_finalize_r9(
  p_asset_id uuid,
  p_verified jsonb
) RETURNS public.social_command_media_assets
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
DECLARE
  a public.social_command_media_assets%ROWTYPE;
  intent jsonb;
  requested_campaign uuid;
  resolved_campaign uuid;
  campaigns uuid[];
  collections uuid[];
  categories uuid[];
  n bigint;
  verified_size bigint;
  verified_hash text;
BEGIN
  IF jsonb_typeof(p_verified) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'MEDIA_INGEST_INVALID_GATEWAY_RECEIPT';
  END IF;
  verified_size := (p_verified->>'size_bytes')::bigint;
  verified_hash := lower(p_verified->>'sha256_hash');
  IF nullif(trim(p_verified->>'storage_key'), '') IS NULL
    OR nullif(trim(p_verified->>'safe_filename'), '') IS NULL
    OR coalesce(p_verified->>'mime_type', '') !~* '^(image|video)/[a-z0-9.+-]+$'
    OR verified_size IS NULL OR verified_size <= 0
    OR coalesce(verified_hash, '') !~ '^[a-f0-9]{64}$'
  THEN
    RAISE EXCEPTION 'MEDIA_INGEST_INVALID_GATEWAY_RECEIPT';
  END IF;

  SELECT * INTO a FROM public.social_command_media_assets
    WHERE id = p_asset_id FOR UPDATE;
  IF NOT FOUND OR coalesce(a.lifecycle_status,'active') <> 'active'
    OR a.storage_provider <> 'windows_node'
    OR a.status NOT IN ('queued','uploading','stored','inspecting','failed','ready')
  THEN
    RAISE EXCEPTION 'MEDIA_INGEST_ASSET_NOT_ELIGIBLE';
  END IF;
  IF a.size_bytes > 0 AND a.size_bytes <> verified_size THEN
    RAISE EXCEPTION 'MEDIA_INGEST_SIZE_MISMATCH';
  END IF;
  IF nullif(trim(a.sha256_hash),'') IS NOT NULL AND lower(a.sha256_hash) <> verified_hash THEN
    RAISE EXCEPTION 'MEDIA_INGEST_HASH_MISMATCH';
  END IF;

  -- Existing ready records and concurrent retries cannot overwrite readiness,
  -- campaign relationships, or historical metadata.
  IF a.status = 'ready' THEN
    IF a.storage_key IS DISTINCT FROM p_verified->>'storage_key'
       OR a.safe_filename IS DISTINCT FROM p_verified->>'safe_filename'
       OR lower(a.mime_type) IS DISTINCT FROM lower(p_verified->>'mime_type')
       OR a.size_bytes IS DISTINCT FROM verified_size
    THEN RAISE EXCEPTION 'MEDIA_INGEST_REGISTRY_MISMATCH'; END IF;
    RETURN a;
  END IF;

  intent := a.metadata->'__ac_sc_r7_placement';
  resolved_campaign := a.campaign_id;
  IF intent IS NOT NULL THEN
    requested_campaign := nullif(intent->>'campaignId','')::uuid;
    collections := ARRAY(SELECT DISTINCT x::uuid
      FROM jsonb_array_elements_text(coalesce(intent->'collectionIds', '[]'::jsonb)) AS x);
    categories := ARRAY(SELECT DISTINCT x::uuid
      FROM jsonb_array_elements_text(coalesce(intent->'categoryIds', '[]'::jsonb)) AS x);
    IF cardinality(collections) > 50 OR cardinality(categories) > 50 THEN
      RAISE EXCEPTION 'MEDIA_INGEST_INVALID_PLACEMENT';
    END IF;

    -- Lock selected taxonomy rows so their campaign associations cannot
    -- change while the ingestion transaction is finalizing.
    PERFORM 1 FROM public.social_command_media_collections
      WHERE id = ANY(collections) ORDER BY id FOR SHARE;
    SELECT count(*) INTO n FROM public.social_command_media_collections
      WHERE id = ANY(collections) AND status = 'active';
    IF n <> cardinality(collections) THEN
      RAISE EXCEPTION 'MEDIA_INGEST_INVALID_COLLECTION';
    END IF;
    PERFORM 1 FROM public.social_command_media_categories
      WHERE id = ANY(categories) ORDER BY id FOR SHARE;
    SELECT count(*) INTO n FROM public.social_command_media_categories
      WHERE id = ANY(categories) AND status = 'active';
    IF n <> cardinality(categories) THEN
      RAISE EXCEPTION 'MEDIA_INGEST_INVALID_CATEGORY';
    END IF;

    SELECT array_agg(DISTINCT cid) INTO campaigns FROM (
      SELECT a.campaign_id AS cid
      UNION ALL SELECT requested_campaign
      UNION ALL SELECT c.campaign_id FROM public.social_command_media_collections c
        WHERE c.id = ANY(collections)
      UNION ALL SELECT c.campaign_id FROM public.social_command_media_collection_items i
        JOIN public.social_command_media_collections c ON c.id=i.collection_id
        WHERE i.asset_id=p_asset_id AND c.status='active'
    ) t WHERE cid IS NOT NULL;
    resolved_campaign := coalesce(a.campaign_id, requested_campaign, (SELECT x FROM unnest(campaigns) x ORDER BY x LIMIT 1));
    PERFORM 1 FROM public.social_command_campaigns WHERE id=ANY(campaigns) ORDER BY id FOR SHARE;
    SELECT count(*) INTO n FROM public.social_command_campaigns WHERE id=ANY(campaigns) AND status<>'archived';
    IF n<>coalesce(cardinality(campaigns),0) THEN RAISE EXCEPTION 'MEDIA_INGEST_INVALID_CAMPAIGN'; END IF;

    INSERT INTO public.social_command_media_collection_items(asset_id,collection_id,sort_order)
      SELECT p_asset_id, x, 0 FROM unnest(collections) AS x
      ON CONFLICT DO NOTHING;
    INSERT INTO public.social_command_media_category_links(asset_id,category_id)
      SELECT p_asset_id, x FROM unnest(categories) AS x
      ON CONFLICT DO NOTHING;
  END IF;

  UPDATE public.social_command_media_assets SET
    status='ready',
    storage_key=p_verified->>'storage_key',
    safe_filename=p_verified->>'safe_filename',
    mime_type=p_verified->>'mime_type',
    size_bytes=verified_size,
    sha256_hash=verified_hash,
    campaign_id=resolved_campaign,
    metadata=(coalesce(a.metadata,'{}'::jsonb) ||
      CASE WHEN jsonb_typeof(p_verified->'metadata')='object'
           THEN p_verified->'metadata' ELSE '{}'::jsonb END) - '__ac_sc_r7_placement',
    updated_at=now()
  WHERE id=p_asset_id
  RETURNING * INTO a;
  RETURN a;
END;
$$;

REVOKE ALL ON FUNCTION public.ac_sc_media_finalize_r9(uuid,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ac_sc_media_finalize_r9(uuid,jsonb) TO service_role;



-- Scope: AngelCare Social Command's existing assets, collections and campaigns.
-- No historical rows are rewritten by installation.
CREATE TABLE IF NOT EXISTS public.ac_sc_media_delivery_r9 (
 asset_id uuid PRIMARY KEY REFERENCES public.social_command_media_assets(id) ON DELETE CASCADE,
 state text NOT NULL CHECK(state IN ('verified','missing','retry','unknown')),
 reason text NOT NULL, checked_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 storage_key text, sha256 text, size_bytes bigint
);
CREATE TABLE IF NOT EXISTS public.ac_sc_media_format_exclusions_r9 (
 asset_id uuid REFERENCES public.social_command_media_assets(id) ON DELETE CASCADE,
 campaign_id uuid REFERENCES public.social_command_campaigns(id) ON DELETE CASCADE,
 format text CHECK(format IN ('post','story','reel','carousel')),
 PRIMARY KEY(asset_id,campaign_id,format)
);
ALTER TABLE public.ac_sc_media_delivery_r9 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ac_sc_media_format_exclusions_r9 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ac_sc_media_delivery_r9,public.ac_sc_media_format_exclusions_r9 FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.ac_sc_media_delivery_r9,public.ac_sc_media_format_exclusions_r9 TO service_role;

CREATE OR REPLACE FUNCTION public.ac_sc_media_collection_format_r9(p_collection jsonb)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path=pg_catalog AS $$
 SELECT CASE lower(btrim(coalesce(nullif(btrim(p_collection->>'format'),''),regexp_replace(btrim(p_collection->>'name'),'^.*[[:space:]]+[-–—/][[:space:]]+',''))))
 WHEN 'post' THEN 'post' WHEN 'posts' THEN 'post' WHEN 'story' THEN 'story' WHEN 'stories' THEN 'story'
 WHEN 'reel' THEN 'reel' WHEN 'reels' THEN 'reel' WHEN 'carousel' THEN 'carousel' WHEN 'carousels' THEN 'carousel' ELSE NULL END
$$;
REVOKE ALL ON FUNCTION public.ac_sc_media_collection_format_r9(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_sc_media_collection_format_r9(jsonb) TO service_role;
CREATE OR REPLACE VIEW public.ac_sc_media_assignments_r9 WITH (security_invoker=true) AS
WITH assignments AS (
 SELECT a.id AS asset_id,c.campaign_id,public.ac_sc_media_collection_format_r9(to_jsonb(c)) AS format,c.id AS collection_id
 FROM public.social_command_media_assets a
 JOIN public.social_command_media_collection_items i ON i.asset_id=a.id
 JOIN public.social_command_media_collections c ON c.id=i.collection_id
 WHERE c.status='active' AND c.campaign_id IS NOT NULL
 UNION ALL
 SELECT a.id,a.campaign_id,f.format,NULL::uuid
 FROM public.social_command_media_assets a
 CROSS JOIN LATERAL jsonb_array_elements_text(CASE WHEN jsonb_typeof(a.metadata->'authorized_publication_formats')='array' THEN a.metadata->'authorized_publication_formats' ELSE '[]'::jsonb END) f(format)
 WHERE a.campaign_id IS NOT NULL
)
SELECT DISTINCT x.asset_id,x.campaign_id,x.format,x.collection_id FROM assignments x
 JOIN public.social_command_campaigns c ON c.id=x.campaign_id AND c.status<>'archived'
 WHERE x.format IN ('post','story','reel','carousel') AND NOT EXISTS(
 SELECT 1 FROM public.ac_sc_media_format_exclusions_r9 e WHERE (e.asset_id,e.campaign_id,e.format)=(x.asset_id,x.campaign_id,x.format));
REVOKE ALL ON public.ac_sc_media_assignments_r9 FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.ac_sc_media_assignments_r9 TO service_role;

CREATE OR REPLACE FUNCTION public.ac_sc_media_record_delivery_r9(p_asset_id uuid,p_state text,p_reason text,p_receipt jsonb)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE a public.social_command_media_assets%ROWTYPE;
BEGIN
 SELECT * INTO STRICT a FROM public.social_command_media_assets WHERE id=p_asset_id FOR SHARE;
 IF a.storage_provider<>'windows_node' OR coalesce(a.lifecycle_status,'active')<>'active' THEN RETURN; END IF;
 IF p_state NOT IN ('verified','missing','retry','unknown') OR p_reason !~ '^[A-Z0-9_]{1,100}$' THEN RAISE EXCEPTION 'MEDIA_BAD_OBSERVATION'; END IF;
 IF p_state='verified' AND (a.status<>'ready' OR coalesce(a.sha256_hash,'') !~* '^[a-f0-9]{64}$' OR lower(a.sha256_hash) IS DISTINCT FROM p_receipt->>'sha256_hash' OR a.storage_key IS DISTINCT FROM p_receipt->>'storage_key' OR a.size_bytes IS DISTINCT FROM (p_receipt->>'size_bytes')::bigint OR a.mime_type IS DISTINCT FROM p_receipt->>'mime_type') THEN RAISE EXCEPTION 'MEDIA_OBSERVATION_IDENTITY_MISMATCH'; END IF;
 INSERT INTO public.ac_sc_media_delivery_r9(asset_id,state,reason,storage_key,sha256,size_bytes)
 VALUES(a.id,p_state,p_reason,a.storage_key,lower(a.sha256_hash),a.size_bytes)
 ON CONFLICT(asset_id) DO UPDATE SET state=excluded.state,reason=excluded.reason,checked_at=clock_timestamp(),storage_key=excluded.storage_key,sha256=excluded.sha256,size_bytes=excluded.size_bytes;
END$$;
REVOKE ALL ON FUNCTION public.ac_sc_media_record_delivery_r9(uuid,text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_sc_media_record_delivery_r9(uuid,text,text,jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.ac_sc_media_recovery_candidates_r9(p_limit integer DEFAULT 2)
RETURNS SETOF public.social_command_media_assets LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,public AS $$
 SELECT a.* FROM public.social_command_media_assets a LEFT JOIN public.ac_sc_media_delivery_r9 d ON d.asset_id=a.id
 WHERE a.storage_provider='windows_node' AND coalesce(a.lifecycle_status,'active')='active' AND a.archived_at IS NULL
 AND a.status IN ('ready','queued','uploading','stored','inspecting','failed') AND a.created_at<now()-interval '2 minutes'
 AND (d.asset_id IS NULL OR d.storage_key IS DISTINCT FROM a.storage_key OR d.sha256 IS DISTINCT FROM lower(a.sha256_hash) OR d.checked_at < now()- CASE d.state WHEN 'verified' THEN interval '24 hours' WHEN 'missing' THEN interval '1 hour' ELSE interval '5 minutes' END)
 ORDER BY d.checked_at NULLS FIRST,a.created_at,a.id LIMIT greatest(1,least(4,p_limit))
$$;
REVOKE ALL ON FUNCTION public.ac_sc_media_recovery_candidates_r9(integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_sc_media_recovery_candidates_r9(integer) TO service_role;

-- Assignment is independent of physical availability. Selection still requires
-- ready state and native delivery/history guards; an interrupted upload may be assigned.
CREATE OR REPLACE FUNCTION public.ac_sc_media_assign_r9(p_asset_id uuid,p_collection_ids uuid[],p_targets jsonb,p_primary_campaign uuid,p_actor text,p_remove boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE a public.social_command_media_assets%ROWTYPE; t jsonb; cid uuid; f text; n integer;
BEGIN
 IF jsonb_typeof(p_targets) IS DISTINCT FROM 'array' OR jsonb_array_length(p_targets) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION 'MEDIA_ASSIGN_INVALID_TARGET'; END IF;
 SELECT * INTO STRICT a FROM public.social_command_media_assets WHERE id=p_asset_id FOR UPDATE;
 IF a.storage_provider<>'windows_node' OR coalesce(a.lifecycle_status,'active')<>'active' OR a.status NOT IN ('ready','queued','uploading','stored','inspecting','failed') THEN RAISE EXCEPTION 'MEDIA_ASSIGN_ASSET_NOT_ACTIVE'; END IF;
 IF NOT p_remove THEN
   IF coalesce(cardinality(p_collection_ids),0) NOT BETWEEN 1 AND 320 OR array_position(p_collection_ids,NULL) IS NOT NULL THEN RAISE EXCEPTION 'MEDIA_ASSIGN_INVALID_COLLECTION'; END IF;
   PERFORM 1 FROM public.social_command_media_collections WHERE id=ANY(p_collection_ids) ORDER BY id FOR SHARE;
   SELECT count(*) INTO n FROM public.social_command_media_collections c WHERE c.id=ANY(p_collection_ids) AND c.status='active' AND EXISTS(SELECT 1 FROM jsonb_array_elements(p_targets) j WHERE (j->>'campaignId')::uuid=c.campaign_id AND (CASE WHEN jsonb_array_length(j->'formats')=0 THEN public.ac_sc_media_collection_format_r9(to_jsonb(c)) IS NULL ELSE j->'formats' ? public.ac_sc_media_collection_format_r9(to_jsonb(c)) END));
   IF n<>cardinality(p_collection_ids) THEN RAISE EXCEPTION 'MEDIA_ASSIGN_INVALID_COLLECTION'; END IF;
 END IF;
 FOR t IN SELECT value FROM jsonb_array_elements(p_targets) LOOP
   cid:=(t->>'campaignId')::uuid;
   PERFORM 1 FROM public.social_command_campaigns WHERE id=cid AND status<>'archived' FOR SHARE;
   IF NOT FOUND OR jsonb_typeof(t->'formats') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'MEDIA_ASSIGN_INVALID_CAMPAIGN'; END IF;
   IF p_remove AND jsonb_array_length(t->'formats')=0 THEN RAISE EXCEPTION 'MEDIA_REMOVE_SELECT_EXPLICIT_FORMATS'; END IF;
   FOR f IN SELECT jsonb_array_elements_text(t->'formats') LOOP
     IF f NOT IN ('post','story','reel','carousel') THEN RAISE EXCEPTION 'MEDIA_ASSIGN_INVALID_FORMAT'; END IF;
     IF p_remove THEN
       INSERT INTO public.ac_sc_media_format_exclusions_r9 VALUES(a.id,cid,f) ON CONFLICT DO NOTHING;
       DELETE FROM public.social_command_media_collection_items i USING public.social_command_media_collections c WHERE i.asset_id=a.id AND i.collection_id=c.id AND c.campaign_id=cid AND c.status='active' AND public.ac_sc_media_collection_format_r9(to_jsonb(c))=f;
     ELSE
       DELETE FROM public.ac_sc_media_format_exclusions_r9 WHERE asset_id=a.id AND campaign_id=cid AND format=f;
     END IF;
   END LOOP;
 END LOOP;
 IF NOT p_remove THEN
   IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_targets) j WHERE (j->>'campaignId')::uuid=p_primary_campaign) THEN RAISE EXCEPTION 'MEDIA_ASSIGN_INVALID_PRIMARY'; END IF;
   INSERT INTO public.social_command_media_collection_items(asset_id,collection_id,sort_order) SELECT a.id,x,0 FROM unnest(p_collection_ids) x ON CONFLICT DO NOTHING;
   UPDATE public.social_command_media_assets SET campaign_id=coalesce(campaign_id,p_primary_campaign),updated_at=now(),updated_by=p_actor WHERE id=a.id RETURNING * INTO a;
 END IF;
 RETURN jsonb_build_object('id',a.id,'primary_campaign_id',a.campaign_id);
END$$;
REVOKE ALL ON FUNCTION public.ac_sc_media_assign_r9(uuid,uuid[],jsonb,uuid,text,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_sc_media_assign_r9(uuid,uuid[],jsonb,uuid,text,boolean) TO service_role;

-- Single-item UI edit is transactional and does not permit replacing storage metadata.
CREATE OR REPLACE FUNCTION public.ac_sc_media_edit_r9(p_asset_id uuid,p_patch jsonb,p_collection_ids uuid[])
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE a public.social_command_media_assets%ROWTYPE; proposed public.social_command_media_assets%ROWTYPE; n integer;
BEGIN
 SELECT * INTO STRICT a FROM public.social_command_media_assets WHERE id=p_asset_id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM jsonb_object_keys(p_patch) k WHERE k NOT IN ('title','description','favorite','campaign_id','tags','updated_at','updated_by')) THEN RAISE EXCEPTION 'MEDIA_EDIT_FIELD_NOT_ALLOWED'; END IF;
 proposed:=jsonb_populate_record(a,p_patch);
 IF proposed.campaign_id IS DISTINCT FROM a.campaign_id AND proposed.campaign_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.social_command_campaigns WHERE id=proposed.campaign_id AND status<>'archived') THEN RAISE EXCEPTION 'MEDIA_ASSIGN_INVALID_CAMPAIGN'; END IF;
 IF p_collection_ids IS NOT NULL THEN
  IF cardinality(p_collection_ids)>320 OR array_position(p_collection_ids,NULL) IS NOT NULL THEN RAISE EXCEPTION 'MEDIA_INVALID_COLLECTIONS'; END IF;
  PERFORM 1 FROM public.social_command_media_collections WHERE id=ANY(p_collection_ids) ORDER BY id FOR SHARE;
  SELECT count(*) INTO n FROM public.social_command_media_collections c WHERE c.id=ANY(p_collection_ids) AND (c.status='active' OR EXISTS(SELECT 1 FROM public.social_command_media_collection_items i WHERE i.asset_id=a.id AND i.collection_id=c.id));
  IF n<>cardinality(p_collection_ids) THEN RAISE EXCEPTION 'MEDIA_ASSIGN_INVALID_COLLECTION'; END IF;
  -- Only newly selected links clear an explicit removal; unchanged links retain their meaning.
  DELETE FROM public.ac_sc_media_format_exclusions_r9 e USING public.social_command_media_collections c
  WHERE e.asset_id=a.id AND e.campaign_id=c.campaign_id AND e.format=public.ac_sc_media_collection_format_r9(to_jsonb(c)) AND c.id=ANY(p_collection_ids)
  AND NOT EXISTS(SELECT 1 FROM public.social_command_media_collection_items i WHERE i.asset_id=a.id AND i.collection_id=c.id);
  DELETE FROM public.social_command_media_collection_items WHERE asset_id=a.id AND NOT collection_id=ANY(p_collection_ids);
  INSERT INTO public.social_command_media_collection_items(asset_id,collection_id,sort_order) SELECT a.id,x,0 FROM unnest(p_collection_ids) x ON CONFLICT DO NOTHING;
 END IF;
 UPDATE public.social_command_media_assets SET title=proposed.title,description=proposed.description,favorite=proposed.favorite,campaign_id=proposed.campaign_id,tags=proposed.tags,updated_at=now(),updated_by=proposed.updated_by WHERE id=a.id;
END$$;
REVOKE ALL ON FUNCTION public.ac_sc_media_edit_r9(uuid,jsonb,uuid[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_sc_media_edit_r9(uuid,jsonb,uuid[]) TO service_role;
-- A lost filename reference may be repaired only from a proven same-ID binary.
CREATE OR REPLACE FUNCTION public.ac_sc_media_repair_identity_r9(p_asset_id uuid,p_previous_key text,p_receipt jsonb)
RETURNS public.social_command_media_assets LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE a public.social_command_media_assets%ROWTYPE; k text; f text;
BEGIN
 SELECT * INTO STRICT a FROM public.social_command_media_assets WHERE id=p_asset_id FOR UPDATE;
 k:=p_receipt->>'storage_key'; f:=p_receipt->>'safe_filename';
 IF a.status<>'ready' OR a.storage_provider<>'windows_node' OR coalesce(a.lifecycle_status,'active')<>'active'
 OR a.storage_key IS DISTINCT FROM p_previous_key
 OR coalesce(a.sha256_hash,'') !~* '^[a-f0-9]{64}$'
 OR lower(a.sha256_hash) IS DISTINCT FROM p_receipt->>'sha256_hash'
 OR a.size_bytes IS DISTINCT FROM (p_receipt->>'size_bytes')::bigint
 OR a.mime_type IS DISTINCT FROM p_receipt->>'mime_type'
 OR f IS NULL OR f IN ('.','..') OR position('/' in f)>0 OR position(chr(92) in f)>0
 OR k IS DISTINCT FROM 'assets/'||a.id::text||'/'||f
 THEN RAISE EXCEPTION 'MEDIA_REPAIR_IDENTITY_MISMATCH'; END IF;
 UPDATE public.social_command_media_assets SET storage_key=k,safe_filename=f,updated_at=now() WHERE id=a.id RETURNING * INTO a;
 RETURN a;
END$$;
REVOKE ALL ON FUNCTION public.ac_sc_media_repair_identity_r9(uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_sc_media_repair_identity_r9(uuid,text,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
