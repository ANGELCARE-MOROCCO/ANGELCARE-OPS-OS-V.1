-- Canonical, acquisition-channel-independent missing-field reconciliation.
begin;
create or replace function public.jobkix_commercial_reconcile_r24(
 p_id uuid,p_version integer,p_actor uuid,p_patch jsonb,p_country text default null
) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
declare v public.jobkix_supply_vacancies; n jsonb; item record; new_country text; new_score integer; assessment jsonb;
begin
 if p_actor is null or jsonb_typeof(p_patch) is distinct from 'object' then raise exception 'INVALID_INPUT'; end if;
 select * into strict v from public.jobkix_supply_vacancies where id=p_id for update;
 if v.version<>p_version then raise exception 'VERSION_CONFLICT'; end if;
 if v.state not in ('new','ready','needs_review','approved') then raise exception 'INVALID_TRANSITION'; end if;
 n:=coalesce(v.normalized,'{}'::jsonb);
 for item in select key,value from jsonb_each(p_patch) loop
  if item.key not in ('settingId','occupationId','workSchedule','contractType','duties','requirements','benefits','region','workLocation','originalLocale','languages','ageCohorts') then
   raise exception 'FIELD_NOT_RECONCILABLE';
  end if;
  if item.value in ('null'::jsonb,'""'::jsonb,'[]'::jsonb,'"unknown"'::jsonb) then continue; end if;
  if n ? item.key and n->item.key not in ('null'::jsonb,'""'::jsonb,'[]'::jsonb,'"unknown"'::jsonb) then continue; end if;
  if coalesce(n->'manualOverrides','{}'::jsonb) ? item.key then continue; end if;
  if item.key in ('settingId','occupationId') and not exists(
   select 1 from public.jobkix_taxonomy t where t.key=item.value#>>'{}'
   and t.kind=case when item.key='settingId' then 'setting' else 'occupation' end and t.status='published'
  ) then raise exception 'TAXONOMY_UNKNOWN'; end if;
  n:=n||jsonb_build_object(item.key,item.value);
 end loop;
 new_country:=v.country::text;
 if p_country~'^[A-Z]{2}$' and (new_country is null or new_country='' or new_country=p_country)
 and v.raw->'_provenance'->'country'->>'observed'='true'
 and v.raw->'_provenance'->'country'->>'url'=v.canonical_url then
  new_country:=p_country; n:=n||'{"countryEvidence":"source"}'::jsonb;
 end if;
 if n is not distinct from v.normalized and new_country is not distinct from v.country::text then
  return jsonb_build_object('ok',true,'id',p_id,'version',v.version,'unchanged',true,'assessment',public.jobkix_supply_r4_assess(p_id));
 end if;
 new_score:=least(100,
 (case when length(coalesce(v.title,''))>0 then 25 else 0 end)+
 (case when length(coalesce(v.company,''))>0 then 20 else 0 end)+
 (case when length(coalesce(v.city,''))>0 then 10 else 0 end)+
 (case when length(coalesce(v.description,''))>=120 then 20 else 0 end)+
 (case when (case when jsonb_typeof(n->'duties')='array' then jsonb_array_length(n->'duties') else 0 end)>0
 or (case when jsonb_typeof(n->'requirements')='array' then jsonb_array_length(n->'requirements') else 0 end)>0 then 10 else 0 end)+
 (case when coalesce(v.canonical_url,'')<>'' then 10 else 0 end)+
 (case when n->>'countryEvidence'='source' then 5 else 0 end));
 update public.jobkix_supply_vacancies set normalized=n,country=nullif(new_country,''),quality_score=new_score,version=version+1,updated_at=now()
 where id=p_id;
 assessment:=public.jobkix_supply_r4_assess(p_id);
 insert into public.jobkix_supply_events(actor,action,source_id,mission_id,vacancy_id,data)
 values(p_actor::text,'commercial.reconcile.r24',v.source_id,v.mission_id,v.id,
 jsonb_build_object('before',jsonb_build_object('normalized',v.normalized,'country',v.country,'quality_score',v.quality_score),'fromVersion',v.version,'toVersion',v.version+1,'patch',p_patch,'assessment',assessment));
 return jsonb_build_object('ok',true,'id',p_id,'version',v.version+1,'assessment',assessment);
end $$;
revoke all on function public.jobkix_commercial_reconcile_r24(uuid,integer,uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.jobkix_commercial_reconcile_r24(uuid,integer,uuid,jsonb,text) to service_role;
notify pgrst,'reload schema';
commit;
