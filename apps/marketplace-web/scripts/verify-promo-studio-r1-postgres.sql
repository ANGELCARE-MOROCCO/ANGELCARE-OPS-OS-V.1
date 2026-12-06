\set ON_ERROR_STOP on
-- Disposable test database only. Rolls back all test fixtures.
begin;
do $$
declare template jsonb; batch jsonb; result jsonb; row_id uuid; n integer; blocked boolean; new_id uuid;
begin
 template:='{"world":"angelcare","slot":"logo","name":"CI standby","starts_at":"2027-01-01T00:00:00Z","ends_at":null,"recurrence":"once","enabled":false,"priority":100,"format":0,"effect":0,"seconds":5,"transition":"fade","loop":true,"pause":true,"cards":[[]],"version":0}';
 if exists(select 1 from public.ac_promo_studio_r1) then raise exception 'Disposable empty database required';end if;
 select jsonb_agg(template||jsonb_build_object('id',gen_random_uuid(),'name','CI standby '||g)) into batch from generate_series(1,200) g;
 result:=public.ac_promo_save_r1(batch,'ci');
 if jsonb_array_length(result)<>200 then raise exception 'Atomic import failed';end if;
 select count(*) into n from public.ac_promo_studio_r1 where world='angelcare' and slot='logo';
 if n<>200 then raise exception '200-logo capacity failed';end if;
 blocked:=false;
 begin perform public.ac_promo_save_r1(jsonb_build_array(template||jsonb_build_object('id',gen_random_uuid())),'ci');exception when others then blocked:=true;end;
 if not blocked then raise exception '201st logo accepted';end if;
 row_id:=(result->0->>'id')::uuid;
 result:=public.ac_promo_save_r1(jsonb_build_array(template||jsonb_build_object('id',row_id,'version',1,'name','CI edited')),'ci');
 if result->0->>'version'<>'2' then raise exception 'Version increment failed';end if;
 blocked:=false;new_id:=gen_random_uuid();
 begin perform public.ac_promo_save_r1(jsonb_build_array(template||jsonb_build_object('id',new_id,'world','kidflix'),template||jsonb_build_object('id',row_id,'version',1)),'ci');exception when others then blocked:=true;end;
 if not blocked or exists(select 1 from public.ac_promo_studio_r1 where id=new_id) then raise exception 'Atomic stale-edit rollback failed';end if;
 blocked:=false;
 begin perform public.ac_promo_save_r1(jsonb_build_array(template||jsonb_build_object('id',gen_random_uuid(),'world','sanila','slot','accueil.after-header','format',8,'cards','[[]]'::jsonb)),'ci');exception when others then blocked:=true;end;
 if not blocked then raise exception 'Invalid triple-card format accepted';end if;
 blocked:=false;
 begin perform public.ac_promo_save_r1(jsonb_build_array(template||jsonb_build_object('id',gen_random_uuid(),'world','jobkix','enabled',true)),'ci');exception when others then blocked:=true;end;
 if not blocked then raise exception 'Publication with no asset accepted';end if;
 if has_function_privilege('anon','public.ac_promo_save_r1(jsonb,text)','EXECUTE') or has_function_privilege('authenticated','public.ac_promo_save_r1(jsonb,text)','EXECUTE') or has_table_privilege('anon','public.ac_promo_studio_r1','SELECT') then raise exception 'Public access leak';end if;
 if not has_function_privilege('service_role','public.ac_promo_save_r1(jsonb,text)','EXECUTE') then raise exception 'Missing service grant';end if;
 raise notice 'PROMO_STUDIO_R1_POSTGRES=PASS';
end $$;
rollback;
