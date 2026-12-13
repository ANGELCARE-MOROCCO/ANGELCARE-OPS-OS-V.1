-- Optional online indexes on the existing production schema. No activation is required.
-- Run outside BEGIN/COMMIT as database owner. No content/state/permissions are changed.
CREATE INDEX CONCURRENTLY IF NOT EXISTS ac_indexing_kidflix_scope_r1
 ON public.ac_dce_records (tenant_id,territory_id,id)
 WHERE kind IN ('experience','bundle') AND lifecycle<>'archived';
CREATE INDEX CONCURRENTLY IF NOT EXISTS ac_indexing_kidflix_editions_r1
 ON public.ac_dce_editions (locale,tenant_id,territory_id,record_id)
 INCLUDE(active_release_id) WHERE active_release_id IS NOT NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS ac_indexing_categories_r1
 ON public.angelcare_marketplace_catalog_categories (id) WHERE status='published' AND visible=true;
CREATE INDEX CONCURRENTLY IF NOT EXISTS ac_indexing_cms_publication_r1
 ON public.angelcare_marketplace_cms_pages (published_territory_id,id) WHERE publication_state='published';
CREATE INDEX CONCURRENTLY IF NOT EXISTS ac_indexing_editorial_r1
 ON public.ac_seo_power_changes (project_id,id) INCLUDE(page_id,published_at)
 WHERE state='published' AND verified_at IS NOT NULL;
