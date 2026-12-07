-- BD NETWORK R1 / global visual identity. Requires the existing R1 registry.
BEGIN;
SET LOCAL search_path=public,pg_temp;
SELECT pg_advisory_xact_lock(hashtext('ac_bd_network_r1'));
DO $base$ BEGIN
 IF to_regclass('public.ac_bd_network_r1') IS NULL OR to_regclass('public.ac_bd_audit_r1') IS NULL OR to_regclass('public.ac_bd_revision_r1') IS NULL OR NOT EXISTS(SELECT 1 FROM public.ac_bd_revision_r1 WHERE singleton) THEN RAISE EXCEPTION 'BD_NETWORK_R1_BASE_REQUIRED'; END IF;
END $base$;
CREATE TABLE IF NOT EXISTS public.ac_bd_visual_r1(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 enabled boolean NOT NULL DEFAULT false,
 source text NOT NULL CHECK(source IN('preset','upload')),
 preset_id text,
 image_png text,
 image_token text GENERATED ALWAYS AS (md5(image_png)) STORED,
 motion text NOT NULL CHECK(motion IN('none','drift-left','drift-right','drift-up','drift-down','pulse','breath','sway','tilt-left','tilt-right','spin','reverse-spin','orbit','bounce','slide-pop','float','soft-fade','wave','flip-x','flip-y','stretch','glide-diagonal','soft-glow')),
 schedule text NOT NULL CHECK(schedule IN('always','range','months')),
 start_date date,end_date date,months integer[] NOT NULL DEFAULT '{}',
 updated_by text NOT NULL,updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK((source='preset' AND preset_id IS NOT NULL AND preset_id IN('v-arrow-left','v-arrow-right','v-arrow-up','v-arrow-down','v-chevron-left','v-chevron-right','v-double-left','v-double-right','v-trend-up','v-trend-down','v-car','v-truck','v-bus','v-bike','v-plug','v-bolt','v-battery','v-charger','v-road','v-pin','v-globe','v-leaf','v-sun','v-moon','v-snow','v-cloud','v-rain','v-flame','v-star','v-heart','v-check','v-cross','v-plus','v-minus','v-circle','v-square','v-diamond','v-triangle','v-flag','v-tag','v-gift','v-percent','v-clock','v-calendar','v-shield','v-lock','v-key','v-tool','v-store','v-box','v-cart','v-trophy','v-crown','v-target','v-wave','v-rocket','v-sparkles','v-network','v-link','v-handshake','v-bell','v-megaphone','v-ticket','v-bookmark','e-mobility-01','e-mobility-02','e-mobility-03','e-mobility-04','e-mobility-05','e-mobility-06','e-mobility-07','e-mobility-08','e-mobility-09','e-mobility-10','e-mobility-11','e-mobility-12','e-mobility-13','e-mobility-14','e-mobility-15','e-mobility-16','e-mobility-17','e-mobility-18','e-mobility-19','e-mobility-20','e-mobility-21','e-mobility-22','e-mobility-23','e-mobility-24','e-mobility-25','e-mobility-26','e-mobility-27','e-mobility-28','e-mobility-29','e-mobility-30','e-mobility-31','e-mobility-32','e-mobility-33','e-mobility-34','e-mobility-35','e-mobility-36','e-mobility-37','e-mobility-38','e-mobility-39','e-mobility-40','e-mobility-41','e-mobility-42','e-arrows-01','e-arrows-02','e-arrows-03','e-arrows-04','e-arrows-05','e-arrows-06','e-arrows-07','e-arrows-08','e-arrows-09','e-arrows-10','e-arrows-11','e-arrows-12','e-arrows-13','e-arrows-14','e-arrows-15','e-arrows-16','e-arrows-17','e-arrows-18','e-arrows-19','e-arrows-20','e-arrows-21','e-arrows-22','e-arrows-23','e-arrows-24','e-arrows-25','e-arrows-26','e-arrows-27','e-seasons-01','e-seasons-02','e-seasons-03','e-seasons-04','e-seasons-05','e-seasons-06','e-seasons-07','e-seasons-08','e-seasons-09','e-seasons-10','e-seasons-11','e-seasons-12','e-seasons-13','e-seasons-14','e-seasons-15','e-seasons-16','e-seasons-17','e-seasons-18','e-seasons-19','e-seasons-20','e-seasons-21','e-seasons-22','e-seasons-23','e-seasons-24','e-seasons-25','e-seasons-26','e-seasons-27','e-seasons-28','e-seasons-29','e-seasons-30','e-seasons-31','e-seasons-32','e-seasons-33','e-seasons-34','e-seasons-35','e-seasons-36','e-seasons-37','e-seasons-38','e-seasons-39','e-seasons-40','e-seasons-41','e-seasons-42','e-seasons-43','e-seasons-44','e-seasons-45','e-seasons-46','e-seasons-47','e-seasons-48','e-seasons-49','e-seasons-50','e-seasons-51','e-seasons-52','e-commerce-01','e-commerce-02','e-commerce-03','e-commerce-04','e-commerce-05','e-commerce-06','e-commerce-07','e-commerce-08','e-commerce-09','e-commerce-10','e-commerce-11','e-commerce-12','e-commerce-13','e-commerce-14','e-commerce-15','e-commerce-16','e-commerce-17','e-commerce-18','e-commerce-19','e-commerce-20','e-commerce-21','e-commerce-22','e-commerce-23','e-commerce-24','e-commerce-25','e-commerce-26','e-commerce-27','e-commerce-28','e-commerce-29','e-commerce-30','e-commerce-31','e-commerce-32','e-commerce-33','e-commerce-34','e-commerce-35','e-commerce-36','e-commerce-37','e-commerce-38','e-commerce-39','e-commerce-40','e-commerce-41','e-commerce-42','e-commerce-43','e-commerce-44','e-commerce-45','e-commerce-46','e-commerce-47','e-commerce-48','e-commerce-49','e-commerce-50','e-commerce-51','e-commerce-52','e-symbols-01','e-symbols-02','e-symbols-03','e-symbols-04','e-symbols-05','e-symbols-06','e-symbols-07','e-symbols-08','e-symbols-09','e-symbols-10','e-symbols-11','e-symbols-12','e-symbols-13','e-symbols-14','e-symbols-15','e-symbols-16','e-symbols-17','e-symbols-18','e-symbols-19','e-symbols-20','e-symbols-21','e-symbols-22','e-symbols-23','e-symbols-24','e-symbols-25','e-symbols-26','e-symbols-27','e-symbols-28','e-symbols-29','e-symbols-30','e-symbols-31','e-symbols-32','e-symbols-33','e-symbols-34','e-symbols-35','e-symbols-36','e-symbols-37','e-symbols-38','e-symbols-39','e-symbols-40','e-symbols-41','e-symbols-42','e-symbols-43','e-symbols-44','e-symbols-45','e-symbols-46','e-symbols-47','e-symbols-48','e-symbols-49','e-symbols-50','e-symbols-51','e-symbols-52','e-lifestyle-01','e-lifestyle-02','e-lifestyle-03','e-lifestyle-04','e-lifestyle-05','e-lifestyle-06','e-lifestyle-07','e-lifestyle-08','e-lifestyle-09','e-lifestyle-10','e-lifestyle-11','e-lifestyle-12','e-lifestyle-13','e-lifestyle-14','e-lifestyle-15','e-lifestyle-16','e-lifestyle-17','e-lifestyle-18','e-lifestyle-19','e-lifestyle-20','e-lifestyle-21','e-lifestyle-22','e-lifestyle-23','e-lifestyle-24','e-lifestyle-25','e-lifestyle-26','e-lifestyle-27','e-lifestyle-28','e-lifestyle-29','e-lifestyle-30','e-lifestyle-31','e-lifestyle-32','e-lifestyle-33','e-lifestyle-34','e-lifestyle-35','e-lifestyle-36','e-lifestyle-37','e-lifestyle-38','e-lifestyle-39','e-lifestyle-40','e-lifestyle-41','e-lifestyle-42','e-lifestyle-43','e-lifestyle-44','e-lifestyle-45','e-lifestyle-46','e-lifestyle-47','e-lifestyle-48') AND image_png IS NULL)
 OR (source='upload' AND preset_id IS NULL AND image_png IS NOT NULL AND length(image_png) BETWEEN 60 AND 100000 AND image_png ~ '^[A-Za-z0-9+/]+={0,2}$')),
 CHECK((schedule='always' AND start_date IS NULL AND end_date IS NULL AND cardinality(months)=0)
 OR (schedule='range' AND start_date IS NOT NULL AND end_date IS NOT NULL AND start_date<=end_date AND cardinality(months)=0)
 OR (schedule='months' AND start_date IS NULL AND end_date IS NULL AND cardinality(months) BETWEEN 1 AND 12 AND months <@ ARRAY[1,2,3,4,5,6,7,8,9,10,11,12] AND array_position(months,NULL) IS NULL))
);
ALTER TABLE public.ac_bd_visual_r1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ac_bd_visual_r1 FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.ac_bd_visual_r1 TO service_role;
-- One public projection, independent of the number and of the entity type.
CREATE OR REPLACE VIEW public.ac_bd_visual_public_r1 WITH(security_barrier=true) AS
 SELECT enabled,source,preset_id,image_png,motion,schedule,start_date,end_date,months,image_token
 FROM public.ac_bd_visual_r1
 WHERE singleton AND enabled AND (
 schedule='always' OR
 (schedule='range' AND (now() AT TIME ZONE 'UTC')::date BETWEEN start_date AND end_date) OR
 (schedule='months' AND extract(month FROM now() AT TIME ZONE 'UTC')::integer=ANY(months))
 );
