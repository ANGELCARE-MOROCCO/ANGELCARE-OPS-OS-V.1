\set ON_ERROR_STOP on
-- Disposable PostgreSQL only.
\i scripts/verify-store-xray-r6-postgres.sql
alter table public.angelcare_marketplace_live_experience_interactions add column ip_hash text, add column user_agent text;
insert into public.angelcare_marketplace_live_experience_interactions(id,created_at,event_type,session_key,pathname,locale,device_class,metadata)
values(gen_random_uuid(),now()-interval '1 minute','xray_page_view','legacy-fr','/angelcare-marketplace/fr/products','fr','mobile','{"network":{"countryCode":"FR"},"visitorKey":"legacy-visitor"}');
\i supabase/migrations/20261205030300_angelcare_xray_r14.sql
\i supabase/migrations/20261206035100_angelcare_xray_r16_ingestion.sql
\i supabase/migrations/20261206042000_angelcare_xray_r17_authority.sql
\i scripts/verify-xray-r16-ingestion.sql
begin;
insert into public.angelcare_marketplace_live_experience_interactions(id,created_at,event_type,session_key,pathname,locale,device_class,metadata)
select gen_random_uuid(),now()-g*interval '0.01 seconds','xray_heartbeat','busy-ma','/angelcare-marketplace/fr/products','fr','desktop','{"network":{"countryCode":"MA"},"visitorKey":"busy"}' from generate_series(1,1400) g;
select public.angelcare_xray_origin_signal_r14('US');
select public.angelcare_xray_page_receipt_r16('88888888-8888-4888-8888-888888888888','NL');
do $$
declare j jsonb; k jsonb; cursor_at timestamptz; cursor_id text;
begin
 j:=public.angelcare_xray_snapshot_fair_r17(now()-interval '30 minutes',now(),'FR');
 if not exists(select 1 from jsonb_array_elements(j) x where x->>'session_key'='legacy-fr') then raise exception 'historical French session hidden';end if;
 j:=public.angelcare_xray_snapshot_fair_r17(now()-interval '30 minutes',now(),'');
 if not exists(select 1 from jsonb_array_elements(j) x where x->>'session_key'='legacy-fr') then raise exception 'busy MA hides FR';end if;
 if jsonb_array_length(public.angelcare_xray_session_detail_r17('busy-ma',30))<>1400 then raise exception 'detail truncated';end if;
 j:=public.angelcare_xray_ledger_r17(30,'events',null,null,'US','','origin_document');
 if jsonb_array_length(j->'rows')<>1 or j->'rows'->0->>'session_key' is not null then raise exception 'invalid aggregate';end if;
 j:=public.angelcare_xray_ledger_r17(30,'events',null,null,'NL','','aggregate_page');
 if jsonb_array_length(j->'rows')<>1 then raise exception 'missing aggregate page';end if;
 j:=public.angelcare_xray_ledger_r17(30,'sessions',null,null,'FR','','');
 if not exists(select 1 from jsonb_array_elements(j->'rows') x where x->>'session_key'='legacy-fr') then raise exception 'legacy session ledger';end if;
 j:=public.angelcare_xray_ledger_r17(30,'events',null,null,'MA','busy-ma','');
 cursor_at:=(j->'rows'->99->>'at')::timestamptz; cursor_id:=j->'rows'->99->>'id';
 k:=public.angelcare_xray_ledger_r17(30,'events',cursor_at,cursor_id,'MA','busy-ma','');
 if jsonb_array_length(k->'rows')=0 or exists(select 1 from jsonb_array_elements((j->'rows')-100) x join jsonb_array_elements(k->'rows') y on x->>'id'=y->>'id') then raise exception 'invalid cursor';end if;
 if has_function_privilege('anon','public.angelcare_xray_ledger_r17(integer,text,timestamptz,text,text,text,text)','EXECUTE') or has_function_privilege('authenticated','public.angelcare_xray_session_detail_r17(text,integer)','EXECUTE') then raise exception 'permission leak';end if;
end $$;
rollback;
