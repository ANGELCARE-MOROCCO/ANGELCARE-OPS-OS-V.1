-- Apply ONLY to AngelCare WSL Supabase after core R9 and gateway qualification.
-- Native procedure source is protected; drift aborts the transaction.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
SELECT pg_advisory_xact_lock(72529034);
CREATE TABLE IF NOT EXISTS angelcare_social_authority.media_continuity_r9_backup (
 object_name text PRIMARY KEY,definition text NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE angelcare_social_authority.media_continuity_r9_backup ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON angelcare_social_authority.media_continuity_r9_backup FROM PUBLIC,anon,authenticated;
DO $patch$
DECLARE src text; candidate text; anchor text; n integer;
BEGIN
 IF to_regprocedure('angelcare_social_authority.reserve_content(uuid)') IS NULL OR to_regclass('public.ac_sc_media_assignments_r9') IS NULL THEN RAISE EXCEPTION 'AC_SC_NATIVE_CONTRACT_MISSING'; END IF;
 src:=pg_get_functiondef('angelcare_social_authority.reserve_content(uuid)'::regprocedure);
 IF position('AC_SC_MEDIA_R9_ASSIGNMENT' IN src)>0 THEN RAISE EXCEPTION 'AC_SC_NATIVE_R9_ALREADY_INSTALLED'; END IF;
 IF position('media_history_blocked' IN src)=0 OR position('pg_advisory_xact_lock(72529034)' IN src)=0 OR position('approved_collection_ids' IN src)=0 OR position('v_total < v_min OR v_total > v_max' IN src)=0 THEN RAISE EXCEPTION 'AC_SC_NATIVE_RESERVATION_DRIFT'; END IF;
 INSERT INTO angelcare_social_authority.media_continuity_r9_backup(object_name,definition) VALUES('reserve_content(uuid)',src);
 -- Expand carousel discovery only to explicit carousel-format collections.
 -- Existing approved collections, min/max grouping, ordering and history remain.
 anchor:=$re$AND\s+COALESCE\(\s*r\.configuration->'approved_collection_ids',\s*'\[\]'::jsonb\s*\)\s*\?\s*id::text$re$;
 SELECT count(*) INTO n FROM regexp_matches(src,anchor,'g');IF n<>1 THEN RAISE EXCEPTION 'AC_SC_CAROUSEL_ANCHOR_DRIFT %',n; END IF;
 candidate:=regexp_replace(src,anchor,$rep$AND (COALESCE(r.configuration->'approved_collection_ids','[]'::jsonb) ? id::text OR public.ac_sc_media_collection_format_r9(to_jsonb(social_command_media_collections))='carousel')$rep$);
 -- Only replace the old per-campaign single-format collection predicate.
 anchor:=$re$WHERE\s+EXISTS\s*\(\s*SELECT 1\s+FROM public\.social_command_media_collection_items ci\s+JOIN public\.social_command_media_collections mc\s+ON mc\.id\s*=\s*ci\.collection_id\s+WHERE ci\.asset_id\s*=\s*a\.id\s+AND mc\.campaign_id\s*=\s*r\.campaign_id\s+AND mc\.status\s*=\s*'active'\s+AND\s*\([\s\S]*?ELSE '\^\$' END\)\s*\)\s*\)\s*AND a\.status\s*=\s*'ready'$re$;
 SELECT count(*) INTO n FROM regexp_matches(candidate,anchor,'g');IF n<>1 THEN RAISE EXCEPTION 'AC_SC_SINGLE_FORMAT_ANCHOR_DRIFT %',n; END IF;
 candidate:=regexp_replace(candidate,anchor,$rep$WHERE EXISTS (SELECT 1 FROM public.ac_sc_media_assignments_r9 ac WHERE ac.asset_id=a.id AND ac.campaign_id=r.campaign_id AND ac.format=r.format) /* AC_SC_MEDIA_R9_ASSIGNMENT */ AND a.status='ready'$rep$);
 -- The old global authorized-format metadata is now only a legacy fallback.
 -- Explicit old approved carousel groups remain usable unless explicitly unlinked.
 anchor:=$re$AND\s*\(\s*NOT\s*\(\s*COALESCE\(a\.metadata, '\{\}'::jsonb\)\s*\?\s*'authorized_publication_formats'\s*\)\s*OR\s*\(\s*a\.metadata->'authorized_publication_formats'\s*\)\s*\?\s*r\.format\s*\)$re$;
 SELECT count(*) INTO n FROM regexp_matches(candidate,anchor,'g');IF n<>2 THEN RAISE EXCEPTION 'AC_SC_FORMAT_METADATA_ANCHOR_DRIFT %',n; END IF;
 candidate:=regexp_replace(candidate,anchor,$rep$AND (EXISTS(SELECT 1 FROM public.ac_sc_media_assignments_r9 ac WHERE ac.asset_id=a.id AND ac.campaign_id=r.campaign_id AND ac.format=r.format) OR (COALESCE(r.configuration->'approved_collection_ids','[]'::jsonb) ? col.id::text AND (NOT (COALESCE(a.metadata,'{}'::jsonb) ? 'authorized_publication_formats') OR (a.metadata->'authorized_publication_formats') ? r.format) AND NOT EXISTS(SELECT 1 FROM public.ac_sc_media_format_exclusions_r9 e WHERE e.asset_id=a.id AND e.campaign_id=r.campaign_id AND e.format=r.format)))$rep$);
 -- The replacement includes the legacy text but not the same enclosing expression;
 -- target only the remaining original expression immediately following delivery eligibility.
 anchor:=$re$(AND angelcare_social_authority\.media_delivery_eligible\(a\.id\)\s*)AND\s*\(\s*NOT\s*\(\s*COALESCE\(a\.metadata, '\{\}'::jsonb\)\s*\?\s*'authorized_publication_formats'\s*\)\s*OR\s*\(\s*a\.metadata->'authorized_publication_formats'\s*\)\s*\?\s*r\.format\s*\)$re$;
 SELECT count(*) INTO n FROM regexp_matches(candidate,anchor,'g');IF n<>1 THEN RAISE EXCEPTION 'AC_SC_SINGLE_FORMAT_METADATA_DRIFT %',n; END IF;
 candidate:=regexp_replace(candidate,anchor,$rep$\1 AND TRUE$rep$);
 IF candidate=src OR position('media_history_blocked' IN candidate)=0 THEN RAISE EXCEPTION 'AC_SC_NATIVE_PROTECTION_DRIFT'; END IF;
 EXECUTE candidate;

 -- Extend the existing delivery gate only by an identity-verified recovery
 -- of the specifically documented historical missing-binary reason, never by
 -- removing quarantine, usage, fingerprint, reservation, or any other check.
 src:=pg_get_functiondef('angelcare_social_authority.media_delivery_eligible(uuid)'::regprocedure);
 IF position('ac_sc_binary_recovery_r04' IN src)=0 OR position('media_sync_register' IN src)=0 OR position('HISTORICAL_BINARY_NOT_RECOVERED' IN src)=0 THEN RAISE EXCEPTION 'AC_SC_NATIVE_DELIVERY_DRIFT'; END IF;
 INSERT INTO angelcare_social_authority.media_continuity_r9_backup(object_name,definition) VALUES('media_delivery_eligible(uuid)',src);
 anchor:=$re$AND\s+v\.availability_status\s*=\s*'unavailable'$re$;
 SELECT count(*) INTO n FROM regexp_matches(src,anchor,'g');IF n<>1 THEN RAISE EXCEPTION 'AC_SC_DELIVERY_ANCHOR_DRIFT'; END IF;
 candidate:=regexp_replace(src,anchor,$rep$AND v.availability_status='unavailable' AND NOT EXISTS (SELECT 1 FROM public.ac_sc_media_delivery_r9 q JOIN public.social_command_media_assets a ON a.id=q.asset_id WHERE q.asset_id=p_asset_id AND v.reason='HISTORICAL_BINARY_NOT_RECOVERED' AND q.state='verified' AND q.checked_at>v.checked_at AND q.storage_key=a.storage_key AND q.sha256=lower(a.sha256_hash) AND q.size_bytes=a.size_bytes AND a.status='ready' AND a.lifecycle_status='active')$rep$);
 -- Fresh, exact missing observations stop selecting a vanished binary; transient
 -- failures are never permanent quarantines, and a new verified receipt clears it.
 -- Avoid dependence on output whitespace: use the unique final SQL-body delimiter.
 anchor:=$re$\)\s*;\s*(\$function\$)\s*$$re$;
 SELECT count(*) INTO n FROM regexp_matches(candidate,anchor,'g');IF n<>1 THEN RAISE EXCEPTION 'AC_SC_DELIVERY_END_DRIFT'; END IF;
 candidate:=regexp_replace(candidate,anchor,$rep$) AND NOT EXISTS (SELECT 1 FROM public.ac_sc_media_delivery_r9 q JOIN public.social_command_media_assets a ON a.id=q.asset_id WHERE q.asset_id=p_asset_id AND q.state='missing' AND q.storage_key=a.storage_key AND q.sha256=lower(a.sha256_hash) AND q.size_bytes=a.size_bytes); \1$rep$);
 EXECUTE candidate;
