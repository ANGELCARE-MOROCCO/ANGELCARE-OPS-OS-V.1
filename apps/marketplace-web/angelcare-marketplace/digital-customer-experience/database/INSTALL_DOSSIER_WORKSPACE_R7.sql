-- Content 360 dossier workspace: additive, coordinated edition operations.
-- Apply to the existing Marketplace database. No data rewrite or policy change.
begin;
do $$ begin
 if to_regprocedure('public.ac_dce_r5_edition(text,text,text,uuid,text,uuid,integer,text,text,jsonb,text,jsonb,jsonb,timestamp with time zone,uuid)') is null then
   raise exception 'DCE_R5_REQUIRED';
 end if;
 if exists(select 1 from pg_proc where pronamespace='public'::regnamespace
   and proname in('ac_dce_dossier_editions','ac_dce_dossier_workspace_status')
   and obj_description(oid,'pg_proc') is distinct from 'KIDFLIX_DOSSIER_WORKSPACE_R7') then
   raise exception 'UNRELATED_FUNCTION';
 end if;
end $$;
create or replace function public.ac_dce_dossier_editions(
 p_actor text,p_tenant text,p_territory text,p_request uuid,p_hash text,
 p_id uuid,p_revision int,p_action text,p_items jsonb,p_schedule timestamptz default null
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare r ac_dce_records;c ac_dce_commands;item jsonb;child jsonb;results jsonb:='[]';reply jsonb;guard_hash text;child_hash text;child_request uuid;
begin
 if nullif(p_actor,'') is null or p_request is null or p_id is null or p_revision is null or p_revision<1
   or p_action is null or p_action not in('review','approve','release','schedule','direct_publish')
   or jsonb_typeof(p_items) is distinct from 'array' then raise exception 'INVALID_DOSSIER_EDITION_BATCH';end if;
 if jsonb_array_length(p_items) not between 1 and 3
   or exists(select 1 from jsonb_array_elements(p_items) i where i->>'locale' is null or i->>'locale' not in('fr','en','ar'))
   or (select count(distinct i->>'locale') from jsonb_array_elements(p_items) i)<>jsonb_array_length(p_items) then
   raise exception 'SELECT_DISTINCT_EDITION_LANGUAGES';end if;
 guard_hash:=encode(sha256(convert_to(jsonb_build_array('KIDFLIX_DOSSIER_WORKSPACE_R7',p_actor,p_tenant,p_territory,p_hash,p_id,p_revision,p_action,(select jsonb_agg(i->>'locale' order by i->>'locale') from jsonb_array_elements(p_items) i),p_schedule)::text,'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended(p_actor||p_request::text,0));
 select * into c from ac_dce_commands where actor_id=p_actor and request_id=p_request;
 if found then
   if c.input_hash is distinct from guard_hash then raise exception 'IDEMPOTENCY_CONFLICT';end if;
   return c.response;
 end if;
 select * into r from ac_dce_records where id=p_id and tenant_id is not distinct from p_tenant and territory_id is not distinct from p_territory for update;
 if not found or r.kind not in('experience','content','template','bundle') then raise exception 'NOT_FOUND';end if;
 if r.revision<>p_revision then raise exception 'REVISION_CONFLICT';end if;
 if r.lifecycle='archived' then raise exception 'RESTORE_DOSSIER_BEFORE_PUBLICATION';end if;
 -- One transaction. Existing native functions retain their approval, policy, task,
 -- scope, manifest, schedule and immutable release checks. Never catch child errors.
 for item in select value from jsonb_array_elements(p_items) order by value->>'locale' loop
   if coalesce((item->'validation'->>'valid')::boolean,false) is not true
     or item->>'definitionHash' is null or item->>'definitionHash' !~ '^[a-f0-9]{64}$'
     or item->'manifest'->>'editionLocale' is distinct from item->>'locale'
     or item->'manifest'->>'editionHash' is distinct from item->>'definitionHash' then
     raise exception 'EDITION_READINESS_REQUIRED';end if;
   child_request:=md5(p_request::text||':'||guard_hash||':'||(item->>'locale'))::uuid;
   child_hash:=encode(sha256(convert_to(guard_hash||':'||(item->>'locale'),'UTF8')),'hex');
   if p_action='direct_publish' then
     child:=public.ac_dce_creation_publish(p_actor,p_tenant,p_territory,child_request,child_hash,p_id,p_revision,item->>'locale',p_action,item->'definition',item->>'definitionHash',item->'manifest',item->'validation',null,null);
   else
     child:=public.ac_dce_r5_edition(p_actor,p_tenant,p_territory,child_request,child_hash,p_id,p_revision,item->>'locale',p_action,item->'definition',item->>'definitionHash',item->'manifest',item->'validation',p_schedule,null);
   end if;
   results:=results||jsonb_build_array(jsonb_build_object('locale',item->>'locale','result',child));
 end loop;
 reply:=jsonb_build_object('contract','KIDFLIX_DOSSIER_WORKSPACE_R7','atomic',true,'operation',p_action,'results',results,'receipt',p_request,'revision',p_revision,'commandHash',p_hash,'recordId',p_id,'tenantId',p_tenant,'territoryId',p_territory);
 insert into ac_dce_commands values(p_request,p_actor,guard_hash,reply,now());
 return reply;
end $$;
comment on function public.ac_dce_dossier_editions(text,text,text,uuid,text,uuid,int,text,jsonb,timestamptz) is 'KIDFLIX_DOSSIER_WORKSPACE_R7';
revoke all on function public.ac_dce_dossier_editions(text,text,text,uuid,text,uuid,int,text,jsonb,timestamptz) from public,anon,authenticated;
grant execute on function public.ac_dce_dossier_editions(text,text,text,uuid,text,uuid,int,text,jsonb,timestamptz) to service_role;
create or replace function public.ac_dce_dossier_workspace_status() returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
 select jsonb_build_object('contract','KIDFLIX_DOSSIER_WORKSPACE_R7','groupedEditions',true);
$$;
comment on function public.ac_dce_dossier_workspace_status() is 'KIDFLIX_DOSSIER_WORKSPACE_R7';
revoke all on function public.ac_dce_dossier_workspace_status() from public,anon,authenticated;
grant execute on function public.ac_dce_dossier_workspace_status() to service_role;
notify pgrst,'reload schema';
commit;
