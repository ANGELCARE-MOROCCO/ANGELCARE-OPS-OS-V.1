-- Add-only, service-role media placement. No workflow definition or historical
-- asset, publication, usage, category, or collection membership is rewritten.
BEGIN;
SET LOCAL lock_timeout = '3s';
CREATE OR REPLACE FUNCTION public.ac_sc_media_assign_r8(
  p_asset_id uuid, p_collection_ids uuid[], p_primary_campaign uuid, p_actor text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public
AS $$
DECLARE
  a public.social_command_media_assets%ROWTYPE;
  collection_ids uuid[];
  campaign_ids uuid[];
  n bigint;
  added bigint;
BEGIN
  IF p_collection_ids IS NULL OR cardinality(p_collection_ids) NOT BETWEEN 1 AND 320
    OR p_primary_campaign IS NULL OR array_position(p_collection_ids, NULL) IS NOT NULL
  THEN RAISE EXCEPTION 'MEDIA_ASSIGN_INVALID_TARGET'; END IF;
  SELECT array_agg(DISTINCT x ORDER BY x) INTO collection_ids FROM unnest(p_collection_ids) AS x;
  SELECT * INTO a FROM public.social_command_media_assets WHERE id=p_asset_id FOR UPDATE;
  IF NOT FOUND OR a.status <> 'ready' OR coalesce(a.lifecycle_status,'active') <> 'active'
     OR a.storage_provider <> 'windows_node' OR nullif(a.storage_key,'') IS NULL
     OR a.size_bytes <= 0
  THEN RAISE EXCEPTION 'MEDIA_ASSIGN_ASSET_NOT_READY'; END IF;
  PERFORM 1 FROM public.social_command_media_collections WHERE id=ANY(collection_ids) ORDER BY id FOR SHARE;
  SELECT count(*), array_agg(DISTINCT campaign_id) INTO n,campaign_ids
    FROM public.social_command_media_collections
    WHERE id=ANY(collection_ids) AND status='active' AND campaign_id IS NOT NULL;
  IF n <> cardinality(collection_ids) OR NOT (p_primary_campaign=ANY(campaign_ids))
  THEN RAISE EXCEPTION 'MEDIA_ASSIGN_INVALID_COLLECTION'; END IF;
  PERFORM 1 FROM public.social_command_campaigns WHERE id=ANY(campaign_ids) ORDER BY id FOR SHARE;
  SELECT count(*) INTO n FROM public.social_command_campaigns WHERE id=ANY(campaign_ids) AND status<>'archived';
  IF n <> cardinality(campaign_ids) THEN RAISE EXCEPTION 'MEDIA_ASSIGN_INVALID_CAMPAIGN'; END IF;

  INSERT INTO public.social_command_media_collection_items(asset_id,collection_id,sort_order)
    SELECT p_asset_id,x,0 FROM unnest(collection_ids) AS x ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS added=ROW_COUNT;
  -- A single canonical primary preserves legacy direct-campaign consumers.
  IF a.campaign_id IS NULL THEN
    a.updated_by := p_actor;
    UPDATE public.social_command_media_assets SET campaign_id=p_primary_campaign,
      updated_at=now(), updated_by=a.updated_by WHERE id=p_asset_id RETURNING * INTO a;
  END IF;
  RETURN jsonb_build_object('id',a.id,'primary_campaign_id',a.campaign_id,'added_collections',added);
END;
$$;
REVOKE ALL ON FUNCTION public.ac_sc_media_assign_r8(uuid,uuid[],uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_sc_media_assign_r8(uuid,uuid[],uuid,text) TO service_role;

-- Optional read model for consumers that explicitly opt in to all native
-- campaigns. Existing interfaces and direct campaign_id remain unchanged.
CREATE OR REPLACE VIEW public.ac_sc_media_campaign_memberships_r8 WITH (security_invoker=true) AS
  SELECT a.id AS asset_id, a.campaign_id, NULL::uuid AS collection_id
    FROM public.social_command_media_assets a
    WHERE a.campaign_id IS NOT NULL AND a.status='ready' AND coalesce(a.lifecycle_status,'active')='active'
  UNION
  SELECT a.id,c.campaign_id,c.id
    FROM public.social_command_media_assets a
    JOIN public.social_command_media_collection_items i ON i.asset_id=a.id
    JOIN public.social_command_media_collections c ON c.id=i.collection_id
    WHERE c.campaign_id IS NOT NULL AND c.status='active' AND a.status='ready' AND coalesce(a.lifecycle_status,'active')='active';
REVOKE ALL ON public.ac_sc_media_campaign_memberships_r8 FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.ac_sc_media_campaign_memberships_r8 TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
