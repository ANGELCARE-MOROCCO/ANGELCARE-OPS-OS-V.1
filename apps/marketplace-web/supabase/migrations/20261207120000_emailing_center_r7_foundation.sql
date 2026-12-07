BEGIN;
-- R7 foundation only. No mail is sent, no existing Auth or OPS tables are changed.
CREATE TABLE IF NOT EXISTS public.ac_ec_r7_worlds (
 id text PRIMARY KEY CHECK(id IN ('angelcare','kidflix','sanila','jobkix')),
 label text NOT NULL, default_locale text NOT NULL CHECK(default_locale IN ('fr','en','ar'))
);
INSERT INTO public.ac_ec_r7_worlds VALUES
 ('angelcare','AngelCare Marketplace','fr'),('kidflix','KidFlix','fr'),('sanila','SANILA','fr'),('jobkix','JobKix Operations','en')
ON CONFLICT(id) DO NOTHING;
CREATE TABLE IF NOT EXISTS public.ac_ec_r7_contacts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 email text NOT NULL UNIQUE CHECK(email=lower(trim(email)) AND length(email)<=254 AND email ~ '^[a-z0-9._+%-]+@[a-z0-9-]+([.][a-z0-9-]+)+$'),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.ac_ec_r7_memberships (
 world_id text NOT NULL REFERENCES public.ac_ec_r7_worlds(id),
 contact_id uuid NOT NULL REFERENCES public.ac_ec_r7_contacts(id),
 locale text CHECK(locale IN ('fr','en','ar')),
 country text CHECK(country IS NULL OR country ~ '^[A-Z]{2}$'),
 region text CHECK(length(region)<=120),
 marketing_state text NOT NULL DEFAULT 'unknown' CHECK(marketing_state IN ('unknown','opt_in','opt_out')),
 consent_reference text,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(world_id,contact_id),
 CHECK(world_id<>'jobkix' OR locale IS NOT DISTINCT FROM 'en'),
 CHECK(marketing_state<>'opt_in' OR coalesce(length(trim(consent_reference)),0)>0)
);
CREATE TABLE IF NOT EXISTS public.ac_ec_r7_resources (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 world_id text NOT NULL REFERENCES public.ac_ec_r7_worlds(id),
 parent_id uuid, kind text NOT NULL CHECK(kind IN ('folder','csv')),
 name text NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 200),
 locale text CHECK(locale IN ('fr','en','ar')),
 country text CHECK(country IS NULL OR country ~ '^[A-Z]{2}$'),
 region text CHECK(length(region)<=120),
 archived_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(), actor text NOT NULL,
 UNIQUE(world_id,id),
 FOREIGN KEY(world_id,parent_id) REFERENCES public.ac_ec_r7_resources(world_id,id),
 CHECK(parent_id IS DISTINCT FROM id), CHECK(world_id<>'jobkix' OR locale IS NULL OR locale='en')
);
CREATE INDEX IF NOT EXISTS ac_ec_r7_resources_parent ON public.ac_ec_r7_resources(world_id,parent_id,archived_at);
CREATE TABLE IF NOT EXISTS public.ac_ec_r7_file_memberships (
 world_id text NOT NULL, resource_id uuid NOT NULL, contact_id uuid NOT NULL,
 PRIMARY KEY(world_id,resource_id,contact_id),
 FOREIGN KEY(world_id,resource_id) REFERENCES public.ac_ec_r7_resources(world_id,id) ON DELETE CASCADE,
 FOREIGN KEY(world_id,contact_id) REFERENCES public.ac_ec_r7_memberships(world_id,contact_id)
);
CREATE TABLE IF NOT EXISTS public.ac_ec_r7_imports (
 world_id text NOT NULL REFERENCES public.ac_ec_r7_worlds(id), request_id uuid NOT NULL,
 resource_id uuid, actor text NOT NULL, fingerprint text NOT NULL,
 result jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(world_id,request_id),
 FOREIGN KEY(world_id,resource_id) REFERENCES public.ac_ec_r7_resources(world_id,id)
);
CREATE TABLE IF NOT EXISTS public.ac_ec_r7_audit (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, world_id text NOT NULL REFERENCES public.ac_ec_r7_worlds(id),
 actor text NOT NULL, operation text NOT NULL, resource_id uuid, created_at timestamptz NOT NULL DEFAULT now()
);
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['worlds','contacts','memberships','resources','file_memberships','imports','audit'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY','ac_ec_r7_'||t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated','ac_ec_r7_'||t);
  EXECUTE format('GRANT SELECT ON public.%I TO service_role','ac_ec_r7_'||t);
 END LOOP;
