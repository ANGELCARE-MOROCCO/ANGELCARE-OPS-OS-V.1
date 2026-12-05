-- R28: recover missing information using the existing source, recipe, mission and worker.
-- Installs no new inventory or approval authority. No mission is created by this migration.
begin;
create or replace function public.jobkix_robot_recovery_launch_r28(p_actor uuid,p_key uuid,p_filter jsonb,p_items jsonb)
returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare g record; result jsonb; mission_ids jsonb:='[]'; failures jsonb:='[]'; selected integer:=0; queued integer:=0; n integer; k uuid;
begin
 if p_actor is null or p_key is null or jsonb_typeof(p_filter) is distinct from 'object' then raise exception 'INVALID_INPUT';end if;
 if p_items is null and p_filter->>'allMatching' is distinct from 'true' then raise exception 'SELECTION_REQUIRED';end if;
 if p_items is not null and (jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items)>10000) then raise exception 'INVALID_SELECTION';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobkix-r28-recovery:'||p_actor::text||':'||p_key::text,0));
 for g in
  with chosen as (
   select v.id,v.version,v.source_id,v.canonical_url,v.title,
    (p_items is null or exists(select 1 from jsonb_array_elements(p_items) e where e->>'id'=v.id::text and (e->>'version')::integer=v.version)) version_ok,
    s.approved and s.enabled and s.archived_at is null and s.kind='browser' source_ok,
    m.id prior_id,m.robot_recipe_id,m.robot_recipe_version,m.robot_variables,m.robot_profile_id,
    (select settings from public.jobkix_robot_control where id=1) controls
   from public.jobkix_supply_vacancies v
   join public.jobkix_supply_sources s on s.id=v.source_id
   left join lateral (
    select mm.* from public.jobkix_supply_missions mm
    join public.jobkix_robot_recipes r on r.id=mm.robot_recipe_id and not r.archived
    join public.jobkix_robot_recipe_versions rv on rv.recipe_id=r.id and rv.revision=mm.robot_recipe_version
    where mm.source_id=v.source_id and not (mm.config_snapshot?'r28_recovery')
     and not exists(select 1 from jsonb_array_elements(rv.definition->'rows') x where x->>'type'='recipe' and x->'data'->>'exampleOnly'='true')
    order by (mm.id=v.mission_id) desc,mm.created_at desc limit 1
   ) m on true
   where v.state in ('new','ready','needs_review','approved')
   and (
     p_items is not null and exists(select 1 from jsonb_array_elements(p_items) e where e->>'id'=v.id::text)
     or p_items is null and
      (coalesce(p_filter->>'q','')='' or position(lower(p_filter->>'q') in lower(v.title))>0) and
      (coalesce(p_filter->>'country','')='' or v.country::text=p_filter->>'country') and
      (coalesce(p_filter->>'sourceId','')='' or v.source_id::text=p_filter->>'sourceId')
   )
  ), numbered as (
    select c.*,((row_number() over(partition by c.source_id,c.prior_id,c.source_ok,c.version_ok order by c.id)-1)/100)::integer as chunk
    from chosen c
  )
  select source_id,prior_id,source_ok,version_ok,chunk,robot_recipe_id,robot_recipe_version,robot_variables,robot_profile_id,controls,
   jsonb_agg(jsonb_build_object('id',id,'version',version,'url',canonical_url,'title',title) order by id) targets
  from numbered group by source_id,prior_id,source_ok,version_ok,chunk,robot_recipe_id,robot_recipe_version,robot_variables,robot_profile_id,controls
 loop
  n:=jsonb_array_length(g.targets);selected:=selected+n;
  begin
   if not g.version_ok then raise exception 'VERSION_CONFLICT';end if;
   if not g.source_ok or g.prior_id is null then raise exception 'SOURCE_RECOVERY_ROUTE_UNAVAILABLE';end if;
   perform pg_advisory_xact_lock(hashtextextended('jobkix-r28-recovery-source:'||g.source_id::text,0));
   -- Reuse the existing native launch, but recovery is a private observation mission and does not certify a recipe.
   k:=md5(p_key::text||':'||g.source_id::text||':'||g.prior_id::text||':'||g.chunk::text)::uuid;
   if exists(select 1 from public.jobkix_supply_missions m where m.source_id=g.source_id
     and m.state in ('queued','running','pausing','cancelling','paused','blocked','intervention_required')
     and m.config_snapshot?'r28_recovery' and exists(select 1 from jsonb_array_elements(m.config_snapshot->'r28_recovery') x
      join jsonb_array_elements(g.targets) y on x->>'id'=y->>'id')) then
    raise exception 'RECOVERY_ALREADY_QUEUED';
   end if;
   result:=public.jobkix_robot_command('mission.launch',jsonb_build_object(
    'sourceId',g.source_id,'recipeId',g.robot_recipe_id,'revision',g.robot_recipe_version,
    'variables',coalesce(g.robot_variables,'{}'::jsonb),'controls',coalesce(g.controls,'{}'::jsonb),
    'profileId',g.robot_profile_id,'priority',75,'test',true),p_actor,k);
   if coalesce(result->>'replayed','false')<>'true' then
    update public.jobkix_supply_missions set config_snapshot=config_snapshot||jsonb_build_object('r28_recovery',g.targets)
    where id=(result->>'id')::uuid and state='queued';
    if not found then raise exception 'RECOVERY_LAUNCH_FAILED';end if;
   end if;
   mission_ids:=mission_ids||jsonb_build_array(jsonb_build_object('id',result->>'id','sourceId',g.source_id,'count',n));
   queued:=queued+n;
  exception when others then
   failures:=failures||jsonb_build_array(jsonb_build_object('sourceId',g.source_id,'count',n,'reason',left(SQLERRM,200)));
  end;
 end loop;
 return jsonb_build_object('ok',true,'selected',selected,'queued',queued,'unresolved',selected-queued,'missions',mission_ids,'failures',failures);
