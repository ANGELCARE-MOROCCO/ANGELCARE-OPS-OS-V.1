"use server";
import {requireMarketplaceApiContext} from "@/angelcare-marketplace/auth/context";
import {canPromo} from "@/angelcare-marketplace/promo-studio/access";
import {createServiceClient} from "@/lib/supabase/server";
import type {BDRuleScope,BDRuleFilter,BDRulePage,BDRuleGroup,BDRuleSelector,BDRuleResult} from "@/angelcare-marketplace/bd-network/rules";
async function authority(){const a=await requireMarketplaceApiContext("marketplace.admin.access");if(!canPromo(a))throw Error("Accès BD Network non autorisé.");return {actor:a.actor.id,db:await createServiceClient()};}
export async function readBDRules(scope:BDRuleScope,filter:BDRuleFilter,page:number,size:number):Promise<BDRulePage>{
 const {db}=await authority();const r=await db.rpc("ac_bd_rule_read_r1",{p_scope:scope,p_filter:filter,p_page:page,p_size:size});
 if(r.error||!r.data)throw Error(r.error?.message||"BD_RULE_MONITOR_UNAVAILABLE");return r.data as BDRulePage;
}
export async function startBDRules(scope:BDRuleScope,request:string,groups:BDRuleGroup[]):Promise<BDRuleResult>{
 const {db,actor}=await authority();const r=await db.rpc("ac_bd_rule_command_r1",{p_actor:actor,p_scope:scope,p_request:request,p_operation:"start",p_payload:{groups}});
 if(r.error||!r.data)throw Error(r.error?.message||"BD_RULE_START_FAILED");return r.data as BDRuleResult;
}
export async function stopBDRules(scope:BDRuleScope,request:string,selector:BDRuleSelector):Promise<BDRuleResult>{
 const {db,actor}=await authority();const r=await db.rpc("ac_bd_rule_command_r1",{p_actor:actor,p_scope:scope,p_request:request,p_operation:"stop",p_payload:{selector}});
 if(r.error||!r.data)throw Error(r.error?.message||"BD_RULE_STOP_FAILED");return r.data as BDRuleResult;
}
