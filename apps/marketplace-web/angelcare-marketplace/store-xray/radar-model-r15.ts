import type {XraySession,XraySummary} from './types'
export type RadarLayer='origin'|'pages'|'all'|'active'|'intent'|'commerce'|'risk'
export type RadarDisplay='countries'|'clusters'|'points'|'heat'
export type Category='presence'|'intent'|'commerce'|'risk'
export type Palette='blue'|'mint'|'violet'
export type CountryCount={code:string;count:number}
export const layerLabel:Record<RadarLayer,string>={origin:'Documents · origine',pages:'Signaux de page',all:'Sessions',active:'Présence live',intent:'Haute intention',commerce:'Commerce',risk:'Friction / risques'}
export const radarColors={presence:'#2787df',intent:'#9a5cda',commerce:'#19ae86',risk:'#ee6276'}
export const palettes={blue:'#237bc0',mint:'#169c75',violet:'#915cd0'}
export const countryCodes=new Set('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CP CR CU CV CW CX CY CZ DE DG DJ DK DM DO DZ EC EE EG EH ER ES ET EU FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU IC ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PC PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM UN US UY UZ VA VC VE VG VI VN VU WF WS XK XX YE YT ZA ZM ZW'.split(' ').filter(c=>c!=='XX'&&c!=='ZZ'))
export function countryCode(value?:string|null){const c=value?.toUpperCase()||'';return countryCodes.has(c)?c:'??'}
const names=new Intl.DisplayNames(['fr'],{type:'region'})
export function countryName(value?:string|null){if(value==='all')return 'Monde';const c=countryCode(value);if(c==='??')return 'Non résolu';try{return names.of(c)||c}catch{return c}}
export function flagPath(value?:string|null){const c=countryCode(value);return c==='??'?null:'/angelcare-marketplace/visitor-country/flags/'+c.toLowerCase()+'.svg'}
export function radarCategory(s:XraySession):Category{if(s.errors+s.apiFailures+s.resourceErrors>0||s.scores.friction.value>=30)return 'risk';if(s.orders+s.checkoutsCompleted+s.bookingsConfirmed>0||['cart','checkout','booking','order'].includes(s.intent))return 'commerce';if(s.scores.intent.value>=70)return 'intent';return 'presence'}
export function matchLayer(s:XraySession,layer:RadarLayer){return layer==='all'||(layer==='active'?s.active:radarCategory(s)===layer)}
export function isAggregate(layer:RadarLayer){return layer==='origin'||layer==='pages'}
export function radarCountries(snapshot:XraySummary,layer:RadarLayer):{rows:CountryCount[];source:string;available:boolean}{
 let rows:CountryCount[]|undefined;let source='Détail des sessions · échantillon'
 if(layer==='origin'){rows=snapshot.health?.originCountries?.map(x=>({code:x.code,count:x.signals}));source='R14 · requêtes à l’origine'}
 else if(layer==='pages'){rows=snapshot.health?.pageCountries?.map(x=>({code:x.code,count:x.signals}));source='R13/R14 · signaux de page'}
 else if(layer==='all'&&snapshot.health?.countries){rows=snapshot.health.countries.map(x=>({code:x.code,count:x.sessions}));source='R14 · sessions agrégées'}
 else {const m=new Map<string,number>();for(const s of snapshot.sessionsLive){if(!matchLayer(s,layer))continue;const c=countryCode(s.network.countryCode);m.set(c,(m.get(c)||0)+1)}rows=[...m].map(([code,count])=>({code,count}))}
 const m=new Map<string,number>();for(const x of rows||[]){if(!Number.isFinite(x.count)||x.count<=0)continue;const c=countryCode(x.code);m.set(c,(m.get(c)||0)+x.count)}
 return {rows:[...m].map(([code,count])=>({code,count})).sort((a,b)=>b.count-a.count),source,available:rows!==undefined}
}
export function coordinates(s:XraySession):[number,number]|null{const rawLat=s.network.latitude,rawLng=s.network.longitude;return typeof rawLat==='number'&&typeof rawLng==='number'&&Number.isFinite(rawLat)&&Number.isFinite(rawLng)&&Math.abs(rawLat)<=90&&Math.abs(rawLng)<=180&&!(rawLat === 0 && rawLng === 0)?[rawLat,rawLng]:null}
export function density(count:number,max:number){return count>0?0.16+0.84*Math.log1p(count)/Math.log1p(Math.max(1,max)):0}