end $$;

create or replace function public.jobkix_robot_recovery_item_r28(p_worker text,p_mission uuid,p_fence bigint,p_target uuid,p_data jsonb,p_error text default null)
returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare m public.jobkix_supply_missions;s public.jobkix_supply_sources;v public.jobkix_supply_vacancies;
 t jsonb;n jsonb;candidate jsonb;proof jsonb;overrides jsonb;kv record;result jsonb;old_data jsonb;new_country text;new_company text;new_city text;new_description text;new_score integer;receipt_actor text;receipt_key uuid;prior public.jobkix_robot_receipts;
begin
 select * into strict m from public.jobkix_supply_missions where id=p_mission for update;
 if m.worker_id is distinct from p_worker or m.robot_fence is distinct from p_fence or m.lease_until<now()
  or m.state<>'running' or jsonb_typeof(m.config_snapshot->'r28_recovery') is distinct from 'array' then raise exception 'LEASE_LOST';end if;
 select * into strict s from public.jobkix_supply_sources where id=m.source_id for share;
 if not s.approved or not s.enabled or s.archived_at is not null or not public.jobkix_robot_source_compatible_r24(s.id,m.source_version)
  or coalesce((select (settings->>'globalPause')::boolean from public.jobkix_robot_control where id=1),true) then raise exception 'SOURCE_UNAUTHORIZED';end if;
 select x into t from jsonb_array_elements(m.config_snapshot->'r28_recovery') x where x->>'id'=p_target::text;
 if not found then raise exception 'RECOVERY_TARGET_UNKNOWN';end if;
 receipt_actor:='recovery-r28:'||m.id::text;receipt_key:=md5(m.id::text||':'||p_target::text)::uuid;
 select * into prior from public.jobkix_robot_receipts where actor=receipt_actor and key=receipt_key;
 if found then return prior.result||'{"replayed":true}'::jsonb;end if;
 begin
  if p_error is not null then raise exception '%',left(p_error,150);end if;
  select * into strict v from public.jobkix_supply_vacancies where id=p_target for update;
  if v.source_id<>m.source_id or v.version<>(t->>'version')::integer or v.canonical_url<>t->>'url' or v.state not in ('new','ready','needs_review','approved') then raise exception 'VERSION_CONFLICT';end if;
  if p_data->>'canonical_url' is distinct from v.canonical_url or p_data->>'title' is distinct from v.title then raise exception 'RECOVERY_IDENTITY_MISMATCH';end if;
  n:=coalesce(v.normalized,'{}');candidate:=coalesce(p_data->'normalized','{}');proof:=coalesce(p_data->'raw'->'_provenance','{}');overrides:=coalesce(n->'manualOverrides','{}');
  for kv in select key,value from jsonb_each(candidate) loop
   if kv.key not in ('settingId','occupationId','workSchedule','contractType','duties','requirements','benefits','region','workLocation','originalLocale','languages','ageCohorts','applicationUrl','expiresAt','compensation','hoursPerWeek','liveIn','sponsorship','relocation','overseasApplicants') then continue;end if;
   if kv.value in ('null'::jsonb,'""'::jsonb,'[]'::jsonb,'"unknown"'::jsonb,'"__INVALID_SOURCE_DATE__"'::jsonb) or overrides?kv.key then continue;end if;
   if n?kv.key and n->kv.key not in ('null'::jsonb,'""'::jsonb,'[]'::jsonb,'"unknown"'::jsonb,'"__INVALID_SOURCE_DATE__"'::jsonb) then continue;end if;
   if kv.key in ('settingId','occupationId') and not exists(select 1 from public.jobkix_taxonomy where status='published' and key=kv.value#>>'{}' and kind=case when kv.key='settingId' then 'setting' else 'occupation' end) then continue;end if;
   if kv.key='applicationUrl' and (proof->'applyUrl'->>'observed' is distinct from 'true' or proof->'applyUrl'->>'url' is distinct from v.canonical_url or not public.jobkix_r3_https_url(kv.value#>>'{}')) then continue;end if;
   n:=n||jsonb_build_object(kv.key,kv.value);
  end loop;
  new_country:=v.country::text;
  if n->>'countryEvidence' is distinct from 'source' and not overrides?'country' and p_data->>'country'~'^[A-Z]{2}$' and proof->'country'->>'observed'='true' and proof->'country'->>'url'=v.canonical_url then
   new_country:=p_data->>'country';n:=n||'{"countryEvidence":"source"}';
  end if;
  new_company:=v.company;new_city:=v.city;new_description:=v.description;
  if v.review_notes='' and v.state<>'approved' then
   if btrim(v.company)='' and proof->'company'->>'observed'='true' then new_company:=coalesce(nullif(p_data->>'company',''),v.company);end if;
   if btrim(v.city)='' and proof->'city'->>'observed'='true' then new_city:=coalesce(nullif(p_data->>'city',''),v.city);end if;
   if length(v.description)<120 and length(coalesce(p_data->>'description',''))>length(v.description) and proof->'description'->>'observed'='true' then new_description:=p_data->>'description';end if;
  end if;
  old_data:=jsonb_build_object('normalized',v.normalized,'country',v.country,'company',v.company,'city',v.city,'description',v.description,'quality_score',v.quality_score);
  new_score:=least(100,(case when v.title<>'' then 25 else 0 end)+(case when new_company<>'' then 20 else 0 end)+(case when new_city<>'' then 10 else 0 end)+(case when length(new_description)>=120 then 20 else 0 end)+
    (case when (case when jsonb_typeof(n->'duties')='array' then jsonb_array_length(n->'duties') else 0 end)>0 or (case when jsonb_typeof(n->'requirements')='array' then jsonb_array_length(n->'requirements') else 0 end)>0 then 10 else 0 end)+
    (case when public.jobkix_r3_https_url(v.canonical_url) then 10 else 0 end)+(case when n->>'countryEvidence'='source' then 5 else 0 end));
  if row(n,new_country,new_company,new_city,new_description) is distinct from row(v.normalized,v.country::text,v.company,v.city,v.description) then
   update public.jobkix_supply_vacancies set normalized=n,country=nullif(new_country,''),company=new_company,city=new_city,description=new_description,quality_score=new_score,version=version+1,updated_at=now()
   where id=v.id;
   result:=jsonb_build_object('ok',true,'status','recovered','id',v.id,'version',v.version+1,'assessment',public.jobkix_supply_r4_assess(v.id));
  else
   result:=jsonb_build_object('ok',true,'status','unchanged','id',v.id,'version',v.version,'assessment',public.jobkix_supply_r4_assess(v.id));
  end if;
  insert into public.jobkix_supply_events(actor,action,source_id,mission_id,vacancy_id,data)
  values(p_worker,'robot.recovery.r28',s.id,m.id,v.id,jsonb_build_object('operator',m.created_by,'before',old_data,'observation',p_data->'raw','result',result));
  update public.jobkix_supply_missions set processed=processed+1,accepted=accepted+1,updated_at=now() where id=m.id;
 exception when others then
  result:=jsonb_build_object('ok',true,'status','unresolved','id',p_target,'reason',left(SQLERRM,200));
  update public.jobkix_supply_missions set processed=processed+1,rejected=rejected+1,updated_at=now() where id=m.id;
  insert into public.jobkix_supply_events(actor,action,source_id,mission_id,vacancy_id,data) values(p_worker,'robot.recovery.unresolved.r28',s.id,m.id,p_target,result);
 end;
 insert into public.jobkix_robot_receipts(actor,key,action,payload_hash,result)
 values(receipt_actor,receipt_key,'recovery:'||m.id::text,encode(sha256(convert_to(coalesce(p_data,'{}')::text,'UTF8')),'hex'),result);
 return result;
end $$;

create or replace function public.jobkix_commercial_assess_page_r28(p_ids uuid[])
returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $$
 select coalesce(jsonb_object_agg(x.id::text,public.jobkix_supply_r4_assess(x.id)),'{}'::jsonb)
 from (select distinct unnest(p_ids) id limit 1000) x
$$;
revoke all on function public.jobkix_robot_recovery_launch_r28(uuid,uuid,jsonb,jsonb),public.jobkix_robot_recovery_item_r28(text,uuid,bigint,uuid,jsonb,text),public.jobkix_commercial_assess_page_r28(uuid[]) from public,anon,authenticated;
grant execute on function public.jobkix_robot_recovery_launch_r28(uuid,uuid,jsonb,jsonb),public.jobkix_robot_recovery_item_r28(text,uuid,bigint,uuid,jsonb,text),public.jobkix_commercial_assess_page_r28(uuid[]) to service_role;
notify pgrst,'reload schema';
commit;
