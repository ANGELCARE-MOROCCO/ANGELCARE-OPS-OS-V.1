-- R25: aggregate only the approved geographic projection, not entire job detail objects.
-- Same native historical snapshot and external visibility authority.
begin;
create or replace function public.jobkix_public_geography(p_country text default null,p_city text default null,p_query text default '',p_page integer default 1,p_origin text default null,p_abroad boolean default false) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public as $$
declare result jsonb;begin
 if (p_origin is not null and p_origin!~'^[A-Z]{2}$') or p_page is null or p_page not between 1 and 10000 or length(coalesce(p_query,''))>240 or (p_country is not null and p_country!~'^[A-Z]{2}$') or (p_city is not null and p_city!~'^[a-f0-9]{16}$') then raise exception 'INVALID_INPUT';end if;
 -- Historical published coarse geography is safe; mutable private draft fields are never used.
 with places as (
  select v.public_snapshot->>'country' as country,trim(v.public_snapshot->>'city') as city,coalesce(v.public_snapshot->>'region','') as region,
    (public.jobkix_job_eligible(v.id) and (not p_abroad or (p_origin is not null and v.country<>p_origin and v.overseas_applicants='yes'))) as active
  from public.jobkix_vacancies v join public.jobkix_organizations o on o.id=v.organization_id
  where v.public_snapshot is not null and v.published_version is not null and v.state<>'suspended'
    and o.status='active' and o.public_profile_approved_at is not null
    and v.public_snapshot->>'country' is not null
  union all
  select v.country::text,trim(v.city),coalesce(v.normalized->>'region',''),true
  from public.jobkix_supply_vacancies v
  where v.state='published' and v.country is not null and public.jobkix_r3_external_visible(v.id)
    and (not p_abroad or (p_origin is not null and v.country<>p_origin and v.normalized->>'overseasApplicants'='yes'))
 ),
 cities as (select country,min(city) as name,min(region) as region,substr(encode(sha256(convert_to(country||':'||lower(trim(city)),'UTF8')),'hex'),1,16) as key,count(*) filter(where active) as opportunity_count from places where city<>'' group by country,lower(trim(city))),
 matched_cities as (select * from cities where (p_country is null or country=p_country) and (p_city is null or key=p_city) and position(lower(coalesce(p_query,'')) in lower(name||' '||region))>0),
 paged_cities as (select * from matched_cities order by opportunity_count desc,name,key offset (p_page-1)*24 limit 24),
 countries as (select country,count(*) filter(where active) as opportunity_count from places group by country)
 select jsonb_build_object('countries',coalesce((select jsonb_agg(jsonb_build_object('code',country,'opportunityCount',opportunity_count) order by opportunity_count desc,country) from countries),'[]'),
 'cities',coalesce((select jsonb_agg(jsonb_build_object('key',key,'name',name,'country',country,'region',region,'opportunityCount',opportunity_count) order by opportunity_count desc,name,key) from paged_cities),'[]'),'cityTotal',(select count(*) from matched_cities),'cityPage',p_page,'cityPageSize',24) into result;return result;
end $$;
revoke all on function public.jobkix_public_geography(text,text,text,integer,text,boolean) from public,anon,authenticated;
grant execute on function public.jobkix_public_geography(text,text,text,integer,text,boolean) to anon,authenticated;
notify pgrst,'reload schema';
commit;
