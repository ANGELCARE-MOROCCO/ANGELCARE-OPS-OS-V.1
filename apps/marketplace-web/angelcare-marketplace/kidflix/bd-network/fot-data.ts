import {kinds} from './registry-contract'
import {BD_PRESETS,BD_MOTIONS} from '../../bd-network/visual'
import {BD_COUNTER_PRESETS} from '../../bd-network/counter'
export type Row=(string|number)[]
export type RecordData=Record<string,unknown>
export type Snapshot={at:string;revision:string;rows:RecordData[];manifests:RecordData[];audit:RecordData[];receipts:RecordData[];projection:RecordData[];health:RecordData|null;visual:RecordData|null;counter:RecordData|null}
export type Input={mode:'blank'|'native'|'target';from:string;to:string;filters:Record<string,string>;snapshot:Snapshot|null}
const str=(v:unknown):string=>v==null?'':typeof v==='object'?JSON.stringify(v):String(v)
const rec=(v:unknown):RecordData=>v&&typeof v==='object'&&!Array.isArray(v)?v as RecordData:{}
const arr=(v:unknown):RecordData[]=>Array.isArray(v)?v.map(rec):[]
const day=86400000,hour=3600000
const date=(v:unknown)=>Date.parse(str(v))
const fmt=(v:unknown)=>str(v).replace('T',' ').replace(/(\.\d+)?\+00:00$/,'Z')
const lab:Record<string,string>=Object.fromEntries(kinds.map(k=>[k,k]))
const names:Record<string,string>={"documents":"Documents","printables":"Imprimables","stories":"Histoires","learning":"Parcours","video":"Vidéos","audio":"Audio","visual-cards":"Cartes visuelles","presentations":"Présentations","assessments":"Évaluations","activities":"Activités","tools":"Outils","planners":"Planificateurs","forms":"Formulaires","community":"Communauté","commerce":"Ressources commerciales","bundles":"Collections"}
const groupKinds=[['documents','printables','stories','visual-cards'],['audio','video','presentations'],['learning','assessments','activities'],['tools','planners','forms','community','commerce','bundles']]
const key=(r:RecordData)=>str(r.kind)+' / '+str(r.entity_id??r.id)
const active=(r:RecordData)=>r.state==='running'||str(r.state).startsWith('waiting_')
const sum=(rows:RecordData[],k:string)=>rows.reduce((n,r)=>n+BigInt(/^\d+$/.test(str(r[k]))?str(r[k]):'0'),BigInt(0)).toString()
const blank=(x:unknown)=>str(x)||'—'
export const emptySnapshot=(at:string):Snapshot=>({at,revision:'',rows:[],manifests:[],audit:[],receipts:[],projection:[],health:null,visual:null,counter:null})
// Schedule counts are prospective from the current next_due, not reconstructed past observations.
export function planned(r:RecordData,lo:number,hi:number):number{
 if(!active(r)||!r.next_due||!r.started_at)return 0
 const f=Number(r.daily_frequency),start=date(r.started_at),next=date(r.next_due),end=r.ends_at?date(r.ends_at):Infinity
 if(!Number.isInteger(f)||f<1||f>1440||!Number.isFinite(start)||!Number.isFinite(next))return 0
 const a=Math.max(lo,next),b=Math.min(hi,end)
 if(b<=a)return 0
 // First event is at started_at; subsequent integer slots align to the original clock.
 const first=Math.max(0,Math.ceil((a-start)*f/day-1e-7)),last=Math.ceil((b-start)*f/day-1e-7)
 return Math.max(0,last-first)
}
export function buildBD(input:Input):Record<string,Row[]>{
 const isBlank=input.mode==='blank',s=input.snapshot||emptySnapshot(new Date().toISOString()),f=input.filters,rows=isBlank?[]:s.rows
 const selectedKinds=kinds.filter(k=>!f.kind||k===f.kind)
 const byKind=(k:string)=>rows.filter(r=>r.kind===k)
 const published=rows.filter(r=>r.published===true)
 const matches=(r:RecordData)=>(!f.kind||r.kind===f.kind)&&(!f.entity||str(r.id??r.entity_id)===f.entity)
 const targetedCurrent=!!(f.category||f.batch||f.manifest||f.state&&f.state!=='all'||f.reference&&f.reference!=='all')
 const currentKeys=new Set(rows.map(r=>key(r)))
 const historicalMatches=(r:RecordData)=>matches(r)&&(!targetedCurrent||currentKeys.has(key(r)))
 const audit=s.audit.flatMap(a=>arr(a.changes).map((c,i)=>({a,c,i}))).filter(({c})=>historicalMatches(c)||(!c.kind&&!f.kind&&!f.entity&&!targetedCurrent))
 const movements=audit.filter(({c})=>c.kind&&('before' in c||'after' in c))
 const manifests=s.manifests
 const manifestLines=manifests.flatMap(m=>arr(m.items).map((item,i)=>({m,item,i:i+1}))).filter(x=>historicalMatches(x.item))
 const receipts=s.receipts.filter(r=>{if(f.manifest)return false;if(!f.kind&&!f.entity&&!targetedCurrent)return true;if(f.batch&&r.id===f.batch)return true;return rows.some(x=>x.batch_id===r.id)})
 const tick=audit.filter(x=>x.c.type==='rule_tick'&&!f.batch&&!f.manifest) // native tick audit does not contain historical batch ID
 const tickCount=(k:string,lo:number,hi:number)=>tick.filter(({a,c})=>c.kind===k&&date(c.at||a.created_at)>=lo&&date(c.at||a.created_at)<hi).length
 const observed=(k:string,lo:number,hi:number):string=>f.batch||f.manifest||lo<date(input.from)||hi>date(input.to)?'N/D':String(tickCount(k,lo,hi))
 const now=date(s.at),from=date(input.from),midnight=Math.floor(from/day)*day
 const monday=midnight-((new Date(midnight).getUTCDay()+6)%7)*day
 const range=(start:number,n:number,step:number)=>Array.from({length:n},(_,i)=>start+i*step)
 const hours=range(midnight,24,hour),week=range(monday,7,day)
 const iso=(t:number)=>new Date(t).toISOString()
 const count=(k:string)=>byKind(k).filter(r=>r.published===true).length
 const assigned=(k:string)=>byKind(k).filter(r=>r.published===true&&r.reference!=null).length
 const coverage=selectedKinds.map(k=>[names[k],isBlank?'':count(k),isBlank?'':assigned(k),isBlank?'':count(k)-assigned(k)])
 const ruleCounts=selectedKinds.map(k=>[names[k],...['running','waiting','finished','unconfigured'].map(st=>isBlank?'':byKind(k).filter(r=>st==='waiting'?str(r.state).startsWith('waiting_'):st==='finished'?['expired','stopped','limit'].includes(str(r.state)):r.state===st).length)])
 const registry=(k:string)=>byKind(k).filter(r=>r.published===true).map(r=>[str(r.entity_id)+' / '+str(r.title),str(r.category),blank(r.reference),r.reference==null?'Vacante':'Attribuée'])
 const configured=rows.filter(r=>r.state!=='unconfigured')
 const refs=(r:RecordData)=>[key(r),blank(r.initial_reference),blank(r.reference),str(r.state)]
 const due=(r:RecordData)=>[key(r),fmt(r.started_at),r.ends_at?fmt(r.ends_at):'Manuel',fmt(r.next_due)]
 const states:Row[]=[['unconfigured','Sans règle'],['running','Règle active'],['waiting_reference','Référence absente'],['waiting_entity','Entité hors catalogue'],['waiting_positive_base','Base / incrément nul'],['stopped','Arrêtée'],['expired','Fin atteinte'],['limit','Limite 64 chiffres']]
 const exceptions=configured.filter(r=>!['running','stopped','expired'].includes(str(r.state))).map(r=>[key(r),str(r.state),'Cause à confirmer / contrôle natif'])
 const health:Row[]=[['Scope','catalogue'],['Dernier tick UTC',fmt(s.health?.last_tick)],['Dernières modifications',str(s.health?.last_changed)],['Dernières attentes',str(s.health?.last_waiting)],['Santé (<150 s)',s.health?s.health.healthy?'Saine au relevé':'Non saine au relevé':'Non relevée']]
 const v=s.visual,c=s.counter,visual:Row[]=[['ON / OFF',v?String(v.enabled):''],['Source',str(v?.source)],['Preset / jeton image',str(v?.preset_id||v?.image_token)],['Mouvement',str(v?.motion)],['Mode calendrier',str(v?.schedule)],['Début UTC',str(v?.start_date)],['Fin incluse UTC',str(v?.end_date)],['Mois',Array.isArray(v?.months)?v.months.join(', '):''],['Dernière modification',fmt(v?.updated_at)],['Opérateur',str(v?.updated_by)]]
 const receiptRows=receipts.map(r=>[fmt(r.created_at),str(r.operation)+' / '+str(r.id),str(rec(r.result).started??rec(r.result).stopped??rec(r.result).processed),str(r.result)])
 const publicCompare=s.projection.map(r=>[key(r),blank(r.registry),blank(r.projected),r.registry===r.projected?'Projection concordante':'Écart projection'])
 const revision:Row[]=[['Révision',s.revision],['Relevé UTC',fmt(s.at)],['Périmètre',str(f.kind||'catalogue')],['Écarts projection',isBlank?'':s.projection.filter(r=>r.registry!==r.projected).length],['Rendu public','Non observé / contrôle navigateur requis']]
 const planHour=(k:string,lo:number,hi:number)=>byKind(k).reduce((n,r)=>n+planned(r,Math.max(lo,now),hi),0)
 const observedGroup=(g:string[],lo:number,hi:number)=>f.batch||f.manifest||lo<date(input.from)||hi>date(input.to)?'N/D':String(g.reduce((n,k)=>n+tickCount(k,lo,hi),0))
 const hoursGrid=hours.map(t=>[iso(t).slice(11,16),...groupKinds.map(g=>isBlank||!g.some(k=>selectedKinds.includes(k as typeof kinds[number]))?'':(t+hour<=now?'N/D':String(g.reduce((n,k)=>n+planHour(k,t,t+hour),0)))+'/'+observedGroup(g,t,t+hour))])
 const weekGrid=week.map(t=>[iso(t).slice(0,10),...groupKinds.map(g=>isBlank||!g.some(k=>selectedKinds.includes(k as typeof kinds[number]))?'':observedGroup(g,t,t+day))])
 const historyNote='Non archivée / relevé manuel'
 const auditRows=(items:typeof audit)=>items.map(({a,c})=>[fmt(a.created_at),str(a.id)+' / '+str(a.actor),str(c),str(a.manifest_id)])
 const movementRows=(items:typeof movements)=>items.map(({a,c})=>[fmt(c.at||a.created_at)+' / '+key(c),blank(c.before),blank(c.after),str(c.type||(!c.before?'Attribution':!c.after?'Retrait':'Modification'))])
 const manifestAudits=(id:unknown)=>s.audit.filter(a=>a.manifest_id===id)
 const manifestTotals=manifests.map(m=>[str(m.id),arr(m.items).length,'Non journalisé',String(manifestAudits(m.id).reduce((n,a)=>n+arr(a.changes).length,0))+' (audit extrait)'])
 const motionRows:Row[]=BD_MOTIONS.map(m=>[m.id,m.label])
 const surfaces=['Accueil',...kinds.map(k=>'Vitrine '+names[k]),'Fiche détail / 16 catégories']
 const checks=selectedKinds.map(k=>[names[k],'','','Non observé'])
 return {
 identity:[['Relevé UTC',isBlank?'':fmt(s.at)],['Période UTC',input.from+' / '+input.to],['Mode',input.mode],['Opérateur',''],['Référence dossier','']],
 filters:[['Type',str(f.kind||'catalogue')],['Catégorie',str(f.category)],['État référence',str(f.reference||'all')],['État règle',str(f.state||'all')],['Entité',str(f.entity)],['Batch / manifeste',str(f.batch||f.manifest)],['Opérateur',str(f.actor)]],
 coverage,coverageRate:selectedKinds.map(k=>[names[k],isBlank?'':assigned(k),isBlank?'':count(k)-assigned(k),isBlank||!count(k)?'':(100*assigned(k)/count(k)).toFixed(1)]),ruleCounts,health,receipts:receiptRows,visual,exceptions,manual:[],
 product:groupKinds[0].flatMap(registry),service:groupKinds[1].flatMap(registry),academy:groupKinds[2].flatMap(registry),b2b:groupKinds[3].flatMap(registry),movements:movementRows(movements),publicCompare,audit:auditRows(audit),
 manifests:manifests.map(m=>[str(m.id),str(m.actor),arr(m.items).length,fmt(m.created_at)]),
 manifestTimeline:manifests.flatMap(m=>{const a=manifestAudits(m.id);return a.length?a.map(x=>[str(m.id),fmt(m.created_at),str(x.id),fmt(x.created_at)]):[[str(m.id),fmt(m.created_at),'Non observé','']]}),
 manifestItems:manifestLines.map(({m,item,i})=>[str(m.id)+' / '+i,str(item.kind),str(item.id),str(item.title)]),
 csv:[['Colonnes','title,reference'],['Titre','Exact; doublons conservés'],['Ordre','Identique au manifeste'],['Référence','1–64 chiffres ou vide'],['Zéros initiaux','Texte, jamais numérique'],['Manifeste','Même UUID / acteur']],
 manifestChanges:movementRows(movements.filter(x=>x.a.manifest_id)),
 manifestOrder:manifestLines.map(({m,item,i})=>[str(m.id)+' / '+i,str(item.title),str(item.reference)]),
 manifestTotals,rejects:[['BD_MANIFEST_MISMATCH','Manifeste / acteur / quantité','Corriger source'],['BD_TITLE_ORDER_CHANGED','Ordre ou titre modifié','Restaurer ordre'],['BD_REFERENCE_MUST_BE_DIGITS_OR_BLANK','Référence invalide','Corriger CSV'],['BD_PUBLIC_SELECTION_CHANGED','Périmètre indisponible','Relire catalogue'],['Historique des rejets','Non journalisé dans les reçus','Consigner preuve']],
 command:receipts.map(r=>[fmt(r.created_at),str(r.operation),str(r.id),str(r.actor)]),
 targets:configured.map(r=>[str(r.batch_id)+' / '+str(r.entity_id),str(r.kind),str(r.title),str(r.state)]),
 groups:receipts.flatMap(r=>arr(rec(r.payload).groups).map((g,i)=>[str(r.id)+' / '+(i+1),str(g.selector),str(g.mode)+' '+str(g.amount),str(g.frequency)])),
 formulas:configured.map(r=>[key(r),str(r.mode)+' +'+str(r.amount),str(r.daily_frequency),str(r.batch_id)]),
 frequency:[[1,'1440','1 / jour'],[4,'360','4 / jour'],[24,'60','24 / jour'],[1440,'1','Maximum'],['F','1440/F','Premier événement immédiat'],['+%','ceil(R × P / 100)','Zéros préservés']],
 due:configured.map(due),initials:configured.map(refs),commandId:receipts.map(r=>[str(r.id),str(r.operation),str(r.actor),fmt(r.created_at)]),
 lastValues:configured.filter(r=>r.last_at).map(r=>[key(r),blank(r.last_before),blank(r.last_after),fmt(r.last_at)]),
 events:configured.map(r=>[key(r),str(r.applied),str(r.missed),str(r.batch_id)]),
 finished:configured.filter(r=>['stopped','expired','limit'].includes(str(r.state))).map(r=>[key(r),str(r.batch_id),str(r.state),fmt(r.finished_at)]),revision,
 dayPlan:[['Jour UTC',iso(midnight).slice(0,10)],['P/O','Prévision future / tick audité'],['Cumul manqués','Depuis règle actuelle, pas par jour'],['Cron','Chaque minute; seul dernier dû appliqué']],
 hourGrid:hoursGrid,next:configured.filter(active).map(r=>[key(r),fmt(r.next_due),str(r.daily_frequency),str(r.state)]),
 dayTotals:selectedKinds.map(k=>[names[k],isBlank?'':planHour(k,midnight,midnight+day),isBlank?'':observed(k,midnight,midnight+day),isBlank?'':sum(byKind(k),'missed')]),
 weekPlan:[['Lundi UTC',iso(monday).slice(0,10)],['Fin exclusive',iso(monday+7*day).slice(0,10)],['Historique','Ticks audités; pas de cumul journalier inventé'],['Batch','Attribution historique des ticks non disponible']],
 weekGrid,dailyHistory:week.flatMap(t=>selectedKinds.map(k=>[iso(t).slice(0,10),names[k],isBlank?'':observed(k,t,t+day),historyNote])),
 expirations:configured.filter(r=>r.ends_at&&date(r.ends_at)>=now&&date(r.ends_at)<date(input.to)).map(due),
 calendar:Array.from({length:12},(_,i)=>{const y=new Date(from).getUTCFullYear(),lo=Date.UTC(y,i,1),hi=Date.UTC(y,i+1,1);const on=v?.enabled===true&&(v.schedule==='always'||v.schedule==='months'&&Array.isArray(v.months)&&v.months.includes(i+1)||v.schedule==='range'&&date(v.start_date)<hi&&date(v.end_date)+day>lo);return [String(i+1).padStart(2,'0'),on?str(v?.preset_id||v?.image_token):'',on?str(v?.schedule):'',isBlank?'':on?'Prévu (config. actuelle)':'Hors période / inactif']}),
 presets:BD_PRESETS.map(p=>[p.id,p.label,p.group]),images:v?.source==='upload'?[[str(v.image_token),'PNG normalisé','128 × 128','Configuration actuelle']]:[],
 motions:motionRows,schedules:[['always','Permanent si activé'],['range','Début et fin inclus UTC'],['months','Mois récurrents UTC'],['Limite','Une seule identité globale']],
 imageSpecs:[['Import','SVG / PNG / JPG'],['Normalisation','PNG transparent 128 × 128'],['Ratio','Conservé'],['Taille native','75 000 octets maximum'],['Pictogrammes',BD_PRESETS.length]],
 visualAudit:auditRows(audit.filter(x=>x.c.type==='global_visual'||x.c.type==='counter_presentation')),
 badge:[['Périmètre','catalogue uniquement'],['Affichage','Pictogramme + référence'],['Référence','Texte 1–64 chiffres'],['Référence vide','Badge absent'],['Couverture','16 catégories / cartes et détails'],['Dimensions','Contrôle navigateur requis'],['Rendu','Pas de métrique client / vente']],
 counter:[['Mode catalogue',str(c?.mode)],['Dernière modification',fmt(c?.updated_at)],['Opérateur',str(c?.updated_by)],['Déclenchement','Changement réel de référence']],
 animations:[['none','Fixe','0 ms'],...BD_COUNTER_PRESETS.map((p,i)=>[p.id,p.label,[950,1150,1850,1950,1650][i]+' ms'])],
 cards:checks,details:checks,dimensionChecks:['Icône + numéro seuls','Pas de ligne supplémentaire','Aucun débordement','Pas de superposition prix / CTA','Référence exacte','Mouvement réduit'].map(x=>[x,'','Non observé']),
 language:['FR','EN','AR'].map(l=>[l,'','','']),surfaces:surfaces.map(x=>[x,'','Non observé']),deviceChecks:surfaces.map(x=>[x,'','','']),states
 }
}
