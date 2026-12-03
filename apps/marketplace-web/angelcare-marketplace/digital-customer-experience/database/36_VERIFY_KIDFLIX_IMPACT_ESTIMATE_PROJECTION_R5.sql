-- R5 rehearsal. All changes below are transaction-local and rolled back.
begin;
set local statement_timeout='120s';
do $r5_verify$
declare scope record; target jsonb; inv jsonb; tenant text; territory text; release_id uuid;
 v_job uuid:=gen_random_uuid(); actor text:='kidflix-r5-rehearsal'; source_name text:='r5-rehearsal-'||v_job::text;
 before_projection jsonb; after_projection jsonb; native_before jsonb; native_after jsonb;
 love_before bigint; love_after bigint; result jsonb; rows jsonb; test_case text;
begin
 for scope in select distinct tenant_id,territory_id from public.ac_dce_records where kind in('experience','bundle') and lifecycle<>'archived' loop
  inv:=public.ac_kidflix_impact_inventory(scope.tenant_id,scope.territory_id);
  select value into target from jsonb_array_elements(inv) where value->'editions' @> '[{"locale":"fr"}]'::jsonb limit 1;
  if target is not null then tenant:=scope.tenant_id;territory:=scope.territory_id;exit;end if;
 end loop;
 if target is null then raise exception 'KI_R5_REQUIRES_PUBLISHED_TARGET';end if;
 select (e->>'releaseId')::uuid into release_id from jsonb_array_elements(target->'editions') e where e->>'locale'='fr' limit 1;
 if has_function_privilege('anon','public.ac_kidflix_impact_command_r5(text,text,text,text,jsonb)','execute') or has_function_privilege('authenticated','public.ac_kidflix_public_estimates_v1(uuid)','execute') or not has_function_privilege('service_role','public.ac_kidflix_public_estimates_v1(uuid)','execute') then raise exception 'KI_R5_RPC_PERMISSION_FAILURE';end if;
 before_projection:=public.ac_kidflix_public_estimates_v1(release_id);
 native_before:=public.ac_kidflix_public_engagement_v1(release_id);
 select coalesce(max(total),0) into love_before from public.ac_kidflix_love_totals where record_id=(target->>'id')::uuid;
 rows:=jsonb_build_array(jsonb_build_object('experience_id',target->>'id','experience_key',target->>'key','language','fr','source',source_name,'source_id','r5-views','evidence_ref','rollback rehearsal','metric','views','count','7','period_start','2000-01-01T00:00:00Z','period_end','2000-01-02T00:00:00Z'),jsonb_build_object('experience_id',target->>'id','experience_key',target->>'key','language','fr','source',source_name,'source_id','r5-likes','evidence_ref','rollback rehearsal','metric','likes','count','3','period_start','2000-01-01T00:00:00Z','period_end','2000-01-02T00:00:00Z'));
 perform public.ac_kidflix_impact_command_r5(tenant,territory,actor,'register_source',jsonb_build_object('source',source_name,'classification','estimate','measurementBasis','aggregate','verificationRef','R5-REHEARSAL'));
 perform public.ac_kidflix_impact_command_r5(tenant,territory,actor,'preview',jsonb_build_object('id',v_job,'title','R5 rollback rehearsal','kind','historical','sourceHash',repeat('a',64),'rows',rows));
 foreach test_case in array array['','123456789','1         2'] loop
  begin
   perform public.ac_kidflix_impact_command_r5(tenant,territory,actor,'execute',jsonb_build_object('id',v_job,'version',1,'reason','rollback rehearsal','attested',true,'publishEstimates',true,'verificationRef',test_case));
   raise exception 'KI_R5_INVALID_REFERENCE_ACCEPTED';
  exception when others then if sqlerrm<>'KI_VERIFICATION_REFERENCE_REQUIRED' then raise;end if;end;
 end loop;
 result:=public.ac_kidflix_impact_command_r5(tenant,territory,actor,'execute',jsonb_build_object('id',v_job,'version',1,'reason','rollback rehearsal','attested',true,'publishEstimates',true,'verificationRef','R5-NEW-REFERENCE'));
 if result->'payload'->'estimatePublication'->>'status' is distinct from 'published' then raise exception 'KI_R5_ATOMIC_PUBLICATION_FAILED';end if;
 after_projection:=public.ac_kidflix_public_estimates_v1(release_id);
 if (after_projection->>'estimatedViews')::numeric-(before_projection->>'estimatedViews')::numeric is distinct from 7::numeric or (after_projection->>'estimatedLikes')::numeric-(before_projection->>'estimatedLikes')::numeric is distinct from 3::numeric then raise exception 'KI_R5_ADDITION_FAILED';end if;
 begin
  perform public.ac_kidflix_impact_command_r5(tenant,territory,actor,'publish_estimates',jsonb_build_object('id',v_job,'version',3,'verificationRef','R5-SECOND-REFERENCE'));
  raise exception 'KI_R5_DUPLICATE_ACCEPTED';
 exception when others then if sqlerrm<>'KI_ESTIMATE_ALREADY_PUBLISHED' then raise;end if;end;
 result:=public.ac_kidflix_impact_command_r5(tenant,territory,actor,'withdraw_estimates',jsonb_build_object('id',v_job,'version',3,'verificationRef','R5-WITHDRAW-REFERENCE'));
 if public.ac_kidflix_public_estimates_v1(release_id) is distinct from before_projection then raise exception 'KI_R5_WITHDRAWAL_FAILED';end if;
 if (select count(*) from public.ac_kidflix_historical_audience where job_id=v_job and active)<>2 then raise exception 'KI_R5_WITHDRAWAL_LOST_LEDGER';end if;
 result:=public.ac_kidflix_impact_command_r5(tenant,territory,actor,'publish_estimates',jsonb_build_object('id',v_job,'version',4,'verificationRef','R5-REPUBLICATION-REF'));
 perform public.ac_kidflix_impact_command_r5(tenant,territory,actor,'reverse',jsonb_build_object('id',v_job,'version',5,'reason','rollback rehearsal'));
 if public.ac_kidflix_public_estimates_v1(release_id) is distinct from before_projection then raise exception 'KI_R5_REVERSAL_FAILED';end if;
 native_after:=public.ac_kidflix_public_engagement_v1(release_id);
 select coalesce(max(total),0) into love_after from public.ac_kidflix_love_totals where record_id=(target->>'id')::uuid;
 if native_before is distinct from native_after or love_before is distinct from love_after then raise exception 'KI_R5_NATIVE_MUTATION';end if;
 raise notice 'KIDFLIX_R5_ESTIMATE_PROJECTION_ROLLBACK_TEST=PASS';
end;
$r5_verify$;
rollback;
