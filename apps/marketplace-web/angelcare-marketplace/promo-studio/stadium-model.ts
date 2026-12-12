import type {Asset,Entry} from './model'
export const MODES=['classic','static','continuous','focus','variable','flash','express','alternating'] as const
export const PRESETS=['none','pulse','light-sweep','neon','spotlight','reveal','zoom','gold','breathing','progressive','diagonal','double-pulse','glow','entrance','cinematic','sparkle'] as const
export const TRIGGERS=['entry','center','exit'] as const
export type Effect={preset:typeof PRESETS[number];trigger:typeof TRIGGERS[number];speed:number;href:string;duration:number}
export type Insert={id:string;asset:Asset;lane:number;after:string;every:number;starts:string|null;ends:string|null;width:number;effect:Effect}
export type Motion={mode:typeof MODES[number];direction:'rtl'|'ltr';speed:number;items:Record<string,Effect>;inserts:Insert[]}
export const defaultEffect=():Effect=>({preset:'none',trigger:'center',speed:1,href:'',duration:900})
export const defaultMotion=():Motion=>({mode:'classic',direction:'rtl',speed:60,items:{},inserts:[]})
export const moving=(m?:Motion|null)=>!!m&&m.mode!=='classic'&&m.mode!=='static'
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x)
const range=(x:unknown,a:number,b:number):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b
export function destination(x:unknown):x is string {if(typeof x!=='string'||x.length>1000||/[\\\u0000-\u0020\u007f]/.test(x))return false;if(!x)return true;if(/^\/(?!\/)/.test(x))return true;try{const u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password}catch{return false}}
const date=(x:unknown):x is string|null=>x===null||typeof x==='string'&&/Z$/.test(x)&&Number.isFinite(Date.parse(x))
function effect(x:unknown):x is Effect{return obj(x)&&PRESETS.includes(x.preset as Effect['preset'])&&TRIGGERS.includes(x.trigger as Effect['trigger'])&&range(x.speed,.25,2)&&range(x.duration,350,3000)&&destination(x.href)}
export function validMotion(x:unknown,e:Pick<Entry,'slot'|'cards'>):x is Motion{
 if(!obj(x)||e.slot==='logo'||!MODES.includes(x.mode as Motion['mode'])||!['rtl','ltr'].includes(String(x.direction))||!range(x.speed,10,240)||!obj(x.items)||!Array.isArray(x.inserts)||x.inserts.length>12)return false
 const ids=new Set(e.cards.flat().map(a=>a.id)),seen=new Set<string>()
 if(Object.entries(x.items).some(([id,v])=>!ids.has(id)||!effect(v)))return false
 return x.inserts.every(v=>{if(!obj(v)||typeof v.id!=='string'||!uuid.test(v.id)||seen.has(v.id)||!obj(v.asset)||typeof v.asset.id!=='string'||!uuid.test(v.asset.id)||!Number.isInteger(v.lane)||!range(v.lane,0,e.cards.length-1)||typeof v.after!=='string'||v.after!==''&&!e.cards[v.lane]?.some(a=>a.id===v.after)||!Number.isInteger(v.every)||!range(v.every,0,12)||v.after!==''&&v.every!==0||!date(v.starts)||!date(v.ends)||v.starts&&v.ends&&Date.parse(v.starts)>=Date.parse(v.ends)||!range(v.width,.25,1)||!effect(v.effect))return false;seen.add(v.id);return true})
}
export function repairMotion(m:Motion|null|undefined,cards:Asset[][]):Motion|null{if(!m)return null;const ids=new Set(cards.flat().map(a=>a.id));return {...m,items:Object.fromEntries(Object.entries(m.items).filter(([id])=>ids.has(id))),inserts:m.inserts.filter(x=>cards[x.lane]?.length&&(!x.after||cards[x.lane].some(a=>a.id===x.after)))}}
export function insertActive(i:Insert,now:number){return (!i.starts||Date.parse(i.starts)<=now)&&(!i.ends||Date.parse(i.ends)>now)}
export type Segment={key:string;asset:Asset;effect:Effect;width:number}
export function sequence(cards:Asset[],m:Motion,lane:number,now:number):Segment[]{const result:Segment[]=[];const inserts=m.inserts.filter(i=>i.lane===lane&&insertActive(i,now));cards.forEach((a,n)=>{result.push({key:'asset:'+a.id+':'+n,asset:a,effect:m.items[a.id]||defaultEffect(),width:1});for(const i of inserts){if(i.after===a.id||!i.after&&(i.every?(n+1)%i.every===0:n===cards.length-1))result.push({key:'insert:'+i.id+':'+n,asset:i.asset,effect:i.effect,width:i.width})}});return result}
export const wrap=(x:number,n:number)=>n>0?((x%n)+n)%n:0
export function locate(widths:number[],x:number){let p=0;for(let i=0;i<widths.length;i++){if(x<p+widths[i])return {index:i,start:p};p+=widths[i]}return {index:0,start:0}}
export function direction(m:Motion,lane:number,placement=0){return m.mode==='alternating'&&(lane+placement)%2===1?(m.direction==='rtl'?'ltr':'rtl'):m.direction}

/** Only emit whitelisted values. Media URLs and titles are resolved by the native repository. */
export function canonicalMotion(m:Motion,resolve:(id:string)=>Asset):Motion{
 const effect=(v:Effect):Effect=>({preset:v.preset,trigger:v.trigger,speed:v.speed,href:v.href,duration:v.duration})
 return {mode:m.mode,direction:m.direction,speed:m.speed,items:Object.fromEntries(Object.entries(m.items).map(([id,v])=>[id,effect(v)])),inserts:m.inserts.map(i=>({id:i.id,asset:resolve(i.asset.id),lane:i.lane,after:i.after,every:i.every,starts:i.starts,ends:i.ends,width:i.width,effect:effect(i.effect)}))}
}
/** True when a periodic marker is crossed, including a wrap in either direction. */
export function crossed(from:number,to:number,marker:number,total:number){if(total<=0||from===to)return false;return to>from?Math.floor((to-marker)/total)>Math.floor((from-marker)/total):Math.ceil((to-marker)/total)<Math.ceil((from-marker)/total)}
