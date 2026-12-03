// Arithmetic estimate projection; never a measurement or mutation of native counters.
export type EngagementProjection={views:number|null;clicks:number|null;estimatedViews:number;estimatedLikes:number};
const nonnegative=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
const native=(v:unknown):number|null=>nonnegative(v)&&v>=5?v:null;
export function readEngagement(raw:unknown):EngagementProjection|null{
 if(!raw||typeof raw!=="object")return null;
 const d=raw as Record<string,unknown>;
 if(d.available!==true||d.threshold!==5||(d.views!==null&&native(d.views)===null))return null;
 const e=d.estimates&&typeof d.estimates==="object"?d.estimates as Record<string,unknown>:null;
 const valid=e?.basis==="allocated_estimates_not_measured"&&nonnegative(e.estimatedViews)&&nonnegative(e.estimatedLikes);
 return {views:native(d.views),clicks:native(d.clicks),estimatedViews:valid?Number(e!.estimatedViews):0,estimatedLikes:valid?Number(e!.estimatedLikes):0};
}
export function composeEstimatedTotal(measured:number|null,allocated:number,allowSuppressed=false){
 if(!nonnegative(allocated)||allocated===0)return {total:measured,estimated:false};
 if(measured===null&&!allowSuppressed)return {total:null,estimated:false};
 const total=(measured??0)+allocated;
 return Number.isSafeInteger(total)?{total,estimated:true}:{total:null,estimated:false};
}
