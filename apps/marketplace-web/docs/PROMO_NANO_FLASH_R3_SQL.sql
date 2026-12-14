-- NANO FLASH 1920 x 35: AngelCare, KidFlix, Sanila and JobKix storefront exposures.
-- Paste this entire SQL file into Supabase SQL Editor and Run once. Safe to rerun.
-- This enables the existing format 10 save contract; it does not convert campaigns,
-- replace images, change schedules or touch logo rows.
-- Rendering compresses the original image using the shared storefront banner.

-- NANO FLUSH R2: append format 10, preserve all existing rows and motion.
begin;
alter table public.ac_promo_studio_r1 drop constraint if exists ac_promo_studio_r1_format_check;
alter table public.ac_promo_studio_r1 add constraint ac_promo_studio_r1_format_check check(format between 0 and 10);
alter table public.ac_promo_studio_r1 add column if not exists motion jsonb;
create or replace function public.ac_promo_save_r1(p_rows jsonb,p_actor text)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
declare v jsonb; card jsonb; r public.ac_promo_studio_r1%rowtype; result jsonb:='[]'; expected integer;
begin
 if p_rows is null or jsonb_typeof(p_rows)<>'array' or jsonb_array_length(p_rows) not between 1 and 200 then raise exception 'Invalid batch';end if;
 perform pg_advisory_xact_lock(hashtextextended('ac_promo_studio_r1',0));
 for v in select value from jsonb_array_elements(p_rows) loop
  if v ? 'motion' and v->'motion' <> 'null'::jsonb then
   if v->>'slot'='logo' or jsonb_typeof(v->'motion') is distinct from 'object' or coalesce(v->'motion'->>'mode','') not in ('classic','static','continuous','focus','variable','flash','express','alternating') or jsonb_typeof(v->'motion'->'items') is distinct from 'object' or jsonb_typeof(v->'motion'->'inserts') is distinct from 'array' or length((v->'motion')::text)>100000 then raise exception 'Invalid Stadium motion';end if;
   if jsonb_array_length(v->'motion'->'inserts')>12 then raise exception 'Stadium insert limit';end if;
  end if;
  expected:=case when v->>'slot'='logo' then 1 when (v->>'format')::int in (8,9) then 3 else 1 end;
  if jsonb_typeof(v->'cards') is distinct from 'array' or jsonb_array_length(v->'cards')<>expected then raise exception 'Invalid card count';end if;
  for card in select value from jsonb_array_elements(v->'cards') loop
   if jsonb_typeof(card)<>'array' or jsonb_array_length(card)>(case when v->>'slot'='logo' then 1 else 12 end) or ((v->>'enabled')::boolean and jsonb_array_length(card)=0) then raise exception 'Invalid asset count';end if;
  end loop;
  insert into public.ac_promo_studio_r1(id,world,slot,name,starts_at,ends_at,recurrence,enabled,priority,format,effect,seconds,transition,loop,pause,cards,motion,version,updated_by)
  values((v->>'id')::uuid,v->>'world',v->>'slot',v->>'name',(v->>'starts_at')::timestamptz,(v->>'ends_at')::timestamptz,v->>'recurrence',(v->>'enabled')::boolean,(v->>'priority')::int,(v->>'format')::int,(v->>'effect')::int,(v->>'seconds')::int,v->>'transition',(v->>'loop')::boolean,(v->>'pause')::boolean,v->'cards',nullif(v->'motion','null'::jsonb),1,p_actor)
  on conflict(id) do update set name=excluded.name,starts_at=excluded.starts_at,ends_at=excluded.ends_at,recurrence=excluded.recurrence,enabled=excluded.enabled,priority=excluded.priority,format=excluded.format,effect=excluded.effect,seconds=excluded.seconds,transition=excluded.transition,loop=excluded.loop,pause=excluded.pause,cards=excluded.cards,motion=case when v ? 'motion' then excluded.motion else ac_promo_studio_r1.motion end,version=ac_promo_studio_r1.version+1,updated_at=now(),updated_by=excluded.updated_by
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

-- Read-only verification: format 10 is the 1920 x 35 Nano Flash option.
SELECT conname, pg_get_constraintdef(oid) AS format_rule
FROM pg_constraint
WHERE conrelid='public.ac_promo_studio_r1'::regclass
  AND conname='ac_promo_studio_r1_format_check';
SELECT world,
       count(*) FILTER (WHERE slot <> 'logo' AND format=10) AS nano_flash_campaigns,
       count(*) FILTER (WHERE slot <> 'logo' AND format=0) AS micro_flash_campaigns
FROM public.ac_promo_studio_r1
GROUP BY world ORDER BY world;
