-- R28: retain actual acknowledged observations in the existing canonical review inventory.
-- No automatic public release and no fabricated verification. Applies only to new R28 workers.
begin;
do $$declare p record;fn text;begin
 for p in select * from (values
 ('public.jobkix_robot_promote_r3(uuid,integer,uuid)',
 $p$v_mission.state not in('completed','partial')$p$,
 $p$(v_mission.state not in('completed','partial') and not (v_mission.state='running' and v_mission.lease_until>now() and v_mission.config_snapshot->>'r28_streaming'='true'))$p$),
 ('public.jobkix_robot_worker_before_r3(text,jsonb,text)',
 $p$if next_state='completed' and coalesce((m.config_snapshot->>'test')::boolean,false) and m.accepted>0 and coalesce((p_body->>'assertionsPassed')::boolean,false) then$p$,
 $p$if (next_state='completed' or (next_state='partial' and m.config_snapshot->>'r24_single_pass'='true' and m.config_snapshot->>'r28_streaming'='true'
  and p_body->>'r28BoundedSuccess'='true' and p_body->>'error' in ('RESULT_BUDGET_REACHED','TIME_BUDGET_REACHED','PAGE_BUDGET_REACHED')
  and exists(select 1 from public.jobkix_robot_results_r3 rr where rr.mission_id=m.id and rr.archived_at is null
   and rr.payload->'raw'->'_provenance'->'title'->>'observed'='true'
   and coalesce(rr.payload->'raw'->'_r28_missingFields','[]'::jsonb)='[]'::jsonb
   and public.jobkix_r3_https_url(rr.payload->>'canonical_url'))))
 and coalesce((m.config_snapshot->>'test')::boolean,false) and m.accepted>0 and coalesce((p_body->>'assertionsPassed')::boolean,false) and not (m.config_snapshot?'r28_recovery') then$p$),
 ('public.jobkix_robot_try_activate_r18(uuid,integer)',
 $p$and mm.state='completed' and mm.accepted>0$p$,
 $p$and (mm.state='completed' or (mm.state='partial' and mm.config_snapshot->>'r24_single_pass'='true' and mm.config_snapshot->>'r28_streaming'='true' and mm.error_message in ('RESULT_BUDGET_REACHED','TIME_BUDGET_REACHED','PAGE_BUDGET_REACHED'))) and mm.accepted>0$p$),
 ('public.jobkix_robot_retain_qualified_r24()',
 $p$and mm.config_snapshot->>'test'='true' and mm.state='completed' and mm.accepted>0$p$,
 $p$and mm.config_snapshot->>'test'='true' and (mm.state='completed' or (mm.state='partial' and mm.config_snapshot->>'r24_single_pass'='true' and mm.config_snapshot->>'r28_streaming'='true' and mm.error_message in ('RESULT_BUDGET_REACHED','TIME_BUDGET_REACHED','PAGE_BUDGET_REACHED'))) and mm.accepted>0$p$),
 ('public.jobkix_robot_launch_once_r18(jsonb,uuid,uuid)',
 $p$and state in('queued','running','pausing','cancelling','paused','intervention_required','blocked')$p$,
 $p$and not (config_snapshot?'r28_recovery') and state in('queued','running','pausing','cancelling','paused','intervention_required','blocked')$p$)
 ) x(signature,old_text,new_text)
 loop
  if to_regprocedure(p.signature) is null then raise exception 'R28_NATIVE_FUNCTION_MISSING: %',p.signature;end if;
  fn:=pg_get_functiondef(to_regprocedure(p.signature));
  if strpos(fn,p.new_text)>0 then continue;end if;
  if strpos(fn,p.old_text)=0 then raise exception 'R28_NATIVE_FUNCTION_SHAPE_CHANGED: %',p.signature;end if;
  execute replace(fn,p.old_text,p.new_text);
 end loop;
end $$;

-- Existing R3 wrapper writes observations in the same transaction as fenced ingestion.
-- The R28 API calls this function instead; old workers remain compatible.
create or replace function public.jobkix_robot_worker_r28(p_action text,p_body jsonb,p_worker text)
returns jsonb language plpgsql volatile security invoker set search_path=pg_catalog,public as $$
declare result jsonb;m public.jobkix_supply_missions;r record;promoted jsonb;n integer:=0;failed integer:=0;
begin
 result:=public.jobkix_robot_worker(p_action,p_body,p_worker);
 if p_action='batch' and p_body->>'r28Streaming'='true' then
  select * into strict m from public.jobkix_supply_missions where id=(p_body->>'missionId')::uuid;
  if m.config_snapshot->>'r24_single_pass'='true' and m.config_snapshot->>'test'='true' and not(m.config_snapshot?'r28_recovery') then
   update public.jobkix_supply_missions set config_snapshot=config_snapshot||'{"r28_streaming":true}'::jsonb where id=m.id;
   for r in select id,version from public.jobkix_robot_results_r3
    where mission_id=m.id and vacancy_id is null and archived_at is null
    order by observed_at,id
   loop
    begin
     promoted:=public.jobkix_robot_promote_r3(r.id,r.version,m.created_by);n:=n+1;
    exception when others then
     failed:=failed+1;
     insert into public.jobkix_supply_events(actor,action,source_id,mission_id,data)
     values(p_worker,'robot.r28.admission_deferred',m.source_id,m.id,jsonb_build_object('resultId',r.id,'reason',left(SQLERRM,150)));
    end;
   end loop;
   result:=result||jsonb_build_object('admitted',n,'admissionDeferred',failed);
  end if;
 end if;
 return result;
end $$;
revoke all on function public.jobkix_robot_worker_r28(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.jobkix_robot_worker_r28(text,jsonb,text) to service_role;
notify pgrst,'reload schema';
commit;
