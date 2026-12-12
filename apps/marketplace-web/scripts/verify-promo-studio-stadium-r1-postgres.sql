\set ON_ERROR_STOP on
begin;
do $$
declare v jsonb; r jsonb; i uuid:=gen_random_uuid();
begin
v:=jsonb_build_object('id',i,'world','kidflix','slot','explore/documents.after-hero','name','CI Stadium','starts_at','2027-01-01T00:00:00Z','ends_at',null,'recurrence','once','enabled',false,'priority',100,'format',0,'effect',0,'seconds',5,'transition','fade','loop',true,'pause',true,'cards','[[]]'::jsonb,'version',0,'motion','{"mode":"continuous","direction":"rtl","speed":60,"items":{},"inserts":[]}'::jsonb);
r:=public.ac_promo_save_r1(jsonb_build_array(v),'ci');
if r->0->'motion'->>'mode' is distinct from 'continuous' then raise exception 'motion lost';end if;
r:=public.ac_promo_save_r1(jsonb_build_array((v-'motion')||jsonb_build_object('version',1)),'legacy');
if r->0->'motion'->>'mode' is distinct from 'continuous' then raise exception 'legacy write erased motion';end if;
r:=public.ac_promo_save_r1(jsonb_build_array(v||jsonb_build_object('version',2,'motion',null)),'ci');
if r->0->'motion' is distinct from 'null'::jsonb then raise exception 'reset failed';end if;
raise notice 'PROMO_STADIUM_R1_SQL=PASS';
end $$;
rollback;