END$patch$;

-- Existing reservation is the authority for n8n; resolver cannot pick unrelated IDs.
CREATE OR REPLACE FUNCTION public.ac_sc_media_verify_reservation_r9(p_dispatch_id uuid,p_campaign_id uuid,p_format text,p_asset_ids uuid[])
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT coalesce((SELECT d.status='reserved' AND d.publication_id IS NULL AND r.enabled AND r.campaign_id=p_campaign_id AND r.format=p_format
 AND cardinality(p_asset_ids) BETWEEN 1 AND 10 AND p_asset_ids=ARRAY(SELECT value::uuid FROM jsonb_array_elements_text(d.details->'asset_ids') WITH ORDINALITY t(value,ord) ORDER BY ord)
 AND NOT EXISTS(SELECT 1 FROM unnest(p_asset_ids) AS selected(asset_id) WHERE NOT EXISTS(SELECT 1 FROM angelcare_social_authority.consumption c JOIN public.social_command_media_assets a ON a.id=c.content_id WHERE c.dispatch_id=d.id AND c.content_kind='media' AND c.status='reserved' AND c.content_id=selected.asset_id AND c.content_fingerprint=a.sha256_hash))
 FROM angelcare_social_authority.dispatches d JOIN angelcare_social_authority.routes r ON r.id=d.route_id WHERE d.id=p_dispatch_id),false)
$$;
REVOKE ALL ON FUNCTION public.ac_sc_media_verify_reservation_r9(uuid,uuid,text,uuid[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_sc_media_verify_reservation_r9(uuid,uuid,text,uuid[]) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