END $$;
-- All directory mutations serialize within one world, including imports.
CREATE OR REPLACE FUNCTION public.ac_ec_r7_directory(p_world text,p_actor text,p_op text,p_id uuid,p_parent uuid,p_name text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE r public.ac_ec_r7_resources%ROWTYPE; v_id uuid;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_worlds WHERE id=p_world) OR nullif(trim(p_actor),'') IS NULL THEN RAISE EXCEPTION 'INVALID_SCOPE'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ac_ec_r7'),hashtext(p_world));
 IF p_op IN ('create','move') AND p_parent IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_resources WHERE world_id=p_world AND id=p_parent AND kind='folder' AND archived_at IS NULL) THEN RAISE EXCEPTION 'INVALID_PARENT'; END IF;
 IF p_op='create' THEN
  INSERT INTO public.ac_ec_r7_resources(world_id,parent_id,kind,name,actor) VALUES(p_world,p_parent,'folder',trim(p_name),p_actor) RETURNING id INTO v_id;
 ELSE
  SELECT * INTO r FROM public.ac_ec_r7_resources WHERE world_id=p_world AND id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'RESOURCE_NOT_FOUND'; END IF;
  v_id:=r.id;
  IF p_op='rename' AND r.archived_at IS NULL THEN
   UPDATE public.ac_ec_r7_resources SET name=trim(p_name),updated_at=now() WHERE id=v_id AND world_id=p_world;
  ELSIF p_op='move' AND r.archived_at IS NULL THEN
   IF EXISTS(WITH RECURSIVE ancestors AS (
    SELECT id,parent_id FROM public.ac_ec_r7_resources WHERE world_id=p_world AND id=p_parent
    UNION SELECT x.id,x.parent_id FROM public.ac_ec_r7_resources x JOIN ancestors a ON x.id=a.parent_id WHERE x.world_id=p_world
   ) SELECT 1 FROM ancestors WHERE id=v_id) THEN RAISE EXCEPTION 'DIRECTORY_CYCLE'; END IF;
   UPDATE public.ac_ec_r7_resources SET parent_id=p_parent,updated_at=now() WHERE world_id=p_world AND id=v_id;
  ELSIF p_op='archive' AND r.archived_at IS NULL THEN
   IF EXISTS(SELECT 1 FROM public.ac_ec_r7_resources WHERE world_id=p_world AND parent_id=v_id AND archived_at IS NULL) THEN RAISE EXCEPTION 'FOLDER_NOT_EMPTY'; END IF;
   UPDATE public.ac_ec_r7_resources SET archived_at=now(),updated_at=now() WHERE world_id=p_world AND id=v_id;
  ELSIF p_op='restore' AND r.archived_at IS NOT NULL THEN
   IF r.parent_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_resources WHERE world_id=p_world AND id=r.parent_id AND archived_at IS NULL) THEN RAISE EXCEPTION 'RESTORE_PARENT_FIRST'; END IF;
   UPDATE public.ac_ec_r7_resources SET archived_at=NULL,updated_at=now() WHERE world_id=p_world AND id=v_id;
  ELSE RAISE EXCEPTION 'INVALID_OPERATION';
  END IF;
 END IF;
 INSERT INTO public.ac_ec_r7_audit(world_id,actor,operation,resource_id) VALUES(p_world,p_actor,p_op,v_id);
 RETURN v_id;
