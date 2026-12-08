import {REPORTS} from './catalog'
export const DAY=86400000
export const LAYERS=['origin','pages','all','active','intent','commerce','risk'] as const
export const MAPS=['world','africa','europe','asia','america','oceania','country','change'] as const
export const FILTERS=['country','device','route','source','campaign','intent','locale','event'] as const
export type Layer=typeof LAYERS[number]
export type MapMode=typeof MAPS[number]
export type ReportConfig={from:string;to:string;timezone:string;granularity:string;filters:Record<string,string>;comparison:string;compareFrom:string|null;compareTo:string|null;report:string;mode:string;format:string;map:MapMode;population:Layer;paper:'A4'|'A3';download:boolean}
const allowed=new Set(['from','to','timezone','granularity','comparison','report','mode','format','map','population','paper','download',...FILTERS])
export function parseReport(q:URLSearchParams,now=Date.now()):ReportConfig{
 for(const k of q.keys())if(!allowed.has(k)||q.getAll(k).length!==1)throw Error('INVALID_PARAMETER')
 const end=Math.floor(now/60000)*60000
 const iso=(v:string)=>{if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(v)||!Number.isFinite(Date.parse(v)))throw Error('INVALID_DATE');return new Date(v).toISOString()}
 const from=iso(q.get('from')||new Date(end-7*DAY).toISOString()),to=iso(q.get('to')||new Date(end).toISOString()),a=Date.parse(from),b=Date.parse(to)
 if(b<=a||b>now||b-a>367*DAY)throw Error('INVALID_RANGE')
 const timezone=q.get('timezone')||'UTC';if(timezone.length>80)throw Error('INVALID_ZONE');new Intl.DateTimeFormat('fr',{timeZone:timezone}).format(0)
 const granularity=q.get('granularity')||'day',comparison=q.get('comparison')||'previous',report=q.get('report')||'01',mode=q.get('mode')||'flash',format=q.get('format')||'html',map=q.get('map')||'world',population=q.get('population')||'all',paper=q.get('paper')||'A4'
 if(!['hour','day','week','month'].includes(granularity)||granularity==='hour'&&b-a>31*DAY||!['none','previous','year'].includes(comparison)||!REPORTS.some(r=>r.id===report)||!['flash','detail','country','pack','atlas'].includes(mode)||!['html','pdf','zip','csv'].includes(format)||!MAPS.includes(map as MapMode)||!LAYERS.includes(population as Layer)||!['A4','A3'].includes(paper)||paper==='A3'&&mode!=='atlas')throw Error('INVALID_REPORT')
 const filters:Record<string,string>={}
 for(const k of FILTERS){const v=(q.get(k)||'').trim();if(!v||v==='all')continue;if(v.length>(k==='route'?240:80)||/[\x00-\x1f]/.test(v))throw Error('INVALID_FILTER');filters[k]=v}
 if(filters.intent&&!['browse','product','service','course','booking','cart','checkout','order','quote','contact','demo','search','support'].includes(filters.intent)||filters.country&&!/^(?:[A-Z]{2}|\?\?)$/.test(filters.country)||filters.locale&&!/^(fr|en|ar)$/.test(filters.locale)||filters.device&&!['desktop','mobile','tablet','unknown'].includes(filters.device)||filters.event&&!/^[a-z_]{1,40}$/.test(filters.event))throw Error('INVALID_FILTER')
 if((mode==='country'||map==='country')&&(!filters.country||filters.country==='??'))throw Error('COUNTRY_REQUIRED')
 if(population==='active'&&comparison!=='none'&&map==='change')throw Error('LIVE_COMPARISON_UNAVAILABLE')
 if(map==='change'&&comparison==='none')throw Error('COMPARISON_REQUIRED')
 function prior(ms:number){const d=new Date(ms),day=d.getUTCDate();d.setUTCDate(1);d.setUTCFullYear(d.getUTCFullYear()-1);d.setUTCDate(Math.min(day,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()));return d.toISOString()}
 const compareFrom=comparison==='previous'?new Date(a-(b-a)).toISOString():comparison==='year'?prior(a):null,compareTo=comparison==='previous'?from:comparison==='year'?prior(b):null
 return {from,to,timezone,granularity,filters,comparison,compareFrom,compareTo,report,mode,format,map:mode==='country'&&map==='world'?'country':map as MapMode,population:population as Layer,paper:paper as 'A4'|'A3',download:q.get('download')==='1'}
}
export function variation(a:number|null,b:number|null){return a===null||b===null||b===0?null:100*(a-b)/b}
export function csvText(rows:(string|number|null)[][]){return '\uFEFF'+rows.map(row=>row.map(v=>{let s=String(v??'');if(/^\s*[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}).join(';')).join('\r\n')}
