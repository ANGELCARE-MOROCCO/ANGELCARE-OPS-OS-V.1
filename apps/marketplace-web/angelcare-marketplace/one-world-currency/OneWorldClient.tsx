
'use client'
import {useCallback,useEffect,useMemo,useState} from 'react'
import {Activity,ArrowLeftRight,BarChart3,Check,ChevronRight,CircleAlert,ClipboardList,CreditCard,Database,Download,FileSpreadsheet,Globe2,History,Layers,LoaderCircle,Plus,RefreshCcw,Search,ShieldCheck,SlidersHorizontal} from 'lucide-react'
import style from './one-world.module.css'
import {DistributionWorkspace} from './DistributionWorkspace'
type Row=Record<string,any>
type Data={countries:Row[];rates:Row[];batches:Row[];margins:Row[];audit:Row[];config:Row;markets:Row[]}
const endpoint='/api/angelcare-marketplace/admin/one-world-currency'
const sections=[
 ['overview','Mission Control',Activity],['distribution','Global Distribution',Layers],['countries','Country Policy',Globe2],
 ['rates','FX Rate Authority',ArrowLeftRight],['bulk','Bulk Rate Import',FileSpreadsheet],
 ['margins','Margin Operations',SlidersHorizontal],['lab','Live Price Lab',BarChart3],
 ['batches','Approval & Revision',ShieldCheck],['history','Audit & Evidence',History],
 ['payments','Payment Boundaries',CreditCard],['settings','Infrastructure',Database]
] as const
function today(){return new Date().toISOString().slice(0,10)}
async function req(body?:Row):Promise<any>{
 const r=await fetch(endpoint,{method:body?'POST':'GET',headers:{'content-type':'application/json'},body:body?JSON.stringify(body):undefined,cache:'no-store'})
 const v=await r.json().catch(()=>({}))
 if(!r.ok||v.error)throw Error(v.error?.message||('Request failed '+r.status))
 return v.data
}
const num=(n:unknown)=>Number(n||0)
const fmt=(v:unknown)=>new Intl.NumberFormat('en',{maximumFractionDigits:5}).format(Number(v||0))
export function OneWorldClient(){
 const [data,setData]=useState<Data|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState('')
 const [section,setSection]=useState('overview'),[filter,setFilter]=useState('')
 const [country,setCountry]=useState('MA'),[mad,setMad]=useState('100')
 const [settings,setSettings]=useState({mode:'shadow',safeZone:'0',maxAge:'7',allowStale:false}),[coverage,setCoverage]=useState('all')
 const [quote,setQuote]=useState<Row|null>(null)
 const [rateCurrency,setRateCurrency]=useState('MAD'),[rateValue,setRateValue]=useState(''),[rateDate,setRateDate]=useState(today()),[rateSource,setRateSource]=useState('manual')
 const [csv,setCsv]=useState(''),[marginScope,setMarginScope]=useState('country'),[marginKey,setMarginKey]=useState('MA'),[marginPercent,setMarginPercent]=useState('0')
 const [editing,setEditing]=useState<Row|null>(null),[newCountry,setNewCountry]=useState(false)
 const reload=useCallback(async()=>{const next=await req();setData(next);setSettings({mode:next.config.mode,safeZone:String(Number(next.config.safe_zone_bp||0)/100),maxAge:String(next.config.max_age_days||7),allowStale:next.config.allow_stale_display===true})},[])
 useEffect(()=>{reload().catch(e=>setError(String(e.message||e)))},[reload])
 async function run(body:Row,done?:()=>void){
  setBusy(true);setError('');setSuccess('')
  try{const result=await req(body);setSuccess(typeof result?.activated==='number'?`${result.activated} rate(s) published; effective markets recalculated`:'Operation confirmed and saved in Supabase');await reload();done?.();return result}
  catch(e){setError(e instanceof Error?e.message:String(e));return null}
  finally{setBusy(false)}
 }
 const countries=useMemo(()=>data?.countries.filter(x=>[x.code,x.name,x.region,x.currency].join(' ').toLowerCase().includes(filter.toLowerCase()))||[],[data,filter])
 const activeRates=data?.rates.filter(x=>x.status==='active')||[]
 const activeBatchIds=new Set(data?.batches.filter(x=>x.status==='active').map(x=>x.id))
 const currentCountry=data?.countries.find(x=>x.code===country)
 const ready=Boolean(data)
 const selected=sections.find(x=>x[0]===section)||sections[0]
 function download(contents:string,name:string){
  const url=URL.createObjectURL(new Blob([contents],{type:'text/csv;charset=utf-8'}))
  const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)
 }
 function captureRate(){void run({action:'publishRates',source:'manual',label:'Manual FX '+rateCurrency+' '+today(),rows:[{currency:rateCurrency.toUpperCase(),rate:rateValue,observed_on:rateDate}]},()=>setRateValue(''))}
 function importCsv(){
  const lines=csv.trim().replace(/^\uFEFF/,'').split(/\r?\n/)
  if(lines.length<2){setError('CSV header and at least one rate required');return}
  const header=lines.shift()!.split(',').map(x=>x.trim().toLowerCase())
  if(!['currency','rate','observed_on'].every(x=>header.includes(x))){setError('Headers must contain currency,rate,observed_on');return}
  const rows=lines.map(line=>{const p=line.split(',');return Object.fromEntries(header.map((x,i)=>[x,p[i]?.trim()||'']))})
  void run({action:'publishRates',source:'csv',label:'CSV import '+today(),rows},()=>setCsv(''))
 }
 return <div className={style.root}>
  <header className={style.header}>
   <div><div className={style.eyebrow}><Globe2 size={14}/> ANGELCARE / FINANCIAL CONTROL TOWER</div>
    <h1>ONE WORLD <span>CURRENCY COMMAND</span></h1>
    <p>MAD master · USD reference FX · International display</p></div>
   <div className={style.headerRight}><span className={style.pill}><ShieldCheck size={14}/> {activeRates.length>1?'FX RATES ACTIVE':'FX RATES PENDING'}</span>
    <button className={style.btn} disabled={busy} onClick={()=>void reload()}><RefreshCcw size={15}/> Refresh</button></div>
  </header>
  {error&&<div className={style.alert}><CircleAlert size={18}/><span>{error}</span><button onClick={()=>setError('')}>Dismiss</button></div>}
  {success&&<div className={style.ok}><Check size={16}/>{success}</div>}
  <div className={style.metrics}>
   <article><span>MASTER CURRENCY</span><strong>MAD</strong><small>Original catalogue authority</small></article>
   <article><span>COUNTRY POLICIES</span><strong>{data?.countries.length??'—'}</strong><small>Persisted market records</small></article>
   <article><span>ACTIVE FX RATES</span><strong>{data?activeRates.length:'—'}</strong><small>Current active rate entries</small></article>
   <article><span>LEGACY STAGED BATCHES</span><strong>{data?data!.batches.filter(x=>x.status==='staged').length:'—'}</strong><small>Historical batches · direct publishing enabled</small></article>
   <article><span>PRICE MARGIN RULES</span><strong>{data?.margins.length??'—'}</strong><small>Country / region / global</small></article>
  </div>
  <div className={style.body}>
   <nav className={style.nav} aria-label="One World operations">
    <div className={style.navLabel}>OPERATOR WORKSPACES</div>
    {sections.map(([id,name,Icon])=><button key={id} className={section===id?style.navActive:style.navItem} onClick={()=>{setSection(id);setFilter('')}}><Icon size={16}/><span>{name}</span><ChevronRight size={14}/></button>)}
   </nav>
   <main className={style.content}>
    <div className={style.heading}><div><div className={style.eyebrow}>GLOBAL FINANCE / {section.toUpperCase()}</div><h2>{selected[1]}</h2></div>
     <span className={style.status}>{data?'DATABASE CONNECTED':'CONNECTING'}</span></div>
    {!ready?<div className={style.center}><LoaderCircle size={24}/> Connecting to self-hosted Supabase. If no schema has been applied, the server will return a configuration error.</div>:null}
    {section==='distribution'&&<DistributionWorkspace/>}
    {ready&&(section==='overview'||section==='settings')&&<>
      <div className={style.directPanel}><div className={style.bar}><b>DIRECT COMMERCIAL CONTROL</b><span className={style.chip}>{data!.config.mode.toUpperCase()}</span><button className={style.primary} disabled={busy} onClick={()=>void run({action:'fetchRates'})}><RefreshCcw size={15}/> Sync & publish now</button><button className={style.btn} disabled={busy} onClick={()=>void run({action:'saveSettings',mode:data!.config.mode==='live'?'shadow':'live',safeZoneBp:data!.config.safe_zone_bp,maxAgeDays:data!.config.max_age_days,allowStaleDisplay:data!.config.allow_stale_display})}>{data!.config.mode==='live'?'Switch to shadow':'Switch to live'}</button></div><small>Automatic synchronization: 00:00 UTC daily · Retry every 5 minutes on failure · Last synchronization: {data!.config.last_sync_at||'Not recorded by R4'} · {data!.config.last_sync_status||'—'} · {data!.config.last_sync_error||'No recorded error'}</small><div className={style.fields}><label>Display mode<select value={settings.mode} onChange={e=>setSettings(x=>({...x,mode:e.target.value}))}><option value="shadow">Shadow (original prices)</option><option value="live">Live (integrated display surfaces)</option></select></label><label>AngelCare safety buffer %<input type="number" min="0" max="100" step="0.01" value={settings.safeZone} onChange={e=>setSettings(x=>({...x,safeZone:e.target.value}))}/></label><label>Maximum rate age (days)<input type="number" min="1" max="90" value={settings.maxAge} onChange={e=>setSettings(x=>({...x,maxAge:e.target.value}))}/></label><label>Stale rate handling<select value={settings.allowStale?'yes':'no'} onChange={e=>setSettings(x=>({...x,allowStale:e.target.value==='yes'}))}><option value="no">Original currency fallback</option><option value="yes">Use last-known rate with stale label</option></select></label></div><div className={style.bar}><button className={style.primary} disabled={busy} onClick={()=>void run({action:'saveSettings',mode:settings.mode,safeZoneBp:Math.round(Number(settings.safeZone)*100),maxAgeDays:Number(settings.maxAge),allowStaleDisplay:settings.allowStale})}>Save & propagate</button><button className={style.btn} disabled={busy} onClick={()=>setSettings(x=>({...x,safeZone:'0'}))}>Reset buffer to 0%</button><button className={style.btn} onClick={()=>setSection('lab')}>MAD price lab</button></div><small>Buffer is additive to the selected commercial margin for foreign currencies; domestic MAD stays unchanged. No payment or ledger mutation.</small></div>
      <div className={style.bar}><b>Effective market coverage</b><select value={coverage} onChange={e=>setCoverage(e.target.value)}><option value="all">All markets</option><option value="ready">Ready</option><option value="stale">Stale</option><option value="missing">Missing rate</option><option value="disabled">Disabled</option></select><button className={style.btn} onClick={()=>download('country,currency,mad_rate,margin_bp,buffer_bp,observed_on,stale,enabled\n'+data!.markets.map(x=>[x.code,x.currency,x.mad_rate??'',x.margin_bp,x.buffer_bp,x.observed_on??'',x.stale,x.enabled].join(',')).join('\n'),'one-world-effective-markets.csv')}>Export effective rates</button></div><div className={style.tableOuter}><table><thead><tr><th>Market</th><th>Currency</th><th>1 MAD</th><th>Margin</th><th>Buffer</th><th>Observed</th><th>Health</th></tr></thead><tbody>{data!.markets.filter(x=>coverage==='all'||coverage==='disabled'&&!x.enabled||coverage==='missing'&&x.mad_rate==null||coverage==='stale'&&x.stale&&x.mad_rate!=null||coverage==='ready'&&x.enabled&&!x.stale&&x.mad_rate!=null).map(x=><tr key={x.code}><td>{x.code} · {x.name}</td><td>{x.currency}</td><td>{x.mad_rate==null?'—':Number(x.mad_rate).toPrecision(8)}</td><td>{Number(x.margin_bp)/100}%</td><td>{Number(x.buffer_bp)/100}%</td><td>{x.observed_on||'—'}</td><td>{!x.enabled?'Disabled':x.mad_rate==null?'Missing':x.stale?'Stale':'Ready'}</td></tr>)}</tbody></table></div>
    </>}
    {ready&&section==='overview'&&<>
      <div className={style.notice}>Rate publication automatically updates MAD cross-rates and effective margins. Live mode controls integrated display surfaces only; checkout settlement is unchanged.</div>
      <div className={style.cardGrid}>
       {sections.slice(1,7).map(([id,name,Icon])=><button className={style.actionCard} key={id} onClick={()=>setSection(id)}><Icon size={24}/><b>{name}</b><small>Open operational controls</small><ChevronRight size={16}/></button>)}
      </div>
      <h3>Latest rate observations</h3>
      <div className={style.tableOuter}><table><thead><tr><th>Currency</th><th>1 USD</th><th>Observed</th><th>Source</th><th>Status</th></tr></thead><tbody>
       {data!.rates.slice(0,25).map(x=><tr key={x.id}><td><b>{x.currency}</b></td><td>{String(x.rate)}</td><td>{x.observed_on}</td><td>{x.source}</td><td><span className={style.chip}>{x.status}</span></td></tr>)}
      </tbody></table></div>
    </>}
    {ready&&section==='countries'&&<>
     <div className={style.bar}><label className={style.search}><Search size={16}/><input placeholder="Country, ISO, region, currency..." value={filter} onChange={e=>setFilter(e.target.value)}/></label>
      <button className={style.btn} onClick={()=>download('code,name,region,currency,uplift_bp,enabled\n'+data!.countries.map(x=>[x.code,x.name,x.region,x.currency,x.uplift_bp,x.enabled].join(',')).join('\n'),'angelcare-one-world-countries.csv')}><Download size={15}/> Export</button>
      <button className={style.primary} onClick={()=>{setEditing({code:'',name:'',region:'',currency:'USD',uplift_bp:0,enabled:true});setNewCountry(true)}}><Plus size={15}/> Add country</button>
     </div>
     <div className={style.tableOuter}><table><thead><tr><th>Country</th><th>ISO</th><th>Market group</th><th>Currency</th><th>Uplift</th><th>Active</th><th>Action</th></tr></thead><tbody>
     {countries.map(x=><tr key={x.code}><td><b>{x.name}</b></td><td>{x.code}</td><td>{x.region}</td><td><b>{x.currency}</b></td><td>{num(x.uplift_bp)/100}%</td><td>{x.enabled?'Yes':'No'}</td><td><button className={style.link} onClick={()=>{setEditing({...x});setNewCountry(false)}}>Edit</button></td></tr>)}
     </tbody></table></div>
     {editing&&<div className={style.editor}><div className={style.heading}><h3>{newCountry?'Create market':'Edit '+editing.code}</h3><button className={style.btn} onClick={()=>setEditing(null)}>Close</button></div>
     <div className={style.fields}>
       {(['code','name','region','currency','uplift_bp'] as const).map(k=><label key={k}>{k.replaceAll('_',' ')}<input disabled={!newCountry&&k==='code'} value={String(editing[k]??'')} onChange={e=>setEditing(x=>({...x,[k]:e.target.value}))}/></label>)}
       <label>Market enabled<select value={editing.enabled?'yes':'no'} onChange={e=>setEditing(x=>({...x,enabled:e.target.value==='yes'}))}><option value="yes">Yes</option><option value="no">No</option></select></label>
     </div><button className={style.primary} disabled={busy} onClick={()=>void run({action:'saveCountry',code:editing.code,name:editing.name,region:editing.region,currency:editing.currency,upliftBp:Number(editing.uplift_bp),enabled:editing.enabled},()=>setEditing(null))}>Save market policy</button></div>}
    </>}
    {ready&&section==='rates'&&<>
     <div className={style.notice}>Manual rates publish directly after numeric validation. Inputs are USD-reference rates; MAD cross-rates recalculate automatically.</div>
     <button className={style.btn} disabled={busy} onClick={()=>void run({action:'fetchRates'})}><RefreshCcw size={15}/> Sync & publish current reference rates</button>
     <div className={style.fields}>
      <label>Target currency<input value={rateCurrency} maxLength={3} onChange={e=>setRateCurrency(e.target.value.toUpperCase())}/></label>
      <label>1 USD equals<input value={rateValue} placeholder="Enter actual observed rate" onChange={e=>setRateValue(e.target.value)}/></label>
      <label>Observed date<input type="date" value={rateDate} onChange={e=>setRateDate(e.target.value)}/></label>
      <label>Source type<input value="Manual operator capture" disabled/></label>
     </div>
     <button className={style.primary} onClick={captureRate} disabled={busy||!rateValue}>Publish rate now</button>
     <h3>Active and historical rates</h3>
     <div className={style.tableOuter}><table><thead><tr><th>Currency</th><th>Rate</th><th>Observation</th><th>Source</th><th>State</th></tr></thead><tbody>{data!.rates.slice(0,150).map(x=><tr key={x.id}><td>{x.currency}</td><td><b>{String(x.rate)}</b></td><td>{x.observed_on}</td><td>{x.source}</td><td>{x.status}</td></tr>)}</tbody></table></div>
    </>}
    {ready&&section==='bulk'&&<>
      <div className={style.notice}>Import comma-separated CSV rows. Validate and publish up to 300 rates per batch in one operation. This mode deliberately refuses duplicate currencies and USD identity overrides.</div>
      <button className={style.btn} onClick={()=>download('currency,rate,observed_on\nMAD,,\nEUR,,\nCAD,,','one-world-rate-template.csv')}><Download size={15}/> Download CSV template</button>
      <label className={style.upload}><FileSpreadsheet size={17}/> Load CSV file<input type="file" accept=".csv,text/csv" onChange={async e=>{const f=e.target.files?.[0];if(f)setCsv(await f.text())}}/></label>
      <textarea className={style.textarea} value={csv} onChange={e=>setCsv(e.target.value)} placeholder={'currency,rate,observed_on\nMAD,9.5,2026-10-28'} rows={13}/>
      <button className={style.primary} disabled={busy||!csv.trim()} onClick={importCsv}>Publish CSV rate batch</button>
    </>}
    {ready&&section==='margins'&&<>
      <div className={style.notice}>Uplift precedence is Country → Region → Global. Use basis points (100 bp = 1%). Rules take effect immediately in the MAD projection. Payment settlement remains unchanged.</div>
      <div className={style.fields}>
       <label>Target level<select value={marginScope} onChange={e=>{setMarginScope(e.target.value);setMarginKey(e.target.value==='global'?'*':e.target.value==='country'?'MA':'Europe')}}><option value="country">Country</option><option value="region">Region</option><option value="global">Global</option></select></label>
       <label>Scope key<input value={marginKey} onChange={e=>setMarginKey(e.target.value)}/></label>
       <label>Price uplift %<input type="number" value={marginPercent} onChange={e=>setMarginPercent(e.target.value)}/></label>
      </div><button className={style.primary} disabled={busy} onClick={()=>void run({action:'saveMargin',scope:marginScope,key:marginKey,upliftBp:Math.round(Number(marginPercent)*100)})}>Save effective margin rule</button>
      <h3>Approved margin configuration</h3>
      <div className={style.tableOuter}><table><thead><tr><th>Scope</th><th>Key</th><th>Uplift</th><th>Last update</th><th>State</th></tr></thead><tbody>{data!.margins.map(x=><tr key={x.id}><td>{x.scope}</td><td>{x.scope_key}</td><td>{num(x.uplift_bp)/100}%</td><td>{x.updated_at}</td><td><button className={style.btn} disabled={busy} onClick={()=>void run({action:'setMarginEnabled',id:x.id,enabled:!x.enabled})}>{x.enabled?'Disable':'Enable'}</button></td></tr>)}</tbody></table></div>
    </>}
    {ready&&section==='lab'&&<>
      <div className={style.notice}>This tool loads the active approved rate from Supabase and creates a persisted pricing simulation. It does not alter actual product prices or payment amounts.</div>
      <div className={style.fields}><label>Target market<select value={country} onChange={e=>setCountry(e.target.value)}>{data!.countries.filter(x=>x.enabled).map(x=><option value={x.code} key={x.code}>{x.name} ({x.currency})</option>)}</select></label>
      <label>MAD original price<input value={mad} onChange={e=>setMad(e.target.value)}/></label></div>
      <button className={style.primary} disabled={busy} onClick={()=>void (async()=>{const result=await run({action:'simulate',country,mad});if(result)setQuote(result)})()}>Calculate & save simulation</button>
      {quote&&<div className={style.quote}><small>FX RATE SIMULATION · {quote.country}</small><strong>{quote.currency} {quote.amount}</strong><span>MAD {quote.mad} × {quote.rate} · total uplift {quote.upliftBp/100}%{quote.stale?' · STALE RATE':''}</span><small>Simulation receipt: {quote.simulationId}</small></div>}
    </>}
    {ready&&section==='batches'&&<>
     <div className={style.notice}>Historical staged batches can still be activated in one click. New rates publish directly.</div>
     <div className={style.tableOuter}><table><thead><tr><th>Batch</th><th>Source</th><th>Created</th><th>Status</th><th>Activate</th></tr></thead><tbody>{data!.batches.map(x=><tr key={x.id}><td><b>{x.label}</b><small className={style.subtle}>{x.id}</small></td><td>{x.source}</td><td>{x.created_at}</td><td>{x.status}</td><td><button className={style.btn} disabled={busy||x.status!=='staged'} onClick={()=>void run({action:'approveRates',batchId:x.id})}>Activate rates</button></td></tr>)}</tbody></table></div>
    </>}
    {ready&&section==='history'&&<div className={style.tableOuter}><table><thead><tr><th>Date</th><th>Actor</th><th>Action</th><th>Entity</th><th>Reference</th></tr></thead><tbody>{data!.audit.map(x=><tr key={x.id}><td>{x.created_at}</td><td>{x.actor_id}</td><td>{x.action}</td><td>{x.entity}</td><td>{x.entity_id}</td></tr>)}</tbody></table></div>}
    {ready&&section==='payments'&&<div className={style.notice}><CreditCard size={20}/> Existing PayPal code uses EUR capture and legacy Dh reconciliation. This workspace cannot mutate payments. Multi-currency checkout requires a separately tested adapter release.</div>}
    {ready&&section==='settings'&&<div className={style.cardGrid}>
      <div className={style.infoCard}><Database size={24}/><b>Supabase authority</b><span>Database-backed country, rate, margin, audit, and simulation operations</span></div>
      <div className={style.infoCard}><ShieldCheck size={24}/><b>Operational mode</b><span>Approved FX authority · checkout integration not yet certified</span></div>
      <div className={style.infoCard}><Layers size={24}/><b>MAD price master</b><span>USD reference identity = 1; MAD cross-rates calculated automatically</span></div>
      <div className={style.infoCard}><ClipboardList size={24}/><b>Control doctrine</b><span>One authorized operation, automatic technical checks, automatic audit</span></div>
    </div>}
   </main>
  </div>
  <footer className={style.footer}>ANGELCARE · ONE WORLD CURRENCY R4 · MAD authority · Display and settlement separated</footer>
 </div>
}