END $$;
CREATE OR REPLACE FUNCTION public.ac_ec_r7_import(p_world text,p_actor text,p_request uuid,p_parent uuid,p_name text,p_locale text,p_country text,p_region text,p_emails jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE v_id uuid; v_contact uuid; v_email text; v_raw text; v_valid integer:=0; v_duplicates integer:=0; v_invalid integer:=0; v_result jsonb; v_hash text; v_prior text;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_worlds WHERE id=p_world) OR nullif(trim(p_actor),'') IS NULL OR p_request IS NULL THEN RAISE EXCEPTION 'INVALID_SCOPE'; END IF;
 IF jsonb_typeof(p_emails) IS DISTINCT FROM 'array' OR jsonb_array_length(p_emails) NOT BETWEEN 1 AND 10000 THEN RAISE EXCEPTION 'INVALID_BATCH'; END IF;
 IF p_locale IS NOT NULL AND p_locale NOT IN ('fr','en','ar') THEN RAISE EXCEPTION 'INVALID_LOCALE'; END IF;
 IF p_world='jobkix' THEN p_locale:='en'; END IF;
 v_hash:=encode(sha256(convert_to(jsonb_build_array(p_parent,p_name,p_locale,p_country,p_region,p_emails)::text,'UTF8')),'hex');
 PERFORM pg_advisory_xact_lock(hashtext('ac_ec_r7'),hashtext(p_world));
 SELECT result,fingerprint INTO v_result,v_prior FROM public.ac_ec_r7_imports WHERE world_id=p_world AND request_id=p_request;
 IF FOUND THEN
  IF v_prior<>v_hash THEN RAISE EXCEPTION 'REQUEST_ID_REUSED'; END IF;
  RETURN v_result;
 END IF;
 IF p_parent IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_resources WHERE world_id=p_world AND id=p_parent AND kind='folder' AND archived_at IS NULL) THEN RAISE EXCEPTION 'INVALID_PARENT'; END IF;
 INSERT INTO public.ac_ec_r7_resources(world_id,parent_id,kind,name,locale,country,region,actor)
 VALUES(p_world,p_parent,'csv',trim(p_name),p_locale,p_country,p_region,p_actor) RETURNING id INTO v_id;
 FOR v_raw IN SELECT value FROM jsonb_array_elements_text(p_emails) ORDER BY lower(trim(value)) LOOP
  v_email:=lower(trim(v_raw));
  IF v_email IS NULL OR length(v_email)>254 OR v_email !~ '^[a-z0-9._+%-]+@[a-z0-9-]+([.][a-z0-9-]+)+$' THEN v_invalid:=v_invalid+1; CONTINUE; END IF;
  INSERT INTO public.ac_ec_r7_contacts(email) VALUES(v_email) ON CONFLICT(email) DO NOTHING;
  SELECT id INTO v_contact FROM public.ac_ec_r7_contacts WHERE email=v_email;
  INSERT INTO public.ac_ec_r7_memberships(world_id,contact_id,locale,country,region)
  VALUES(p_world,v_contact,p_locale,p_country,p_region) ON CONFLICT(world_id,contact_id) DO NOTHING;
  INSERT INTO public.ac_ec_r7_file_memberships(world_id,resource_id,contact_id) VALUES(p_world,v_id,v_contact) ON CONFLICT DO NOTHING;
  IF FOUND THEN v_valid:=v_valid+1; ELSE v_duplicates:=v_duplicates+1; END IF;
 END LOOP;
 v_result:=jsonb_build_object('resourceId',v_id,'valid',v_valid,'duplicates',v_duplicates,'invalid',v_invalid,'marketingPermissionGranted',false);
 INSERT INTO public.ac_ec_r7_imports(world_id,request_id,resource_id,actor,fingerprint,result) VALUES(p_world,p_request,v_id,p_actor,v_hash,v_result);
 INSERT INTO public.ac_ec_r7_audit(world_id,actor,operation,resource_id) VALUES(p_world,p_actor,'import',v_id);
 RETURN v_result;
END $$;
REVOKE ALL ON FUNCTION public.ac_ec_r7_directory(text,text,text,uuid,uuid,text),public.ac_ec_r7_import(text,text,uuid,uuid,text,text,text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_ec_r7_directory(text,text,text,uuid,uuid,text),public.ac_ec_r7_import(text,text,uuid,uuid,text,text,text,text,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
