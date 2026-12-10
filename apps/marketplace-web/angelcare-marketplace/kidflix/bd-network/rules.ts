import type {BDKey,BDKind} from "./registry-contract";
export type BDRuleScope="catalogue";
export type BDRuleState="unconfigured"|"running"|"waiting_reference"|"waiting_entity"|"waiting_positive_base"|"stopped"|"expired"|"limit";
export type BDRuleFilter={kind:BDKind|"all";category:string;state:BDRuleState|"all";q:string};
export type BDRuleSelector={type:"keys";keys:BDKey[]}|({type:"filter"}&BDRuleFilter);
export type BDRuleFormula={mode:"fixed"|"percent";amount:string;frequency:number;duration:"7d"|"1m"|"1y"|"custom"|"manual";ends_at:string|null};
export type BDRuleGroup=BDRuleFormula&{selector:BDRuleSelector};
export type BDRuleRow={kind:BDKind;entity_id:string;title:string;category:string;seller:string;published:boolean;reference:string|null;state:BDRuleState;mode:BDRuleFormula["mode"]|null;amount:string|null;daily_frequency:number|null;started_at:string|null;ends_at:string|null;finished_at:string|null;next_due:string|null;applied:number;missed:number;initial_reference:string|null;last_before:string|null;last_after:string|null;last_at:string|null;batch_id:string|null};
export type BDRulePage={rows:BDRuleRow[];total:number;kpis:{total:number;running:number;waiting:number;stopped:number;applied:number;missed:number};categories:string[];health:{last_tick:string|null;last_changed:number;last_waiting:number;healthy:boolean;last_error?:string|null};server_now:string};
export type BDRuleResult={started?:number;stopped?:number;processed?:number;changed?:number;waiting?:number;at?:string};
export const defaultFilter=():BDRuleFilter=>({kind:"all",category:"all",state:"all",q:""});
export const defaultFormula=():BDRuleFormula=>({mode:"percent",amount:"5",frequency:1,duration:"7d",ends_at:null});
export const isActiveRule=(s:BDRuleState)=>s==="running"||s.startsWith("waiting_");
export const validFormula=(f:BDRuleFormula)=>/^[0-9]{1,64}(\.[0-9]{1,12})?$/.test(f.amount)&&/[1-9]/.test(f.amount)&& (f.mode==="percent"||/^[0-9]+$/.test(f.amount))&&Number.isInteger(f.frequency)&&f.frequency>=1&&f.frequency<=1440&&(f.duration!=="custom"||(!!f.ends_at&&Number.isFinite(Date.parse(f.ends_at))));
export function formulaLabel(f:Pick<BDRuleFormula,"mode"|"amount"|"frequency">){return "+"+f.amount+(f.mode==="percent"?"%":"")+" · "+f.frequency+"/24 h";}
export function durationLabel(d:BDRuleFormula["duration"]){return {"7d":"7 jours","1m":"1 mois","1y":"1 an","custom":"Date précise","manual":"Jusqu’à arrêt"}[d];}
export function ruleProgress(r:Pick<BDRuleRow,"started_at"|"ends_at">&{finished_at?:string|null},now:string){if(!r.started_at||!r.ends_at)return null;const a=Date.parse(r.started_at),b=Date.parse(r.ends_at),t=Date.parse(r.finished_at||now);return b>a?Math.max(0,Math.min(100,Math.floor(100*(t-a)/(b-a)))):null;}
