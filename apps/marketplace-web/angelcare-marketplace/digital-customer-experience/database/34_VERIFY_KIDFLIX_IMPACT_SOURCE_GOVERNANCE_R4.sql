-- R4 source governance rehearsal. All rows are rollback-only fixtures; never run without rollback.
begin;
set local statement_timeout='120s';
do $verify$
declare scope record; tenant text; territory text; target jsonb; inv jsonb; base jsonb; rows jsonb; fixture jsonb; p jsonb; result jsonb; job uuid:=gen_random_uuid(); badjob uuid; source_name text:='r2-rollback-only-'||job::text; actor text:='kidflix-r2-rehearsal'; locale text; metric text; prior bigint; current_count bigint; k int:=0; test_case text; expected text; start_at text:=to_char((now() at time zone 'UTC')-interval '2 days','YYYY-MM-DD"T"HH24:MI:SS"Z"'); end_at text:=to_char((now() at time zone 'UTC')-interval '1 day','YYYY-MM-DD"T"HH24:MI:SS"Z"');
begin
 for scope in select distinct tenant_id,territory_id from public.ac_dce_records where kind in('experience','bundle') and lifecycle<>'archived' loop
  inv:=public.ac_kidflix_impact_inventory(scope.tenant_id,scope.territory_id);
  select value into target from jsonb_array_elements(inv) where value->'editions' @> '[{"locale":"ar"},{"locale":"fr"},{"locale":"en"}]'::jsonb limit 1;
  if target is not null then tenant:=scope.tenant_id;territory:=scope.territory_id;exit;end if;
 end loop;
 if target is null then raise exception 'KI_R2_REHEARSAL_REQUIRES_TRILINGUAL_TARGET';end if;
 if has_function_privilege('anon','public.ac_kidflix_impact_command(text,text,text,text,jsonb)','execute') or has_function_privilege('authenticated','public.ac_kidflix_impact_command(text,text,text,text,jsonb)','execute') or not has_function_privilege('service_role','public.ac_kidflix_impact_command(text,text,text,text,jsonb)','execute') then raise exception 'KI_R2_RPC_PERMISSION_FAILURE';end if;
 base:=jsonb_build_object('experience_id',target->>'id','experience_key',target->>'key','source',source_name,'evidence_ref','rollback fixture only','count','1','period_start',start_at,'period_end',end_at);
 rows:='[]'::jsonb;
 foreach locale in array array['ar','fr','en'] loop
  foreach metric in array array['views','likes'] loop
   k:=k+1; rows:=rows||jsonb_build_array(base||jsonb_build_object('language',locale,'metric',metric,'source_id','fixture-'||k::text));
  end loop;
 end loop;
 p:=jsonb_build_object('id',job,'title','R2 rollback-only multilingual verification','kind','historical','sourceHash',repeat('a',64),'rows',rows);
 result:=public.ac_kidflix_impact_command(tenant,territory,actor,'preview',p);
 if result->>'state'<>'validated' or jsonb_array_length(result->'rows')<>6 then raise exception 'KI_R2_PREVIEW_FAILED';end if;
 -- Verify rejection inside the same incoming file: same locale, shared ID, all locales, invalid date.
 foreach test_case in array array['same_locale','shared_id','all_locale','bad_date','bad_calendar'] loop
  badjob:=gen_random_uuid(); expected:='KI_DUPLICATE_OR_OVERLAP_ROW_7'; fixture:=(rows->0)||jsonb_build_object('source_id','fixture-extra');
  if test_case='shared_id' then fixture:=(rows->0)||jsonb_build_object('language','fr');
  elsif test_case='all_locale' then fixture:=fixture||jsonb_build_object('language','all');
  elsif test_case='bad_date' then fixture:=fixture||jsonb_build_object('period_start','01/12/2026');expected:='KI_PROVENANCE_INVALID_ROW_7';
  elsif test_case='bad_calendar' then fixture:=fixture||jsonb_build_object('period_start','2026-13-45T00:00:00Z');expected:='KI_PERIOD_INVALID_ROW_7';end if;
  begin
   perform public.ac_kidflix_impact_command(tenant,territory,actor,'preview',p||jsonb_build_object('id',badjob,'rows',rows||jsonb_build_array(fixture)));
   raise exception 'KI_R2_INVALID_FIXTURE_ACCEPTED_%',test_case;
  exception when others then if sqlerrm<>expected then raise;end if;end;
 end loop;
 select count(*) into prior from public.ac_kidflix_historical_audience where source=source_name;
 foreach test_case in array array['','123456789','1         2'] loop
  begin
   perform public.ac_kidflix_impact_command(tenant,territory,actor,'execute',jsonb_build_object('id',job,'version',1,'reason','rollback-only verification','attested',true,'verificationRef',test_case));
   raise exception 'KI_R3_SHORT_REFERENCE_ACCEPTED';
  exception when others then if sqlerrm<>'KI_VERIFICATION_REFERENCE_REQUIRED' then raise;end if;end;
 end loop;
 if exists(select 1 from public.ac_kidflix_historical_audience where source=source_name) then raise exception 'KI_R3_PARTIAL_WRITE';end if;
 result:=public.ac_kidflix_impact_command(tenant,territory,actor,'execute',jsonb_build_object('id',job,'version',1,'reason','rollback-only verification','attested',true,'verificationRef','R3-ROLLBACK-ONLY'));
 if result->'payload'->'verification'->>'reference' is distinct from 'R3-ROLLBACK-ONLY' or result->'payload'->'verification'->>'actor' is distinct from actor then raise exception 'KI_R3_REFERENCE_NOT_BOUND';end if;
 if not exists(select 1 from public.ac_kidflix_impact_events ev where ev.job_id=job and ev.action='source_attestation' and ev.reason='R3-ROLLBACK-ONLY') then raise exception 'KI_R3_AUDIT_MISSING';end if;
 select count(*) into current_count from public.ac_kidflix_historical_audience where source=source_name and active;
 if result->>'state'<>'completed' or prior<>0 or current_count<>6 then raise exception 'KI_R2_EXECUTION_FAILED';end if;
 if (result->'payload'->'governance'->'summary'->>'rows')::int is distinct from 6 then raise exception 'KI_R4_ATOMIC_REPORT_MISSING';end if;
 if (result->'payload'->'governance'->'summary'->>'public_counter_addition')::int is distinct from 0 then raise exception 'KI_R4_NATIVE_MUTATION';end if;
 begin
  perform public.ac_kidflix_impact_command(tenant,territory,actor,'register_source',jsonb_build_object('source','estimated_allocation_'||job::text,'classification','measured_export','measurementBasis','consented_unique_visitors','verificationRef','R4-ROLLBACK-ONLY'));
  raise exception 'KI_R4_ESTIMATE_PROMOTION_ACCEPTED';
 exception when others then if sqlerrm<>'KI_ESTIMATE_CANNOT_BE_MEASURED' then raise;end if;end;
 result:=public.ac_kidflix_impact_command(tenant,territory,actor,'register_source',jsonb_build_object('source',source_name,'classification','estimate','measurementBasis','aggregate','verificationRef','R4-ROLLBACK-ONLY'));
 result:=public.ac_kidflix_impact_command(tenant,territory,actor,'reconciliation',jsonb_build_object('id',job));
 if (result->'summary'->>'private_estimate_rows')::int is distinct from 6 then raise exception 'KI_R4_ESTIMATE_CLASSIFICATION';end if;
 begin
  perform public.ac_kidflix_impact_command(tenant,territory,actor,'recover',jsonb_build_object('id',job,'version',2,'reason','rollback only','attested',true,'verificationRef','WRONG-REFERENCE'));
  raise exception 'KI_R4_WRONG_REFERENCE_ACCEPTED';
 exception when others then if sqlerrm<>'KI_REFERENCE_MISMATCH' then raise;end if;end;
 result:=public.ac_kidflix_impact_command(tenant,territory,actor,'recover',jsonb_build_object('id',job,'version',2,'reason','rollback only','attested',true,'verificationRef','R3-ROLLBACK-ONLY'));
 if (result->>'version')::int is distinct from 3 or (result->'payload'->'governance'->'summary'->>'private_estimate_rows')::int is distinct from 6 then raise exception 'KI_R4_RECOVERY_FAILED';end if;
 if (select count(*) from public.ac_kidflix_historical_audience h where h.job_id=job and h.active)<>6 then raise exception 'KI_R4_RECOVERY_DUPLICATED';end if;
 -- Cross-dossier overlap and duplicate checks remain effective.
 foreach locale in array array['ar','all'] loop
  begin
   perform public.ac_kidflix_impact_command(tenant,territory,actor,'preview',p||jsonb_build_object('id',gen_random_uuid(),'rows',jsonb_build_array(base||jsonb_build_object('language',locale,'metric','views','source_id','fixture-persisted-overlap'))));
   raise exception 'KI_R2_PERSISTED_OVERLAP_ACCEPTED';
  exception when others then if sqlerrm<>'KI_DUPLICATE_OR_OVERLAP_ROW_1' then raise;end if;end;
 end loop;
 result:=public.ac_kidflix_impact_command(tenant,territory,actor,'reverse',jsonb_build_object('id',job,'version',3,'reason','rollback-only reversal'));
 if result->>'state'<>'reversed' or exists(select 1 from public.ac_kidflix_historical_audience where source=source_name and active) then raise exception 'KI_R2_REVERSAL_FAILED';end if;
 raise notice 'KIDFLIX_IMPACT_R4_GOVERNANCE_ROLLBACK_TEST=PASS';
end $verify$;
rollback;
