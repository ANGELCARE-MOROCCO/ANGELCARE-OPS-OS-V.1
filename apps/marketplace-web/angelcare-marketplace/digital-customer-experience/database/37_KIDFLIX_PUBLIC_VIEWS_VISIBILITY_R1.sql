-- A single global KidFlix presentation setting. No release, counter or estimate mutation.
begin;
create table if not exists public.ac_kidflix_public_views_setting (
 singleton boolean primary key default true check(singleton),
 visible boolean not null default true
);
insert into public.ac_kidflix_public_views_setting(singleton,visible)
 values(true,true) on conflict(singleton) do nothing;
alter table public.ac_kidflix_public_views_setting enable row level security;
revoke all on public.ac_kidflix_public_views_setting from public,anon,authenticated,service_role;
create or replace function public.ac_kidflix_public_views_visibility()
returns boolean language sql stable security definer set search_path=pg_catalog,public,pg_temp
as $$ select coalesce((select visible from public.ac_kidflix_public_views_setting where singleton),false); $$;
create or replace function public.ac_kidflix_set_public_views_visibility(p_visible boolean)
returns boolean language plpgsql security definer set search_path=pg_catalog,public,pg_temp
as $$
declare result boolean;
begin
 if p_visible is null then raise exception 'KI_VISIBILITY_BOOLEAN_REQUIRED'; end if;
 insert into public.ac_kidflix_public_views_setting(singleton,visible) values(true,p_visible)
 on conflict(singleton) do update set visible=excluded.visible returning visible into result;
 return result;
end;
$$;
revoke all on function public.ac_kidflix_public_views_visibility() from public,anon,authenticated,service_role;
revoke all on function public.ac_kidflix_set_public_views_visibility(boolean) from public,anon,authenticated,service_role;
grant execute on function public.ac_kidflix_public_views_visibility() to service_role;
grant execute on function public.ac_kidflix_set_public_views_visibility(boolean) to service_role;
commit;
