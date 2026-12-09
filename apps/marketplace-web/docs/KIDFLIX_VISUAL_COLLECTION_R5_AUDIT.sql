-- KIDFLIX VISUAL COLLECTION R5: read-only inventory, not a publication or rights change.
-- Source of truth: each active edition's immutable published manifest.
-- This diagnostic does not assert tenant scope or delivery availability; runtime getDetail remains authoritative.
WITH published AS (
 SELECT e.record_id, e.locale, r.id AS release_id, r.manifest,
        COALESCE(r.manifest->'definition','{}'::jsonb) AS definition
 FROM public.ac_dce_editions e
 JOIN public.ac_dce_releases r ON r.id=e.active_release_id AND r.record_id=e.record_id
 JOIN public.ac_dce_records root ON root.id=e.record_id
 WHERE r.state='published' AND root.lifecycle<>'archived'
 AND r.manifest->>'family'='visual-cards'
), refs AS (
 SELECT p.release_id, p.locale, x.id
 FROM published p
 CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(p.definition->'cards')='array' THEN p.definition->'cards' ELSE '[]'::jsonb END) card
 CROSS JOIN LATERAL (VALUES(card->>'assetId'),(card->>'backAssetId')) x(id)
 WHERE NULLIF(x.id,'') IS NOT NULL
), counts AS (
 SELECT refs.release_id,refs.locale,count(DISTINCT refs.id) AS attached_images,
 count(DISTINCT refs.id) FILTER(WHERE a.status='active'
 AND a.mime_type IN ('image/png','image/jpeg')
 AND COALESCE(a.metadata->>'status','')<>'failed'
 AND (a.rights_expires_at IS NULL OR a.rights_expires_at>now())
 AND COALESCE(NULLIF(a.public_url,''),NULLIF(a.desktop_url,'')) IS NOT NULL) AS candidate_files
 FROM refs LEFT JOIN public.angelcare_marketplace_media_assets a ON a.id::text=refs.id
 GROUP BY refs.release_id,refs.locale
)
SELECT p.record_id,p.release_id,p.locale,p.manifest->>'key' AS experience_key,p.manifest->>'title' AS title,
 p.definition->'downloadAllowed' AS download_permission,p.definition->'printAllowed' AS print_permission,
 COALESCE(c.attached_images,0) AS referenced_media,COALESCE(c.candidate_files,0) AS candidate_files,
 CASE WHEN p.definition->'downloadAllowed' IS DISTINCT FROM 'true'::jsonb THEN 'REVIEW_PERMISSION'
 WHEN COALESCE(c.candidate_files,0)=0 THEN 'REVIEW_MEDIA'
 WHEN c.candidate_files<c.attached_images THEN 'PARTIAL_MEDIA'
 WHEN c.candidate_files>100 THEN 'INDIVIDUAL_ONLY_LIMIT'
 ELSE 'CANDIDATE_VERIFY_RUNTIME' END AS diagnostic
FROM published p LEFT JOIN counts c ON c.release_id=p.release_id AND c.locale=p.locale
ORDER BY experience_key,p.locale;
