"use client";
import {bdCall} from "./client";
import type {BDRuleScope,BDRuleFilter,BDRulePage,BDRuleGroup,BDRuleSelector,BDRuleResult} from "./rules";
import type {BDCounterMode} from "../../bd-network/counter";
export const readBDRules=(_scope:BDRuleScope,filter:BDRuleFilter,page:number,size:number)=>bdCall<BDRulePage>("rules",{filter,page,size});
export const startBDRules=(_scope:BDRuleScope,request:string,groups:BDRuleGroup[])=>bdCall<BDRuleResult>("start",{request,groups},true);
export const stopBDRules=(_scope:BDRuleScope,request:string,selector:BDRuleSelector)=>bdCall<BDRuleResult>("stop",{request,selector},true);
export const readBDCounter=(_scope:BDRuleScope)=>bdCall<BDCounterMode>("counter");
export const publishBDCounter=(_scope:BDRuleScope,mode:BDCounterMode)=>bdCall<BDCounterMode>("counter",{mode},true);
