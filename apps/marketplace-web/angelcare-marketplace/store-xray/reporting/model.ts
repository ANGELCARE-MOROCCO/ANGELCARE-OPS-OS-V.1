import type {ReportConfig,Layer} from './contract'
import {variation} from './contract'
export type Cell=string|number|null
export type Row=Cell[]
export type Data=Record<string,unknown>
export type Period=Data & {countries:Data[];dispatchCountries:Data[];timeline:Data[];hours:Data[];countryTimeline:Data[];locations:Data[];sessionRegister:Data[];routes:Data[];transitions:Data[];dimensions:Data[];technical:Data;live:Data[]|null}
export type Bundle={config:ReportConfig;at:string;epoch:string|null;current:Period;compare:Period|null;health:Data;retentionVerified:false}
export type Section={headers:string[];rows:Row[];note?:string;map?:Layer|'change'|'atlas';mapPeriod?:'dispatch'|'unknown';chart?:string;flags?:boolean}
export const val=(v:unknown):Cell=>typeof v==='number'&&Number.isFinite(v)?v:typeof v==='string'?v:typeof v==='boolean'?v?'Oui':'Non':null
export const num=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?v:null
export const fmt=(v:Cell|undefined)=>v===null||v===undefined?'N/D':typeof v==='number'?v.toLocaleString('fr-FR'):v
export const code=(v:unknown)=>typeof v==='string'&&/^[A-Z]{2}$/.test(v)?v:'??'
const groups:Record<string,string>={
 africa:'DZ AO BJ BW BF BI CM CV CF TD KM CG CD DJ EG GQ ER SZ ET GA GM GH GN GW CI KE LS LR LY MG MW ML MR MU YT MA MZ NA NE NG RE RW SH ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW EH TF',
 europe:'AL AD AT BY BE BA BG HR CY CZ DK EE FO FI FR DE GI GR GG HU IS IE IM IT JE XK LV LI LT LU MT MD MC ME NL MK NO PL PT RO RU SM RS SK SI ES SJ SE CH UA GB VA AX EU',
 asia:'AF AM AZ BH BD BT BN KH CN GE HK IN ID IR IQ IL JP JO KZ KW KG LA LB MO MY MV MN MM NP KP OM PK PS PH QA SA SG KR LK SY TW TJ TH TL TR TM AE UZ VN YE IO',
 america:'AI AG AR AW BS BB BZ BM BO BQ BR CA KY CL CO CR CU CW DM DO EC SV FK GF GL GD GP GT GY HT HN JM MQ MX MS NI PA PY PE PR BL KN LC MF PM VC SX SR TT TC US UY VE VG VI',
 oceania:'AS AU CK FJ PF GU KI MH FM NR NC NZ NU NF MP PW PG PN WS SB TK TO TV VU WF CC CX HM UM'}
