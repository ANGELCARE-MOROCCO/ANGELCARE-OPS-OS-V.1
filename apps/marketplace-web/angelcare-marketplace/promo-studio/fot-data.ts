import {WORLDS,BRANDS,PAGES,FORMATS,EFFECTS,slots,pageUrl,activeAt,activeDuring,winner,type World,type Entry} from './model'
export type Cell=string|number
export type Row=Cell[]
export type Meta={id:string;file_name?:string|null;public_url?:string|null;desktop_url?:string|null;mime_type?:string|null;status?:string|null;rights_status?:string|null;license_type?:string|null;rights_expires_at?:string|null}
export type FotInput={mode:'blank'|'native'|'target';world?:World;page?:string;slot?:string;campaign?:string;from:Date;to:Date;at:Date;rows:Entry[];metadata:Meta[];eligible:Set<string>}
const day=86400000
const d=(v:string|null|undefined)=>v?new Date(v).toISOString().replace('T',' ').slice(0,16):'Permanent'
const flag=(x:boolean)=>x?'Oui':'Non'
const short=(w:World)=>({angelcare:'AC',kidflix:'KF',sanila:'SA',jobkix:'JK'}[w])
const active=(e:Entry,t:Date)=>activeAt(e,t)
const state=(e:Entry,t:Date)=>!e.enabled?'En veille':active(e,t)?'Actif (prévu)':Date.parse(e.starts_at)>+t||e.recurrence!=='once'?'Planifié':'Expiré'
// Exact occurrence boundaries within a window; long/permanent recurring campaigns have no artificial expiry.
export function boundaries(e:Entry,from:Date,to:Date):{starts:number[],ends:number[]} {
 const a=Date.parse(e.starts_at),b=e.ends_at?Date.parse(e.ends_at):Infinity,lo=+from,hi=+to,starts:number[]=[],ends:number[]=[]
 if(!e.enabled||hi<=lo)return {starts,ends}
 const add=(x:number,y:number)=>{if(x>=lo&&x<hi)starts.push(x);if(Number.isFinite(y)&&y>=lo&&y<hi)ends.push(y)}
 if(e.recurrence==='once'||!Number.isFinite(b)){add(a,b);return {starts,ends}}
 const dur=b-a
 if(e.recurrence==='daily'||e.recurrence==='weekly'){
 const step=(e.recurrence==='daily'?1:7)*day
 for(let n=Math.max(0,Math.floor((lo-a-dur)/step));a+n*step<hi;n++)add(a+n*step,a+n*step+dur)
 }else{
 const start=new Date(a)
 for(let y=Math.max(start.getUTCFullYear(),new Date(lo-dur).getUTCFullYear()-1);y<=new Date(hi).getUTCFullYear();y++){
 const x=Date.UTC(y,start.getUTCMonth(),start.getUTCDate(),start.getUTCHours(),start.getUTCMinutes(),start.getUTCSeconds(),start.getUTCMilliseconds())
 if(x>=a)add(x,x+dur)
 }}
 return {starts,ends}
}
export function buildFot(input:FotInput):Record<string,Row[]>{
 const {mode,from,to,at,metadata,eligible}=input,blank=mode==='blank',worlds=input.world?[input.world]:[...WORLDS]
 const authority=blank?[]:input.rows.filter(e=>worlds.includes(e.world)&&(!input.page||e.slot.startsWith(input.page+'.'))&&(!input.slot||e.slot===input.slot))
 const rows=authority.filter(e=>(!input.campaign||e.id===input.campaign)&&(mode!=='target'||!!input.campaign||activeDuring({...e,enabled:true},from,to)))
 const full=authority.filter(e=>e.cards.length&&e.cards.every(c=>c.some(a=>eligible.has(a.id)))).map(e=>({...e,cards:e.cards.map(c=>c.filter(a=>eligible.has(a.id)))}))
 const inPeriod=(e:Entry)=>activeDuring({...e,enabled:true},from,to)
 const period=rows.filter(inPeriod),logos=rows.filter(e=>e.slot==='logo'),meta=new Map(metadata.map(m=>[m.id,m]))
 const channels=worlds.flatMap(w=>PAGES[w].filter(p=>!input.page||p===input.page).flatMap(p=>slots(w,p).filter(s=>!input.slot||s===input.slot).map(s=>({w,p,s}))))
 const scopedLogos=worlds.filter(()=>!input.page&&(!input.slot||input.slot==='logo'))
 const get=(w:World,s:string)=>winner(full.filter(e=>e.world===w),s,at)
 const authorityActive=full.filter(e=>active(e,at))
 const activeRows=authorityActive.filter(e=>rows.some(r=>r.id===e.id))
 const planned=(w:World,s:string)=>authority.filter(e=>e.world===w&&e.slot===s&&e.enabled&&activeDuring(e,at,new Date(Math.max(+at+1,+to)))&&!active(e,at))
 const occupants=(w:World)=>channels.filter(c=>c.w===w)
 const occupancy=worlds.map(w=>[short(w),occupants(w).length,blank?'':occupants(w).filter(c=>get(w,c.s)).length,blank?'':occupants(w).filter(c=>planned(w,c.s).length).length])
 const conflicts=[...channels,...scopedLogos.map(w=>({w,p:'',s:'logo'}))].flatMap(c=>{
 const competitors=authorityActive.filter(e=>e.world===c.w&&e.slot===c.s)
 const win=get(c.w,c.s)
 return competitors.length>1&&win?[[short(c.w)+' / '+c.s,win.name,competitors.filter(e=>e.id!==win.id).map(e=>e.name+' (P'+e.priority+', v'+e.version+')').join(' ; ')]]:[]
 })
 const next=new Date(+at+day)
 const events=(key:'starts'|'ends')=>rows.flatMap(e=>boundaries(e,at,next)[key].map(t=>[d(new Date(t).toISOString()),short(e.world),e.name,e.slot])).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))
 const allocation=rows.flatMap(e=>e.cards.flatMap((c,i)=>c.map((a,j)=>({e,a,i,j,m:meta.get(a.id)}))))
 const assets=[...new Map(allocation.map(x=>[x.a.id,x])).values()]
 const status=(id:string)=>eligible.has(id)?'Éligible':'Non éligible / absent'
 const selected=rows.length===1?rows[0]:undefined
 const keyRows=(values:[string,Cell][])=>values
 const field=(v:Cell|undefined)=>v??''
 const assetLine=(i:number)=>Array.from({length:12},(_,j)=>{const a=selected?.cards[i]?.[j];return [j+1,a?a.id+' / '+a.title:'',a?status(a.id):selected&&i>=selected.cards.length?'N/A':'']})
 const matrix=(w:World)=>channels.filter(c=>c.w===w).map(c=>[c.p,c.s.slice(c.s.lastIndexOf('.')+1),blank?'':get(w,c.s)?'Actif prévu':planned(w,c.s).length?'Planifié':'Sans gagnant',blank?'':get(w,c.s)?.name||''])
 const annual=(w:World)=>period.filter(e=>e.world===w).map(e=>[e.name,d(e.starts_at),d(e.ends_at),e.recurrence])
 const grid=(start:Date,count:number,step:number)=>Array.from({length:count},(_,i)=>{const a=new Date(+start+i*step),b=new Date(+a+step);return [step===day?a.toISOString().slice(0,10):a.toISOString().slice(11,16),...['angelcare','kidflix','sanila','jobkix'].map(w=>blank||!worlds.includes(w as World)?'':rows.filter(e=>e.world===w&&activeDuring(e,a,b)).length)]})
 const monday=new Date(Date.UTC(from.getUTCFullYear(),from.getUTCMonth(),from.getUTCDate()-((from.getUTCDay()+6)%7)))
 const midnight=new Date(Date.UTC(from.getUTCFullYear(),from.getUTCMonth(),from.getUTCDate()))
 const monthStart=(i:number)=>new Date(Date.UTC(from.getUTCFullYear(),i,1))
 const months=worlds.map(w=>[short(w),...Array.from({length:12},(_,i)=>blank?'':rows.filter(e=>e.world===w&&activeDuring(e,monthStart(i),monthStart(i+1))).length)])
 const versionRows=(list:Entry[])=>list.map(e=>[short(e.world),e.name,e.version,state(e,at)])
 const pending=allocation.filter(x=>!eligible.has(x.a.id)).map(x=>[x.e.name,x.i+1,x.a.id,status(x.a.id)])
 const inspection=(device:string)=>channels.map(c=>[short(c.w),c.p,c.s.slice(c.s.lastIndexOf('.')+1),blank?'':'Non observé / '+device])
 const logoNow=scopedLogos.map(w=>{const e=get(w,'logo');return [short(w),blank?'':e?.name||'Logo natif',blank?'':e?.version||'',blank?'':'Prévision, non observé']})
 return {
 identity:blank?[]:[[at.toISOString(),' ',from.toISOString().slice(0,10)+' / '+to.toISOString().slice(0,10),'']],
 worlds:worlds.map(w=>[short(w),...['Actif (prévu)','Planifié','En veille','Expiré'].map(s=>blank?'':rows.filter(e=>e.world===w&&state(e,at)===s).length)]),
 logosNow:logoNow,occupancy,starts:events('starts'),ends:events('ends'),conflicts,incidents:pending.map((r,i)=>[i+1,String(r[0])+' / '+r[3],'À traiter','Non vérifié']),manual:[],
 months,annualAC:annual('angelcare'),annualKF:annual('kidflix'),annualSA:annual('sanila'),annualJK:annual('jobkix'),
 week:grid(monday,7,day),hours:grid(midnight,24,3600000),now:activeRows.map(e=>[short(e.world),e.name,e.slot,d(e.starts_at)]),pending,
 logoCapacity:scopedLogos.map(w=>[short(w),200,blank?'':logos.filter(e=>e.world===w).length,blank||input.campaign?'':200-logos.filter(e=>e.world===w).length]),
 logos:logos.map(e=>[short(e.world),e.name,d(e.starts_at),d(e.ends_at),e.version]),
 fallback:worlds.map(w=>[short(w),BRANDS[w].logo]),
 logoCalendar:logos.map(e=>[e.name,d(e.starts_at),d(e.ends_at),e.recurrence]),
 csv:[['name','Tag requis'],['starts_at','ISO 8601 avec fuseau'],['ends_at','Fin exclusive ou vide'],['recurrence','once / annual / weekly / daily'],['priority','Entier 0–1000']],
 logoAssets:allocation.filter(x=>x.e.slot==='logo').map(x=>[x.e.name,x.a.id,status(x.a.id)]),
 logoEffects:logos.map(e=>[e.name,EFFECTS[e.effect],e.seconds,flag(e.loop)]),logoVersions:versionRows(logos),
 pages:worlds.flatMap(w=>PAGES[w].filter(p=>!input.page||p===input.page).map(p=>[short(w),p,pageUrl(w,p),slots(w,p).length])),
 matrixAC:matrix('angelcare'),matrixKF:matrix('kidflix'),matrixSA:matrix('sanila'),matrixJK:matrix('jobkix'),
 future:rows.filter(e=>e.enabled&&Date.parse(e.starts_at)>+at).map(e=>[short(e.world),e.slot,e.name,d(e.starts_at)]),
 observations:channels.map(c=>[short(c.w),c.s,'','Non observé']),
 campaign:keyRows([['ID',field(selected?.id)],['Tag',field(selected?.name)],['Version',field(selected?.version)],['État',selected?state(selected,at):''],['Opérateur',''],['Référence',''],['Observation','']]),
 destination:keyRows([['Monde',field(selected?.world||input.world)],['Page',selected?.slot==='logo'?'Logo':field(selected?.slot.split('.')[0]||input.page)],['Slot',field(selected?.slot||input.slot)],['URL FR',selected&&selected.slot!=='logo'?pageUrl(selected.world,selected.slot.split('.')[0]):'']]),
 window:keyRows([['Début UTC',selected?d(selected.starts_at):''],['Fin exclusive',selected?d(selected.ends_at):''],['Récurrence',field(selected?.recurrence)],['Date de référence',blank?'':at.toISOString()],['Activation',selected?flag(selected.enabled):'']]),
 cardA:assetLine(0),cardB:assetLine(1),cardC:assetLine(2),
 format:keyRows([['Format',selected?FORMATS[selected.format]?.[0]||'':''],['Code natif',field(selected?.format)],['Largeur px',selected?FORMATS[selected.format]?.[1]||'':''],['Hauteur px',selected?FORMATS[selected.format]?.[2]||'':''],['Cartes',field(selected?.cards.length)],['Médias',selected?selected.cards.flat().length:'']]),
 motion:keyRows([['Mode',selected?.motion?.mode||'classic'],['Direction',selected?.motion?.direction||''],['Vitesse px/s',field(selected?.motion?.speed)],['Inserts',field(selected?.motion?.inserts.length)],['Effet',selected?EFFECTS[selected.effect]:''],['Code natif',field(selected?.effect)],['Cycle (s)',field(selected?.seconds)],['Transition',field(selected?.transition)],['Priorité',field(selected?.priority)],['Boucle',selected?flag(selected.loop):''],['Pause au survol',selected?flag(selected.pause):'']]),
 assetRefs:assets.map(x=>[x.a.id,x.m?.file_name||x.a.title,short(x.e.world)]),
 allocations:allocation.map(x=>[short(x.e.world),x.e.slot,x.e.name,(x.i+1)+' / '+(x.j+1)]),
 assetUrls:assets.map(x=>[x.a.id,x.m?.public_url||x.m?.desktop_url||'Non disponible',x.m?.mime_type||'Non disponible']),
 assetStatus:assets.map(x=>[x.a.id,x.m?.status||'Absent',status(x.a.id)]),
 assetRights:assets.map(x=>[x.a.id,x.m?.rights_status||'Non renseigné',x.m?.license_type||'Non renseigné']),
 assetExpiry:assets.map(x=>[x.a.id,x.m?.rights_expires_at?d(x.m.rights_expires_at):'Non renseigné',status(x.a.id)]),
 assetCards:allocation.map(x=>[x.e.name,x.i+1,x.j+1,x.a.id]),
 formats:FORMATS.map((f,i)=>[i,f[0],f[1]+' × '+f[2],f[3]]),
 effects:Array.from({length:10},(_,i)=>[i,EFFECTS[i],i+10,EFFECTS[i+10]]),
 languages:['FR','EN','AR'].map(l=>[l,'','','']),
 production:rows.filter(e=>e.slot!=='logo').map(e=>[e.name,FORMATS[e.format][0],FORMATS[e.format][1]+' × '+FORMATS[e.format][2],e.cards.length]),
 priorities:rows.map(e=>[short(e.world),e.name,e.priority,e.slot]),
 rules:[[1,'Média éligible + fenêtre active + enabled'],[2,'Priorité décroissante'],[3,'Début le plus récent'],[4,'Version décroissante'],[5,'ID lexicographique croissant']],
 versions:versionRows(rows),recurrence:[['once','Fenêtre [début, fin['],['annual','Même date UTC / durée'],['weekly','Cycle 7 jours UTC'],['daily','Cycle 24 h UTC']],
 immediate:activeRows.map(e=>[short(e.world),e.name,d(e.starts_at),e.priority]),
 fallbackSlots:channels.filter(c=>!get(c.w,c.s)).map(c=>[short(c.w),c.s,'Contenu natif / aucun banner Promo']),
 desktop:inspection('desktop'),mobile:inspection('mobile'),
 localeCheck:worlds.flatMap(w=>PAGES[w].filter(p=>!input.page||input.page===p).flatMap(p=>['FR','EN','AR'].map(l=>[short(w),p,l,blank?'':'Non vérifié']))),
 logoCheck:logoNow.map(r=>[r[0],r[1],'','Non observé']),
 motionCheck:rows.map(e=>[e.name,e.motion?e.motion.mode+' / '+e.motion.inserts.length+' inserts':EFFECTS[e.effect],e.motion&&e.motion.mode!=='classic'?e.motion.speed+' px/s':e.seconds,'Non observé'])
 }
}
