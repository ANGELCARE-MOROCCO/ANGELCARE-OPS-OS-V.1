-- Approved service request configurator R1: READ ONLY audit; installs/modifies nothing.
-- The redesign uses the existing Category-Native MZ2 / Conversion / Operational Reception runtime.
-- Missing prerequisites must be investigated against the deployment migration ledger, not blindly reinstalled.
BEGIN READ ONLY;
SELECT 'SERVICE_REQUEST_CONFIGURATOR_R1' AS audit, current_database() AS database_name;

WITH required(name) AS (VALUES
 ('angelcare_marketplace_catalog_items'),
 ('angelcare_marketplace_experience_schemas'),
 ('angelcare_marketplace_experience_schema_fields'),
 ('angelcare_marketplace_experience_variant_groups'),
 ('angelcare_marketplace_experience_sessions'),
 ('angelcare_marketplace_experience_configuration_snapshots'),
 ('angelcare_marketplace_experience_price_results'),
 ('angelcare_marketplace_experience_availability_results'),
 ('angelcare_marketplace_experience_handover_events'),
 ('angelcare_marketplace_conversion_sessions'),
 ('angelcare_marketplace_conversion_price_snapshots'),
 ('angelcare_marketplace_conversion_consents'),
 ('angelcare_marketplace_conversion_outcomes'),
 ('angelcare_marketplace_conversion_availability_holds'),
 ('angelcare_marketplace_intake_events')
)
SELECT name AS required_table,
 CASE WHEN to_regclass('public.'||name) IS NOT NULL THEN 'PASS' ELSE 'MISSING' END AS status
FROM required ORDER BY name;

SELECT 'native_session_retry_uniqueness' AS prerequisite,
 EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.angelcare_marketplace_experience_sessions')
 AND contype='u' AND pg_get_constraintdef(oid) LIKE '%visitor_reference_hash, idempotency_key%') AS installed;

SELECT 'journey_materialization' AS prerequisite,
 EXISTS(SELECT 1 FROM pg_trigger WHERE tgname='trg_ac_materialize_journey_from_conversion'
 AND tgrelid=to_regclass('public.angelcare_marketplace_conversion_outcomes')
 AND tgenabled IN ('O','A') AND NOT tgisinternal) AS enabled;

SELECT 'public.angelcare_marketplace_receive_conversion(text,text,uuid,uuid,text,text)' AS required_rpc,
 CASE WHEN to_regprocedure('public.angelcare_marketplace_receive_conversion(text,text,uuid,uuid,text,text)') IS NOT NULL
 THEN 'PASS' ELSE 'MISSING' END AS installed,
 CASE WHEN to_regrole('service_role') IS NULL THEN false ELSE
 coalesce(has_function_privilege('service_role',
 to_regprocedure('public.angelcare_marketplace_receive_conversion(text,text,uuid,uuid,text,text)'), 'EXECUTE'),false) END AS service_role_can_execute;

-- These reviews belong to the previously delivered detail pages, not the service request form.
SELECT 'product_detail_reviews' AS optional_detail_module,
 to_regclass('public.angelcare_marketplace_product_reviews_r1') IS NOT NULL AS installed
UNION ALL
SELECT 'service_detail_reviews',
 to_regclass('public.angelcare_marketplace_service_reviews_r1') IS NOT NULL;
COMMIT;