export function region(c:string){return Object.entries(groups).find(([,v])=>v.split(' ').includes(c))?.[0]||'other'}
export const regionNames:Record<string,string>={africa:'Afrique',europe:'Europe',asia:'Asie',america:'Amériques',oceania:'Océanie',other:'Autres / non résolus'}
export const layerNames:Record<Layer,string>={origin:'Documents origine',pages:'Signaux de page',all:'Sessions observées',active:'Présence au relevé (90 s)',intent:'Sessions avec intention explicite',commerce:'Signaux commerciaux',risk:'Signaux de friction / risque'}
const keyByLayer:Record<Layer,string>={origin:'origin',pages:'pages',all:'sessions',active:'active',intent:'intent',commerce:'commerce',risk:'risk'}
export function layerRows(p:Period,l:Layer):Data[]{return l==='active'?(p.live||[]):p.countries}
export function layerAvailable(p:Period,l:Layer){return l==='active'?p.live!==null:l==='origin'||l==='pages'?p.coarse===true:true}
export function layerValue(r:Data,l:Layer){return num(r[keyByLayer[l]])}
export function countryValues(p:Period,l:Layer){const m=new Map<string,number>();for(const r of layerRows(p,l)){const v=layerValue(r,l);if(v!==null)m.set(code(r.code),(m.get(code(r.code))||0)+v)}return m}
const pair=(label:string,v:unknown):Row=>[label,val(v)]
const section=(headers:string[],rows:Row[],note?:string):Section=>({headers,rows,note})
const facts=(rows:Row[],note?:string)=>section(['Indicateur / contrôle','Valeur'],rows,note)
const observed='Population retenue, pas de certification de la rétention. Les sessions distinctes par pays ou intervalle ne sont pas additives.'
const sampled='Échantillon des 10 000 événements retenus les plus récents; sessions et parcours partiels. Libellés d’attribution sensibles et faibles effectifs (<3) masqués.'
const coarse='Origine et signaux: agrégats minute R14 + signaux navigateur R13, minutes complètes uniquement; pays seul supporté. N/D si filtre incompatible.'
const maps=(l:Layer,note?:string):Section=>({headers:[],rows:[],map:l,note})
export function buildSections(bundle:Bundle,flagCodes:string[]):Record<string,Section[]>{
 const {current:c,compare:b,config:q}=bundle
 const selected=countryValues(c,q.population),prior=b?countryValues(b,q.population):new Map<string,number>()
 const total=(p:Period,k:string)=>num(p[k])
 const ratio=(x:number|null,y:number|null)=>x===null||y===null||y===0?null:Number((100*x/y).toFixed(2))
 const metrics=facts([pair('Documents origine',c.origin),pair('Signaux navigateur',c.pages),pair('Sessions distinctes observées',c.sessions),pair('Événements retenus',c.events),pair('Clés visiteurs distinctes',c.visitors),pair('Événements sans session',c.unlinkedEvents)],coarse+' '+observed)
 const period=facts([pair('Début UTC',q.from),pair('Fin exclusive UTC',q.to),pair('Fuseau de regroupement',q.timezone),pair('Granularité',q.granularity),pair('Comparaison',q.comparison),pair('Filtres',Object.entries(q.filters).map(([k,v])=>k+': '+(k==='country'||k==='device'||k==='locale'||k==='event'||k==='intent'?v:'sélection appliquée')).join(' / ')||'Tous')])
 const compare=section(['Population','Actuel','Référence','Var. %'],['origin','pages','sessions','events','commerce','risk'].map(k=>[k,total(c,k),b?total(b,k):null,b?variation(total(c,k),total(b,k))===null?null:Number(variation(total(c,k),total(b,k))!.toFixed(2)):null]),'Comparaison sur périodes explicites; base nulle ou indisponible = N/D.')
 const countryMap=new Map(c.countries.map(r=>[code(r.code),r]))
 const compareCountry=new Map((b?.countries||[]).map(r=>[code(r.code),r]))
 const codes=[...new Set([...flagCodes,...countryMap.keys(),...compareCountry.keys(),'??'])].sort()
 const countryTable:Section={headers:['Pays','Documents','Signaux','Sessions','Commerce','Risques'],rows:[...codes].sort((a,b)=>(selected.get(b)||0)-(selected.get(a)||0)||a.localeCompare(b)).map(k=>{const r=countryMap.get(k);return [k,c.coarse===true?num(r?.origin)||0:null,c.coarse===true?num(r?.pages)||0:null,num(r?.sessions)||0,num(r?.commerce)||0,num(r?.risk)||0]}),flags:true,note:'Codes sans activité inclus; absence de polygone n’exclut pas un territoire. Hors périmètre pays sélectionné: zéro dans la sélection, pas zéro mondial.'}
 const countryCompare:Section={headers:['Pays','Actuel','Référence','Var. %'],rows:codes.map(k=>{const a=layerAvailable(c,q.population)?selected.get(k)||0:null,d=b&&q.population!=='active'&&layerAvailable(b,q.population)?prior.get(k)||0:null;const v=variation(a,d);return [k,a,d,v===null?null:Number(v.toFixed(2))]}).sort((a,b)=>Math.abs(Number(b[1]||0))-Math.abs(Number(a[1]||0))),flags:true,note:'Variation de la couche choisie; pas de comparaison historique de présence live.'}
 const continents=section(['Continent','Documents','Signaux','Sessions-pays*'],Object.keys(regionNames).map(g=>{const rr=c.countries.filter(r=>region(code(r.code))===g);return [regionNames[g],c.coarse===true?rr.reduce((n,r)=>n+(num(r.origin)||0),0):null,c.coarse===true?rr.reduce((n,r)=>n+(num(r.pages)||0),0):null,rr.reduce((n,r)=>n+(num(r.sessions)||0),0)]}),'* Somme des sessions distinctes par pays; non équivalente au total distinct mondial.')
 const timeline=section(['Intervalle','Documents','Signaux','Sessions','Événements'],c.timeline.map(r=>[val(r.bucket),val(r.origin),val(r.pages),val(r.sessions),val(r.events)]),observed)
 function trend(k:string,label:string){return {...section(['Intervalle',label],c.timeline.map(r=>[val(r.bucket),val(r[k])]),observed),chart:k}}
 const coverage=facts([pair('Première observation',c.firstObserved),pair('Dernière observation',c.lastObserved),pair('Pays actifs',c.countries.filter(r=>code(r.code)!=='??'&&((num(r.events)||0)+(num(r.origin)||0)+(num(r.pages)||0)>0)).length),pair('Cellules ville/région ≥3 sessions',c.geoCellsTotal),pair('Cellules restituées',c.locations.length),pair('Rétention certifiée',false)])
 const quality=facts([pair('Instant de relevé',bundle.at),pair('Mode agrégat actuel',bundle.health.summaryMode),pair('Époque R14',bundle.epoch),pair('Dernier événement',bundle.health.lastEventAt),pair('Dernier signal de page',bundle.health.lastPageSignalAt),pair('Événements 24h (santé globale)',bundle.health.events24h)],'Santé globale actuelle, pas historique et pas filtrée.')
 const sample=facts([pair('Événements échantillonnés',c.sampleEvents),pair('Sessions échantillonnées',c.sampleSessions),pair('Première ligne',c.sampleFirst),pair('Dernière ligne',c.sampleLast),pair('Part événements %',ratio(num(c.sampleEvents),num(c.events))),pair('Troncature',Number(c.sampleEvents)<Number(c.events))],sampled)
 const unknown=facts([pair('Documents non résolus',c.coarse===true?num(countryMap.get('??')?.origin)||0:null),pair('Signaux non résolus',c.coarse===true?num(countryMap.get('??')?.pages)||0:null),pair('Sessions-pays non résolues',num(countryMap.get('??')?.sessions)||0)],'Non résolu = code absent ou invalide; aucune position imputée.')
 const cities=section(['Pays','Région','Ville','Sessions','Événements'],c.locations.map(r=>[code(r.code),val(r.region),val(r.city),val(r.sessions),val(r.events)]),'Seuil de confidentialité ≥3 sessions distinctes; maximum 800 cellules, pas de GPS exporté.')
 const ct:Section={headers:['Pays','Jour','Sessions','Événements'],rows:c.countryTimeline.map(r=>[code(r.code),val(r.bucket),val(r.sessions),val(r.events)]),flags:true,note:observed}
 const dim=(k:string,label:string)=>section([label,'Événements / occurrences'],c.dimensions.filter(r=>r.dimension===k).map(r=>[val(r.label),val(r.n)]),sampled)
 const group=(k:string,re:RegExp)=>section(['Signal','Occurrences'],c.dimensions.filter(r=>r.dimension===k&&re.test(String(r.label))).map(r=>[val(r.label),val(r.n)]),sampled)
 const route=(re?:RegExp)=>section(['Route normalisée','Événements','Sessions','Risques'],c.routes.filter(r=>!re||re.test(String(r.route))).map(r=>[val(r.route),val(r.events),val(r.sessions),val(r.risk)]),sampled+' Segments dynamiques masqués.')
 const sessionTable=section(['Dossier local','Pays','Appareil','Début UTC','Fin UTC','Pages','Durée s'],c.sessionRegister.map(r=>[val(r.dossier),code(r.country),val(r.device),val(r.first_at),val(r.last_at),val(r.views),val(r.duration_seconds)]),sampled+' Numéro local non réutilisable; aucun identifiant brut.')
 const live=facts([pair('Sessions actives (index R14, 90 s)',c.live===null?null:c.live.reduce((n,r)=>n+(num(r.active)||0),0)),pair('Instant',bundle.at)],'Présence actuelle indépendante de la période; pays seul supporté.')
 const tech=(labels:[string,string][])=>facts(labels.map(([label,k])=>pair(label,c.technical[k])),sampled)
 const manual=section(['UTC','Observation / preuve','Action / suite'],[],'À compléter après contrôle réel; aucune certification automatique.')
 const hourMap=new Map(c.hours.map(r=>[String(r.bucket).slice(0,13),r]))
 const start=new Date(q.from);start.setUTCHours(0,0,0,0)
 const hourRows=Array.from({length:24},(_,i)=>{const x=new Date(+start+i*3600000),r=hourMap.get(x.toISOString().slice(0,13)),inside=+x>=Date.parse(q.from)&&+x+3600000<=Date.parse(q.to);return [String(i).padStart(2,'0')+'h',inside&&c.coarse===true?num(r?.origin)||0:null,inside&&c.coarse===true?num(r?.pages)||0:null,inside?num(r?.sessions)||0:null,inside?num(r?.events)||0:null]})
 const hourly=section(['UTC','Documents','Signaux','Sessions','Événements'],hourRows,'Premier jour UTC de la sélection; heures partielles ou hors période = N/D. Carte et classement limités au même jour.')
 const dispatchMap:Section={...maps(q.population==='active'?'all':q.population,'Carte du premier jour UTC (intersection avec la sélection); présence live non historique.'),mapPeriod:'dispatch'}
 const dispatchTable:Section={headers:['Pays','Documents','Signaux','Sessions'],rows:c.dispatchCountries.map(r=>[code(r.code),val(r.origin),val(r.pages),val(r.sessions)]),flags:true,note:'Premier jour UTC de la sélection.'}
 const dailyCol=(i:number,label:string)=>section(['UTC',label],hourRows.map(r=>[r[0],r[i]]),hourly.note)
 const peaks=section(['UTC','Documents','Signaux','Sessions'],[...hourRows].filter(r=>r[3]!==null).sort((a,b)=>Number(b[3])-Number(a[3])).slice(0,6).map(r=>r.slice(0,4)),'Classés selon les sessions du premier jour; non additifs.')
 const exact=facts([pair('Sessions distinctes',c.sessions),pair('Clés visiteurs distinctes',c.visitors),pair('Sessions avec compte connu',c.known),pair('Autres sessions',Number(c.sessions)-Number(c.known))],observed+' Clés techniques ≠ personnes uniques.')
 const limits=facts([pair('Rétention vérifiée',false),pair('Agrégats origin / pages applicables',c.coarse),pair('Début minute complète',c.minuteFrom),pair('Fin minute exclusive',c.minuteTo),pair('Seuil villes',c.locationThreshold),pair('Échantillon limité',10000)],coarse)
 const geoMap:Section={headers:[],rows:[],map:'atlas',note:'Atlas des cinq continents; la région est une vue cartographique, pas un filtre de population.'}
 const changeMap:Section={headers:[],rows:[],map:'change',note:'Hausse / baisse versus période de référence; N/D si comparaison absente ou présence live.'}
 const engagement=facts([pair('Sessions dans l’échantillon',c.sampleSessions),pair('Durée moyenne observée (s)',c.sessionRegister.length?Math.round(c.sessionRegister.reduce((n,r)=>n+(num(r.duration_seconds)||0),0)/c.sessionRegister.length):null),pair('Pages observées',c.sessionRegister.reduce((n,r)=>n+(num(r.views)||0),0))],sampled+' Durée = écart des événements retenus, non durée réelle intégrale.')
 return {
 '01':[period,maps(q.population),metrics,continents,countryTable,{...timeline,chart:'sessions'},compare,coverage,quality],
 '02':[maps(q.population),geoMap,countryTable,countryTable,facts([pair('Cellules publiables',c.geoCellsTotal),pair('Cellules exportées',c.locations.length)],'Cellules agrégées ville/région; pas de coordonnées individuelles.'),cities,countryCompare,unknown,coverage],
 '03':[facts([pair('Jour UTC',start.toISOString().slice(0,10)),pair('Périmètre carte',q.from+' / '+q.to)],hourly.note),hourly,dispatchMap,dailyCol(1,'Documents'),dailyCol(2,'Signaux'),dailyCol(3,'Sessions'),dispatchTable,peaks,manual],
 '04':[period,timeline,trend('origin','Documents'),trend('sessions','Sessions'),changeMap,ct,compare,section(['Intervalle','Sessions','Événements'],c.timeline.map(r=>[val(r.bucket),val(r.sessions),val(r.events)]),'Série observée, pas de saisonnalité prédite.'),limits],
 '05':[sample,maps('all'),sessionTable,exact,exact,live,section(['Type','Libellé','Occurrences'],c.dimensions.filter(r=>['device','browser'].includes(String(r.dimension))).map(r=>[val(r.dimension),val(r.label),val(r.n)]),sampled),engagement,sample],
 '06':[period,maps('all','Carte des sessions correspondant aux filtres d’acquisition; pas une population publicitaire externe.'),section(['Dimension','Libellé','Occurrences'],c.dimensions.filter(r=>['source','medium'].includes(String(r.dimension))).map(r=>[val(r.dimension),val(r.label),val(r.n)]),sampled),dim('referrer','Domaine'),dim('campaign','Campagne'),dim('first_touch','Source initiale'),dim('last_touch','Dernière source'),dim('entry','Route d’entrée'),facts([pair('Source non renseignée',c.dimensions.find(r=>r.dimension==='source'&&r.label==='Non renseigné')?.n),pair('Événements échantillonnés',c.sampleEvents)],sampled)],
 '07':[maps('all'),route(),section(['Type','Route','Occurrences'],c.dimensions.filter(r=>['entry','last_route'].includes(String(r.dimension))).map(r=>[val(r.dimension),val(r.label),val(r.n)]),sampled+' Dernière route observée ≠ abandon.'),section(['Depuis','Vers','Transitions'],c.transitions.map(r=>[val(r.from),val(r.to),val(r.n)]),sampled),route(/product|produit|catalog/),route(/service|booking/),route(/academy|course|b2b|solutions/),group('event',/search|click|form_/),engagement],
 '08':[maps('commerce'),dim('intent','Intention'),group('business',/^(cart|checkout)\./),group('business',/^order\./),group('business',/^(booking|quote|contact)\./),group('business',/^demo\./),{headers:['Pays','Signaux commerciaux'],rows:c.countries.map(r=>[code(r.code),val(r.commerce)]),flags:true,note:'Événements commerciaux retenus, pas commandes uniques.'},dim('commerce_source','Source'),facts([pair('Signaux commerciaux retenus',c.commerce),pair('Revenu financier validé',null),pair('Commandes uniques validées',null)],'Télémétrie ≠ ventes, paiements ni chiffre d’affaires certifiés.')],
 '09':[maps('risk'),tech([['Erreurs JavaScript','js']]),tech([['Échecs API','api']]),tech([['Ressources indisponibles','resource']]),tech([['Clics sans effet','dead'],['Clics répétés','rage']]),tech([['Formulaires invalides','invalid']]),tech([['LCP moyen ms','lcpAvg'],['Mesures LCP','lcpN'],['INP moyen ms','inpAvg'],['Mesures INP','inpN'],['API moyenne ms','apiAvg'],['Mesures API','apiN']]),section(['Dimension','Route / appareil','Risques'],[...c.routes.filter(r=>Number(r.risk)>0).map(r=>['Route',val(r.route),val(r.risk)]),...c.dimensions.filter(r=>r.dimension==='risk_device').map(r=>['Appareil',val(r.label),val(r.n)])],sampled),manual],
 '10':[facts([['Origine','ac_xray_r14_pages/origin'],['Navigateur','R13 + R14/browser'],['Sessions','Événements retenus R6/R17'],['Présence','Index sessions R14'],['Santé','angelcare_xray_health_r14']]),coverage,metrics,{...maps(q.population,'Non résolus: total hors polygones, indiqué séparément; aucune localisation fictive.'),mapPeriod:'unknown'},limits,quality,sample,unknown,manual]
 }
}
