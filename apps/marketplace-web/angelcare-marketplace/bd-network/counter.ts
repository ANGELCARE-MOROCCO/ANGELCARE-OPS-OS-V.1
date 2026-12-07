export const BD_COUNTER_PRESETS=[
 {id:"odometer",label:"Odometer Animation",description:"Rouleaux verticaux · chiffres modifiés"},
 {id:"count-up",label:"Count-Up Animation",description:"Progression numérique rapide"},
 {id:"staggered-roll",label:"Staggered Digit Roll",description:"Stabilisation progressive de gauche à droite"},
 {id:"slot-machine",label:"Slot Machine Counter",description:"Rouleaux indépendants · arrêt successif"},
 {id:"ease-out",label:"Ease-Out Counter",description:"Montée rapide · décélération progressive"}
] as const;
export type BDCounterMode=typeof BD_COUNTER_PRESETS[number]["id"]|"none";
export type BDCounterScope="catalogue";
export type BDCounterConfig={catalogue:BDCounterMode};
export const defaultCounters=():BDCounterConfig=>({catalogue:"none"});
export const validCounterMode=(v:unknown):v is BDCounterMode=>v==="none"||BD_COUNTER_PRESETS.some(p=>p.id===v);
export const numericReference=(v:string)=>/^[0-9]{1,64}$/.test(v);
// BigInt throughout: never convert a BD reference to a floating-point number.
export function interpolateCounter(from:string,to:string,progress:number,mode:"count-up"|"ease-out"):string{
 if(!numericReference(from)||!numericReference(to)||progress>=1)return to;
 if(!Number.isFinite(progress)||progress<=0)return from;
 const p=Math.max(0,Math.min(1,progress)),e=mode==="ease-out"?1-(1-p)**3:1-(1-p)**1.35;
 const units=BigInt(Math.floor(e*1000000)),a=BigInt(from),b=BigInt(to);
 return (a+(b-a)*units/BigInt(1000000)).toString().padStart(to.length,"0");
}
export type Reel={digits:string[];duration:number;steps:number};
export function counterReels(from:string,to:string,mode:"odometer"|"staggered-roll"|"slot-machine"):Reel[]{
 if(!numericReference(from)||!numericReference(to))return [];
 const start=from.padStart(to.length,"0").slice(-to.length),last=Math.max(1,to.length-1);
 return [...to].map((d,i)=>{
  const a=Number(start[i]),b=Number(d),delta=(b-a+10)%10;
  const steps=mode==="slot-machine"?10*(1+(i%3))+delta:delta===0?0:mode==="staggered-roll"?10+delta:delta;
  const duration=mode==="odometer"?950:mode==="staggered-roll"?900+Math.round(950*i/last):1050+Math.round(900*i/last);
  return {digits:Array.from({length:steps+1},(_,j)=>String((a+j)%10)),duration,steps};
 });
}