REVOKE ALL ON public.ac_bd_visual_public_r1 FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.ac_bd_visual_public_r1 TO anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.ac_bd_visual_publish_r1(p_actor text,p_config jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE v public.ac_bd_visual_r1%rowtype; b bytea;
BEGIN
 IF nullif(trim(p_actor),'') IS NULL OR jsonb_typeof(p_config) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'BD_VISUAL_INPUT_INVALID'; END IF;
 v:=jsonb_populate_record(NULL::public.ac_bd_visual_r1,p_config);
 IF v.source='upload' THEN
  IF v.image_png IS NULL OR length(v.image_png)>100000 THEN RAISE EXCEPTION 'BD_VISUAL_IMAGE_INVALID'; END IF;
  b:=decode(v.image_png,'base64');
  IF octet_length(b)<45 OR octet_length(b)>75000 OR substring(b FROM 1 FOR 8)<>decode('89504e470d0a1a0a','hex')
   OR substring(b FROM 13 FOR 12)<>decode('494844520000008000000080','hex')
   OR substring(b FROM octet_length(b)-7 FOR 4)<>decode('49454e44','hex') THEN RAISE EXCEPTION 'BD_VISUAL_IMAGE_INVALID'; END IF;
 END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ac_bd_network_r1'));
 INSERT INTO public.ac_bd_visual_r1(singleton,enabled,source,preset_id,image_png,motion,schedule,start_date,end_date,months,updated_by)
 VALUES(true,v.enabled,v.source,v.preset_id,v.image_png,v.motion,v.schedule,v.start_date,v.end_date,v.months,p_actor)
 ON CONFLICT(singleton) DO UPDATE SET enabled=excluded.enabled,source=excluded.source,preset_id=excluded.preset_id,image_png=excluded.image_png,
 motion=excluded.motion,schedule=excluded.schedule,start_date=excluded.start_date,end_date=excluded.end_date,months=excluded.months,updated_by=excluded.updated_by,updated_at=now();
 INSERT INTO public.ac_bd_audit_r1(actor,changes) VALUES(p_actor,jsonb_build_array(jsonb_build_object('type','global_visual','enabled',v.enabled,'source',v.source,'preset',v.preset_id,'motion',v.motion,'schedule',v.schedule,'start_date',v.start_date,'end_date',v.end_date,'months',v.months,'image_bytes',coalesce(octet_length(b),0))));
 UPDATE public.ac_bd_revision_r1 SET revision=revision+1 WHERE singleton;
 IF NOT FOUND THEN RAISE EXCEPTION 'BD_VISUAL_REVISION_SIGNAL_MISSING'; END IF;
 RETURN jsonb_build_object('published',true);
END $$;
REVOKE ALL ON FUNCTION public.ac_bd_visual_publish_r1(text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_bd_visual_publish_r1(text,jsonb) TO service_role;
DO $verify$
DECLARE before_revision bigint; actual_revision bigint; p jsonb;
BEGIN
 IF has_table_privilege('anon','public.ac_bd_visual_r1','SELECT') OR has_function_privilege('authenticated','public.ac_bd_visual_publish_r1(text,jsonb)','EXECUTE') OR NOT has_table_privilege('anon','public.ac_bd_visual_public_r1','SELECT') THEN RAISE EXCEPTION 'BD_VISUAL_PERMISSIONS_FAILED'; END IF;
 PERFORM count(*) FROM public.ac_bd_visual_public_r1;
 -- Exercise the real transaction and active/hidden projection without retaining test records.
 SELECT revision INTO before_revision FROM public.ac_bd_revision_r1 WHERE singleton;
 BEGIN
  p:=jsonb_build_object('enabled',true,'source','preset','preset_id','v-arrow-left','image_png',NULL,'motion','none','schedule','always','start_date',NULL,'end_date',NULL,'months','[]'::jsonb);
  PERFORM public.ac_bd_visual_publish_r1('BD_VISUAL_SCHEMA_TEST',p);
  IF NOT EXISTS(SELECT 1 FROM public.ac_bd_visual_public_r1 WHERE preset_id='v-arrow-left') THEN RAISE EXCEPTION 'BD_VISUAL_ACTIVE_PROJECTION_FAILED'; END IF;
  SELECT revision INTO actual_revision FROM public.ac_bd_revision_r1 WHERE singleton;
  IF actual_revision<>before_revision+1 THEN RAISE EXCEPTION 'BD_VISUAL_SIGNAL_FAILED'; END IF;
  PERFORM public.ac_bd_visual_publish_r1('BD_VISUAL_SCHEMA_TEST',p||jsonb_build_object('schedule','range','start_date','1900-01-01','end_date','1900-01-02'));
  IF EXISTS(SELECT 1 FROM public.ac_bd_visual_public_r1) THEN RAISE EXCEPTION 'BD_VISUAL_EXPIRED_PROJECTION_FAILED'; END IF;
  RAISE EXCEPTION USING ERRCODE='PBD01',MESSAGE='BD_VISUAL_ROLLBACK_TEST';
 EXCEPTION WHEN SQLSTATE 'PBD01' THEN NULL;
 END;
 SELECT revision INTO actual_revision FROM public.ac_bd_revision_r1 WHERE singleton;
 IF actual_revision IS DISTINCT FROM before_revision THEN RAISE EXCEPTION 'BD_VISUAL_ROLLBACK_FAILED'; END IF;
 RAISE NOTICE 'BD_VISUAL_ATOMIC_PUBLISH_AND_SCHEDULE=PASS';
 RAISE NOTICE 'ANGELCARE_BD_NETWORK_VISUAL_R1_SCHEMA_PASS';
END $verify$;
NOTIFY pgrst,'reload schema';
COMMIT;
SELECT 'ANGELCARE_BD_NETWORK_VISUAL_R1_DATABASE_COMMITTED_PASS' AS result;
