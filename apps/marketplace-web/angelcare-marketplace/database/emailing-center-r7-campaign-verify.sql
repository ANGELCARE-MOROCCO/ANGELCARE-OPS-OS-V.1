-- Rollback-only campaign verification. Never calls a sender or claims live jobs.
BEGIN;
DO $$
DECLARE r jsonb; folder uuid; file_id uuid; member_id uuid; template_id uuid; v_campaign_id uuid; delivery_id uuid; pixel uuid; unsubscribe uuid; addr text:=gen_random_uuid()::text||'@example.invalid';
BEGIN
 r:=public.ac_ec_r7_import('angelcare','r7-verification',gen_random_uuid(),NULL,'campaign-rollback.csv','fr',NULL,NULL,jsonb_build_array(addr,gen_random_uuid()::text||'@example.invalid'));
 file_id:=(r->>'resourceId')::uuid;
 SELECT id INTO member_id FROM public.ac_ec_r7_contacts WHERE email=addr;
 template_id:=public.ac_ec_r7_template('angelcare','r7-verification','Rollback template '||gen_random_uuid()::text,'fr','Test','Rollback fixture');
 v_campaign_id:=public.ac_ec_r7_campaign_prepare('angelcare','r7-verification',NULL,'Rollback campaign',file_id,template_id,now()+interval '1 day');
 BEGIN
  PERFORM public.ac_ec_r7_campaign_action('angelcare','r7-verification',v_campaign_id,'schedule');
  RAISE EXCEPTION 'R7_EXPECTED_CONSENT_REJECTION';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM<>'NO_ELIGIBLE_RECIPIENTS' THEN RAISE; END IF;
 END;
 PERFORM public.ac_ec_r7_consent('angelcare','r7-verification',member_id,'opt_in','Rollback-only fixture',true);
 r:=public.ac_ec_r7_campaign_action('angelcare','r7-verification',v_campaign_id,'schedule');
 IF (r->>'eligible')::int<>1 THEN RAISE EXCEPTION 'R7_AUDIENCE_SNAPSHOT'; END IF;
 SELECT id,tracking_token,unsubscribe_token INTO delivery_id,pixel,unsubscribe FROM public.ac_ec_r7_deliveries WHERE world_id='angelcare' AND campaign_id=v_campaign_id AND contact_id=member_id;
 IF delivery_id IS NULL THEN RAISE EXCEPTION 'R7_NO_DELIVERY'; END IF;
 PERFORM public.ac_ec_r7_campaign_action('angelcare','r7-verification',v_campaign_id,'pause');
 PERFORM public.ac_ec_r7_campaign_action('angelcare','r7-verification',v_campaign_id,'resume');
 UPDATE public.ac_ec_r7_deliveries SET state='provider_accepted' WHERE id=delivery_id;
 PERFORM public.ac_ec_r7_open(pixel); PERFORM public.ac_ec_r7_open(pixel);
 IF (SELECT open_count FROM public.ac_ec_r7_deliveries WHERE id=delivery_id)<>2 THEN RAISE EXCEPTION 'R7_OPEN_COUNTER'; END IF;
 PERFORM public.ac_ec_r7_unsubscribe(unsubscribe);
 PERFORM public.ac_ec_r7_open(pixel);
 IF NOT EXISTS(SELECT 1 FROM public.ac_ec_r7_memberships WHERE world_id='angelcare' AND contact_id=member_id AND marketing_state='opt_out' AND NOT tracking_allowed) OR (SELECT open_count FROM public.ac_ec_r7_deliveries WHERE id=delivery_id)<>2 THEN RAISE EXCEPTION 'R7_SUPPRESSION'; END IF;
 PERFORM public.ac_ec_r7_campaign_action('angelcare','r7-verification',v_campaign_id,'cancel');
 RAISE NOTICE 'R7_CAMPAIGN_AUDIENCE_AND_SUPPRESSION=PASS';
END $$;
ROLLBACK;
SELECT 'R7_CAMPAIGN_VERIFICATION_PASS' AS result;
