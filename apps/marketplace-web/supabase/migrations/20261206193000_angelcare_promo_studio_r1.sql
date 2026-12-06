-- ANGELCARE PROMO STUDIO R1 — transactional installation
begin;
create table if not exists public.ac_promo_studio_r1 (
 id uuid primary key, world text not null check(world in ('angelcare','kidflix','jobkix','sanila')),
 slot text not null check(length(slot) between 1 and 160), name text not null check(length(name) between 1 and 160),
 starts_at timestamptz not null, ends_at timestamptz check(ends_at is null or ends_at>starts_at),
 recurrence text not null check(recurrence in ('once','annual','weekly','daily')),
 enabled boolean not null default false, priority integer not null check(priority between 0 and 1000),
 format integer not null check(format between 0 and 9), effect integer not null check(effect between 0 and 19),
 seconds integer not null check(seconds between 2 and 120), transition text not null check(transition in ('fade','slide','none')),
 loop boolean not null, pause boolean not null, cards jsonb not null check(jsonb_typeof(cards)='array'),
 version integer not null default 1, updated_at timestamptz not null default now(), updated_by text not null
);
alter table public.ac_promo_studio_r1 enable row level security;
revoke all on public.ac_promo_studio_r1 from public,anon,authenticated;
grant select,insert,update on public.ac_promo_studio_r1 to service_role;
create index if not exists ac_promo_studio_r1_world_slot on public.ac_promo_studio_r1(world,slot,enabled,priority desc);
create or replace function public.ac_promo_save_r1(p_rows jsonb,p_actor text)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
declare v jsonb; card jsonb; r public.ac_promo_studio_r1%rowtype; result jsonb:='[]'; expected integer;
begin
 if p_rows is null or jsonb_typeof(p_rows)<>'array' or jsonb_array_length(p_rows) not between 1 and 200 then raise exception 'Invalid batch';end if;
 perform pg_advisory_xact_lock(hashtextextended('ac_promo_studio_r1',0));
 for v in select value from jsonb_array_elements(p_rows) loop
  expected:=case when v->>'slot'='logo' then 1 when (v->>'format')::int>=8 then 3 else 1 end;
  if jsonb_typeof(v->'cards') is distinct from 'array' or jsonb_array_length(v->'cards')<>expected then raise exception 'Invalid card count';end if;
  for card in select value from jsonb_array_elements(v->'cards') loop
   if jsonb_typeof(card)<>'array' or jsonb_array_length(card)>(case when v->>'slot'='logo' then 1 else 12 end) or ((v->>'enabled')::boolean and jsonb_array_length(card)=0) then raise exception 'Invalid asset count';end if;
  end loop;
  insert into public.ac_promo_studio_r1(id,world,slot,name,starts_at,ends_at,recurrence,enabled,priority,format,effect,seconds,transition,loop,pause,cards,version,updated_by)
  values((v->>'id')::uuid,v->>'world',v->>'slot',v->>'name',(v->>'starts_at')::timestamptz,(v->>'ends_at')::timestamptz,v->>'recurrence',(v->>'enabled')::boolean,(v->>'priority')::int,(v->>'format')::int,(v->>'effect')::int,(v->>'seconds')::int,v->>'transition',(v->>'loop')::boolean,(v->>'pause')::boolean,v->'cards',1,p_actor)
  on conflict(id) do update set name=excluded.name,starts_at=excluded.starts_at,ends_at=excluded.ends_at,recurrence=excluded.recurrence,enabled=excluded.enabled,priority=excluded.priority,format=excluded.format,effect=excluded.effect,seconds=excluded.seconds,transition=excluded.transition,loop=excluded.loop,pause=excluded.pause,cards=excluded.cards,version=ac_promo_studio_r1.version+1,updated_at=now(),updated_by=excluded.updated_by
  where ac_promo_studio_r1.version=(v->>'version')::int and ac_promo_studio_r1.world=excluded.world and ac_promo_studio_r1.slot=excluded.slot
  returning * into r;
  if not found then raise exception 'Concurrent edit: reload studio';end if;
  result:=result||jsonb_build_array(to_jsonb(r)-'updated_by');
 end loop;
 for v in select to_jsonb(world) from public.ac_promo_studio_r1 where slot='logo' group by world having count(*)>200 loop raise exception '200 logo limit exceeded: %',v;end loop;
 return result;
end; $$;
revoke all on function public.ac_promo_save_r1(jsonb,text) from public,anon,authenticated;
grant execute on function public.ac_promo_save_r1(jsonb,text) to service_role;
notify pgrst,'reload schema';
commit;
