BEGIN;
CREATE TABLE IF NOT EXISTS public.ac_owc_fx_daily_r5 (
 day date PRIMARY KEY, token uuid NOT NULL, state text NOT NULL CHECK(state IN ('running','success','failed')),
 attempts integer NOT NULL DEFAULT 1, updated_at timestamptz NOT NULL DEFAULT now(), error text
);
ALTER TABLE public.ac_owc_fx_daily_r5 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ac_owc_fx_daily_r5 FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.ac_owc_fx_daily_r5 TO service_role;
CREATE OR REPLACE FUNCTION public.ac_owc_claim_fx_r5(p_token uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE n integer;
BEGIN
 INSERT INTO public.ac_owc_fx_daily_r5(day,token,state) VALUES((now() AT TIME ZONE 'UTC')::date,p_token,'running')
 ON CONFLICT(day) DO UPDATE SET token=excluded.token,state='running',attempts=ac_owc_fx_daily_r5.attempts+1,updated_at=now(),error=NULL
 WHERE ac_owc_fx_daily_r5.state<>'success' AND ac_owc_fx_daily_r5.updated_at < now()-interval '5 minutes';
 GET DIAGNOSTICS n=ROW_COUNT;
 RETURN n=1;
END;$$;
REVOKE ALL ON FUNCTION public.ac_owc_claim_fx_r5(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ac_owc_claim_fx_r5(uuid) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
