-- R25: additive query acceleration; the existing visibility function remains the authority.
-- Index creation is transactional; run on staging first, use a maintenance window on a large production inventory.
begin;
set local lock_timeout='5s';
set local statement_timeout='180s';
create index if not exists jobkix_r25_supply_country_newest on public.jobkix_supply_vacancies(country,published_at desc,id) where state='published';
create index if not exists jobkix_r25_supply_occupation_newest on public.jobkix_supply_vacancies((normalized->>'occupationId'),published_at desc,id) where state='published';
create index if not exists jobkix_r25_supply_setting_newest on public.jobkix_supply_vacancies((normalized->>'settingId'),published_at desc,id) where state='published';
create index if not exists jobkix_r25_supply_source_newest on public.jobkix_supply_vacancies(source_id,published_at desc,id) where state='published';
create index if not exists jobkix_r25_supply_review_snapshot on public.jobkix_supply_vacancies(country,id) where state in ('new','ready','needs_review','approved');
create index if not exists jobkix_r25_native_country_newest on public.jobkix_vacancies(country,published_at desc,id) where state='published';
create index if not exists jobkix_r25_commercial_job_state on public.jobkix_commercial_job_items_r24(job_id,state,vacancy_id);
create index if not exists jobkix_r25_robot_open_pair on public.jobkix_supply_missions(source_id,robot_recipe_id,created_at desc) where robot_recipe_id is not null and state in ('queued','running','pausing','cancelling','paused','intervention_required','blocked');
create or replace function public.jobkix_r3_external_matches(p_filters jsonb)
returns table(id uuid,published_at timestamptz,relevance real)
language sql stable security definer set search_path=pg_catalog,public as $$
 with matched_professions as (
  select distinct t.key from public.jobkix_taxonomy t,
  lateral unnest(array[t.key,t.source_name_en]||t.synonyms||array(select value from jsonb_each_text(t.localized_names))) term
  where t.kind='occupation' and t.status='published' and coalesce(p_filters->>'q','')<>''
   and public.jobkix_term_matches(term,p_filters->>'q')
 ), eligible as (
  select v.*,s.publication_mode,
   case when s.publication_mode='full' then v.description else '' end as public_description,
   v.normalized n
  from public.jobkix_supply_vacancies v join public.jobkix_supply_sources s on s.id=v.source_id
  where v.state='published' and v.published_at is not null and s.enabled and s.approved and s.archived_at is null and s.publication_mode='full'
  and v.quality_score>=80 and v.last_seen>=now()-interval '60 days' and v.last_seen<=now()+interval '5 minutes'
  and public.jobkix_r3_external_visible(v.id)
 )
 select v.id,v.published_at,
  (case when coalesce(p_filters->>'q','')='' then 0 else
   ts_rank(to_tsvector('simple',v.title||' '||v.company||' '||v.public_description),plainto_tsquery('simple',p_filters->>'q')) end)::real relevance
 from eligible v
 where (
   coalesce(p_filters->>'q','')=''
   or to_tsvector('simple',v.title||' '||v.company||' '||v.public_description)@@plainto_tsquery('simple',p_filters->>'q')
   or position(lower(p_filters->>'q') in lower(v.title))>0
   or v.n->>'occupationId' in (select key from matched_professions)
 )
 and (coalesce(p_filters->>'reach','worldwide')='domestic' or nullif(p_filters->>'destination','') is null or v.country=p_filters->>'destination')
 and (coalesce(p_filters->>'reach','worldwide')<>'domestic' or (nullif(p_filters->>'origin','') is not null and v.country=p_filters->>'origin'))
 and (coalesce(p_filters->>'reach','worldwide')<>'abroad' or (nullif(p_filters->>'origin','') is not null and v.country<>p_filters->>'origin' and v.n->>'overseasApplicants'='yes'))
 and (nullif(p_filters->>'city','') is null or position(lower(p_filters->>'city') in lower(v.city))>0)
 and (nullif(p_filters->>'setting','') is null or v.n->>'settingId'=p_filters->>'setting')
 and (nullif(p_filters->>'occupation','') is null or v.n->>'occupationId'=p_filters->>'occupation')
 and nullif(p_filters->>'organizationId','') is null
 and (nullif(p_filters->>'workSchedule','') is null or v.n->>'workSchedule'=p_filters->>'workSchedule')
 and (nullif(p_filters->>'contractType','') is null or v.n->>'contractType'=p_filters->>'contractType')
 and (nullif(p_filters->>'workLocation','') is null or v.n->>'workLocation'=p_filters->>'workLocation')
 and (nullif(p_filters->>'language','') is null or (case when jsonb_typeof(v.n->'languages')='array' then v.n->'languages' else '[]'::jsonb end) ? (p_filters->>'language'))
 and (nullif(p_filters->>'ageCohort','') is null or (case when jsonb_typeof(v.n->'ageCohorts')='array' then v.n->'ageCohorts' else '[]'::jsonb end) ? (p_filters->>'ageCohort'))
 and (nullif(p_filters->>'sponsorship','') is null or v.n->>'sponsorship'=p_filters->>'sponsorship')
 and (nullif(p_filters->>'relocation','') is null or v.n->>'relocation'=p_filters->>'relocation')
 and (nullif(p_filters->>'salaryMinimum','') is null or (
   v.n#>>'{compensation,currency}'=p_filters->>'currency'
   and v.n#>>'{compensation,unit}'=p_filters->>'salaryUnit'
   and (case when (v.n#>>'{compensation,minimum}') ~ '^\d{1,10}(\.\d{1,2})?$'
        then (v.n#>>'{compensation,minimum}')::numeric else null end)
    >=(p_filters->>'salaryMinimum')::numeric))
$$;
revoke all on function public.jobkix_r3_external_matches(jsonb) from public,anon,authenticated;
notify pgrst,'reload schema';
commit;
