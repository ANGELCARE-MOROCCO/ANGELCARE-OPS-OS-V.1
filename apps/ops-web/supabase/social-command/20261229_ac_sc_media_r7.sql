-- Additive only. No existing records, workflows, or grants are modified.
BEGIN;
SET LOCAL lock_timeout = '3s';

CREATE OR REPLACE FUNCTION public.ac_sc_media_finalize_r7(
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
    IF coalesce(cardinality(campaigns),0) > 1 THEN
      RAISE EXCEPTION 'MEDIA_INGEST_CAMPAIGN_CONFLICT';
    END IF;
    resolved_campaign := campaigns[1];
    IF resolved_campaign IS NOT NULL THEN
      PERFORM 1 FROM public.social_command_campaigns
        WHERE id = resolved_campaign AND status <> 'archived' FOR SHARE;
      IF NOT FOUND THEN RAISE EXCEPTION 'MEDIA_INGEST_INVALID_CAMPAIGN'; END IF;
    END IF;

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

REVOKE ALL ON FUNCTION public.ac_sc_media_finalize_r7(uuid,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ac_sc_media_finalize_r7(uuid,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
