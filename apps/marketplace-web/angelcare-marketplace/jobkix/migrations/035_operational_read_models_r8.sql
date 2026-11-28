-- Additive JOBKIX R8 aggregate read models. No private record projection or new command authority.
begin;
do $$ begin if not exists(select 1 from public.jobkix_schema_versions where version=34) then raise exception 'JOBKIX_MIGRATION_ORDER';end if;end $$;

-- Preserve deployed pathway values. Existing unknown accounts stay unknown and require review.
alter table public.jobkix_accounts add column if not exists account_pathway text;
do $$ begin
 if not exists(select 1 from pg_constraint where conrelid='public.jobkix_accounts'::regclass and conname='jobkix_r8_pathway_values') then
  alter table public.jobkix_accounts add constraint jobkix_r8_pathway_values check(account_pathway is null or account_pathway in ('candidate','hirer')) not valid;
 end if;
end $$;

create or replace function public.jobkix_r8_candidate_summary() returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public as $$
declare actor uuid:=public.jobkix_actor(); states jsonb;
begin
 if not exists(select 1 from public.jobkix_accounts where user_id=actor and account_pathway='candidate') then raise exception 'FORBIDDEN';end if;
 select coalesce(jsonb_object_agg(state,n),'{}'::jsonb) into states from
  (select state,count(*) n from public.jobkix_applications where candidate_user_id=actor group by state) grouped;
 return jsonb_build_object('scope','all_candidate_applications','applicationStates',states,
  'total',(select count(*) from public.jobkix_applications where candidate_user_id=actor),'asOf',now());
end $$;
revoke all on function public.jobkix_r8_candidate_summary() from public,anon,authenticated;
grant execute on function public.jobkix_r8_candidate_summary() to authenticated;

create or replace function public.jobkix_r8_operator_metrics(p_actor uuid,p_domain text,p_purpose text)
returns jsonb language plpgsql volatile security definer set search_path=pg_catalog,public as $$
declare source_table text; condition text:='true'; state_expression text; date_field text:='created_at';
 total bigint; states jsonb; history jsonb;
begin
 if p_actor is null or p_domain is null or p_purpose is null or length(btrim(p_purpose)) not between 20 and 1000 then raise exception 'INVALID_INPUT';end if;
 source_table:=case p_domain when 'applications' then 'jobkix_applications' when 'interviews' then 'jobkix_interviews'
  when 'offers' then 'jobkix_offers' when 'accounts' then 'jobkix_accounts' when 'teams' then 'jobkix_memberships'
  when 'talent' then 'jobkix_candidates' when 'files' then 'jobkix_files' when 'privacy' then 'jobkix_cases'
  when 'searches' then 'jobkix_saved_searches' when 'vacancies' then 'jobkix_vacancies' when 'schema' then 'jobkix_schema_versions'
  when 'notifications' then 'jobkix_outbox' when 'consents' then 'jobkix_account_consents' when 'taxonomy' then 'jobkix_taxonomy' end;
 if source_table is null then raise exception 'INVALID_INPUT';end if;
 if p_domain='privacy' then condition:='t.kind in (''privacy_export'',''privacy_deletion'')';end if;
 state_expression:=case p_domain
  when 'teams' then 'case when (to_jsonb(t)->>''active'')::boolean then ''active'' else ''inactive'' end'
  when 'talent' then 'case when (to_jsonb(t)->>''discoverable'')::boolean then ''discoverable'' else ''private'' end'
  when 'searches' then 'coalesce(to_jsonb(t)->>''frequency'',''off'')'
  when 'schema' then '''v'' || (to_jsonb(t)->>''version'')'
  when 'consents' then '''recorded'''
  else 'coalesce(to_jsonb(t)->>''state'',to_jsonb(t)->>''status'',''unknown'')' end;
 if p_domain='applications' then date_field:='submitted_at';end if;
 if p_domain='schema' then date_field:='installed_at';end if;
 if p_domain='consents' then date_field:='accepted_at';end if;
 -- Table names, expressions and conditions are closed server literals, never SQL from the caller.
 execute format('select count(*) from public.%I t where %s',source_table,condition) into total;
 execute format('select coalesce(jsonb_object_agg(state,n),''{}''::jsonb) from (select %s state,count(*) n from public.%I t where %s group by 1) grouped',state_expression,source_table,condition) into states;
 execute format('select coalesce(jsonb_agg(jsonb_build_object(''week'',w,''count'',n) order by w),''[]''::jsonb) from (select to_char(date_trunc(''week'',(to_jsonb(t)->>%L)::timestamptz at time zone ''UTC''),''YYYY-MM-DD'') w,count(*) n from public.%I t where %s and (to_jsonb(t)->>%L)::timestamptz>=date_trunc(''week'',now() at time zone ''UTC'')-interval ''7 weeks'' group by 1) grouped',date_field,source_table,condition,date_field) into history;
 insert into public.jobkix_events(type,object_id,admin_actor_id,detail)
 values('admin.metrics_read',gen_random_uuid(),p_actor,jsonb_build_object('domain',p_domain,'purpose',p_purpose));
 return jsonb_build_object('domain',p_domain,'total',total,'states',states,'createdByWeek',history,
  'scope','all_records_current_state','historyScope','created_last_8_calendar_weeks_UTC','asOf',now());
end $$;
revoke all on function public.jobkix_r8_operator_metrics(uuid,text,text) from public,anon,authenticated;
grant execute on function public.jobkix_r8_operator_metrics(uuid,text,text) to service_role;
-- Private saved cards may show only the current actor’s actual native application.
create or replace function public.jobkix_saved_collection(p_locale text,p_kind text default 'all',p_collection text default '',p_query text default '',p_page integer default 1) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public as $$
declare actor uuid:=public.jobkix_actor();result jsonb;begin
 if p_locale is null or p_locale not in ('en','fr','es','hi','tl','id','ar') or p_kind is null or p_kind not in ('all','job','resource') or p_collection is null or length(p_collection)>180 or p_query is null or length(p_query)>240 or p_page is null or p_page not between 1 and 10000 then raise exception 'INVALID_INPUT';end if;
 with bookmarks as (
  select s.vacancy_id id,'job' kind,s.collection,s.saved_at,s.version,'native'::text origin,
   public.jobkix_public_vacancy(s.vacancy_id,true) target,null::text slug,''::text saved_title
   from public.jobkix_saved_jobs s where s.user_id=actor and s.saved
  union all
  select s.document_id,'resource',s.collection,s.updated_at,s.version,'native'::text origin,
   public.jobkix_public_editorial(d.slug,p_locale),d.slug,s.title_snapshot
   from public.jobkix_saved_resources s join public.jobkix_editorial_documents d on d.id=s.document_id
   where s.user_id=actor and s.saved
  union all
  select s.vacancy_id,'job',s.collection,s.saved_at,s.version,'external'::text origin,
   public.jobkix_r3_external_public_vacancy(s.vacancy_id),null::text,s.title_snapshot
   from public.jobkix_r3_external_saved s where s.user_id=actor and s.saved
 ),matches as (select * from bookmarks where (p_kind='all' or kind=p_kind)
  and (p_collection='' or collection=p_collection)
  and (p_query='' or position(lower(p_query) in lower(coalesce(target->>'title',saved_title)))>0)),
 paged as (select * from matches order by saved_at desc,id offset (p_page-1)*24 limit 24)
 select jsonb_build_object('items',coalesce((select jsonb_agg(jsonb_build_object(
  'id',id,'kind',kind,'collection',collection,'savedAt',saved_at,'version',version,
  'target',target,'slug',slug,'title',coalesce(target->>'title',saved_title),
  'sourceOrigin',origin,
  'application',case when kind='job' and origin='native' then (select jsonb_build_object('id',a.id,'state',a.state) from public.jobkix_applications a where a.candidate_user_id=actor and a.vacancy_id=paged.id limit 1) else null end
 ) order by saved_at desc,id) from paged),'[]'::jsonb),
 'total',(select count(*) from matches),'page',p_page,'pageSize',24,
 'collections',(select coalesce(jsonb_agg(collection order by collection),'[]'::jsonb)
   from (select distinct collection from bookmarks) names)) into result;
 return result;
end $$;
revoke all on function public.jobkix_saved_collection(text,text,text,text,integer) from public,anon,authenticated;
grant execute on function public.jobkix_saved_collection(text,text,text,text,integer) to authenticated;


insert into public.jobkix_schema_versions(version) values(35) on conflict do nothing;
notify pgrst,'reload schema';
commit;
