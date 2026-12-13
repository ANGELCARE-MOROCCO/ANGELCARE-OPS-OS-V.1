'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  Activity, AlertTriangle, ArrowRight, ArrowUpRight, BarChart3, BellRing, BookOpenCheck,
  CheckCircle2, ChevronRight, CircleDot, Clock3, Code2, Cpu, Eye, Filter, Fingerprint,
  Gauge, Globe2, Layers3, Laptop2, MapPin, MousePointer2, Network, Pause, Play, RefreshCw,
  Route, Search, ShieldCheck, ShoppingBag, Smartphone, Sparkles, Target, Tablet, TimerReset,
  TrendingUp, UserRound, UsersRound, X, Zap,
} from 'lucide-react'
import type { XraySession, XraySummary, XrayVisitorProfile } from './types'
import styles from './store-xray.module.css'
import { CountryFlag, CountryLabel } from './CountryFlagR15'
import { countryName } from './radar-model-r15'
import { GlobalRadarCommand } from './GlobalRadarCommand'
import {UnifiedCommandR18} from './UnifiedCommandR18'
import { HistoricalIntelligenceR6 } from './HistoricalIntelligenceR6'
import { XrayLedgerR14 } from './XrayLedgerR14'
import {XrayRecordDrawer,type RecordSelection} from './XrayRecordDrawer'

type ApiEnvelope<T> = { data?: T; error?: { message?: string } }
type Tab = 'unified' | 'ledger' | 'historical' | 'live' | 'visitors' | 'journeys' | 'commerce' | 'discovery' | 'experience' | 'performance' | 'errors' | 'alerts' | 'capabilities'
type Segment = 'all' | 'active' | 'returning' | 'known' | 'high-intent' | 'friction' | 'errors' | 'sanila' | 'checkout' | 'booking'


function formatAgo(value: string) {
  const delta = Math.max(0, Date.now() - new Date(value).getTime())
  if (delta < 60_000) return `${Math.max(1, Math.round(delta / 1000))}s`
  if (delta < 3_600_000) return `${Math.round(delta / 60_000)}m`
  if (delta < 86_400_000) return `${Math.round(delta / 3_600_000)}h`
  return `${Math.round(delta / 86_400_000)}j`
}

function duration(seconds: number) {
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  if (minutes < 60) return `${minutes}m ${rest}s`
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}

function deviceIcon(value: string) {
  if (value === 'mobile') return Smartphone
  if (value === 'tablet') return Tablet
  return Laptop2
}

function prettySource(source: string) { return source === 'Direct' ? 'Direct' : source.replace(/^www\./, '') }
function routeFamily(pathname: string) {
  if (/sanila/i.test(pathname)) return 'SANILA'
  if (/academy|formation|course/i.test(pathname)) return 'Academy'
  if (/service|booking/i.test(pathname)) return 'Services'
  if (/product|catalog|produit/i.test(pathname)) return 'Produits'
  if (/cart|basket|checkout|panier/i.test(pathname)) return 'Commerce'
  return 'Marketplace'
}
function intentLabel(intent: string) {
  const labels: Record<string, string> = { browse: 'Exploration', product: 'Produit', service: 'Service', course: 'Formation', booking: 'Réservation', cart: 'Panier', checkout: 'Checkout', order: 'Commande', quote: 'Devis', contact: 'Contact', demo: 'Démo', search: 'Recherche', support: 'Support' }
  return labels[intent] || intent
}
function money(value: number, currency = 'MAD') { return new Intl.NumberFormat('fr-FR', { style: 'currency', currency, maximumFractionDigits: 0 }).format(value) }
function maskedIp(value: string | null) {
  if (!value) return 'IP non exposée'
  if (value.includes(':')) return `${value.split(':').slice(0, 2).join(':')}:••••`
  const parts = value.split('.')
  return parts.length === 4 ? `${parts[0]}.${parts[1]}.•••.${parts[3]}` : value
}
function boolMeta(value: unknown) { return value === true || value === 'true' }
function numMeta(value: unknown) { const n = Number(value); return Number.isFinite(n) ? n : 0 }
function textMeta(value: unknown) { return typeof value === 'string' ? value : '' }

const capabilities = [
  ['Live presence', ['Active now', 'Session age', 'Last activity', 'Current route', 'Previous route', 'Entry route', 'Exit signal', 'Known / anonymous', 'Returning visitor key', 'Cross-session visitor 360', 'Follow live session', 'Route family']],
  ['Network & geography', ['Raw IP privileged view', 'Masked IP default', 'Hashed IP', 'Country code', 'Country flag', 'Country', 'Region', 'City', 'Trusted latitude', 'Trusted longitude', 'Timezone', 'ASN header', 'Network organization header', 'Forwarded network', 'Edge request id']],
  ['Device', ['Desktop / mobile / tablet', 'Platform', 'Operating system', 'Browser', 'Browser version', 'Screen size', 'Viewport size', 'Device pixel ratio', 'Touch capability', 'Connection class', 'Device memory', 'CPU cores', 'Preferred language', 'Color scheme']],
  ['Acquisition', ['Traffic source', 'Referrer', 'Referrer domain', 'UTM source', 'UTM medium', 'UTM campaign', 'UTM content', 'UTM term', 'Click-id presence', 'Landing page', 'First-touch attribution', 'Last-touch attribution', 'Campaign X-Ray']],
  ['Journey', ['Ordered pathway', 'Page views', 'Unique pages', 'Page dwell proxy', 'Backtracking', 'Repeated routes', 'CTA clicks', 'Link destinations', 'Component analytics key', 'Section id', 'Entity id', 'Form start', 'Form step', 'Form validation failure', 'Form submit', 'Scroll 25%', 'Scroll 50%', 'Scroll 75%', 'Scroll 100%', 'Search phrase', 'Search result count', 'Session duration', 'Idle time', 'Cross-session history']],
  ['Commerce & intent', ['Product intent', 'Service intent', 'Course intent', 'Booking intent', 'Cart intent', 'Checkout intent', 'Order event', 'Quote intent', 'Contact intent', 'SANILA demo intent', 'Canonical API bridge', 'Business-event bridge', 'Conversion confirmation', 'Revenue attachment when returned', 'Booking funnel', 'Commerce funnel', 'SANILA funnel']],
  ['Friction', ['Rage-click detection', 'Dead-click high-confidence signal', 'Form invalid count', 'API failure correlation', 'Resource-load failure', 'Client error', 'Unhandled promise', 'Friction score', 'Technical score', 'Engagement score', 'Intent score']],
  ['Performance', ['DNS duration', 'Connect duration', 'TTFB', 'DOM interactive', 'DOMContentLoaded', 'Page load', 'Transfer size', 'Encoded body size', 'LCP', 'CLS', 'INP', 'Long tasks', 'API latency', 'Route performance X-Ray']],
  ['Analysis', ['Top transitions', 'Route X-Ray', 'Session comparison', 'Saved quick segments', 'Click-density heatmap', 'Scroll-depth curve', 'Exit analysis', 'Alert center', '24h time machine', 'Source breakdown', 'Device breakdown', 'Country breakdown']],
  ['Governance', ['Admin routes excluded', 'No input values captured', 'Sensitive query stripping', 'DNT respected', 'Buffered batching', 'sendBeacon exit flush', 'Rate limit', 'Hidden-tab live pause', 'Fast overview + cursor ledger', 'Marketplace analytics permission', 'R14 incremental rollups', 'Existing telemetry table reused']],
] as const

export function StoreXrayCommand({ initial }: { initial: XraySummary }) {
  const [snapshot, setSnapshot] = useState(initial)
  const [tab, setTab] = useState<Tab>('unified')
  const [selected, setSelected] = useState<XraySession | null>(null)
  const [countrySessions,setCountrySessions]=useState<XraySession[]|null>(null)
  const [follow, setFollow] = useState(false)
  const [query, setQuery] = useState('')
  const [device, setDevice] = useState('all')
  const [country, setCountry] = useState('all')
  const [ledgerCountry,setLedgerCountry]=useState('')
  const [ledgerSession,setLedgerSession]=useState('')
  const [record,setRecord]=useState<RecordSelection|null>(null)
  const [intent, setIntent] = useState('all')
  const [segment, setSegment] = useState<Segment>('all')
  const [refreshMs, setRefreshMs] = useState(5000)
  const refreshLock = useRef(false)
  const [paused, setPaused] = useState(false)
  const [loading, setLoading] = useState(false)
  const [lastError, setLastError] = useState('')
  const [windowMinutes, setWindowMinutes] = useState(initial.windowMinutes || 30)
  const [compare, setCompare] = useState<string[]>([])

  async function refresh() {
    if (document.visibilityState !== 'visible' || tab === 'historical' || refreshLock.current) return
    if(tab==='ledger') return
    refreshLock.current = true
    setLoading(true)
    try {
      const response = await fetch(`/api/angelcare-marketplace/analytics/xray/snapshot?window=${windowMinutes}`, { cache: 'no-store', credentials: 'same-origin' })
      const body = await response.json() as ApiEnvelope<XraySummary>
      if (!response.ok || !body.data) throw new Error(body.error?.message || 'Snapshot unavailable')
      setSnapshot(body.data)
      setLastError('')
      if (selected && follow) {
        const next = body.data.sessionsLive.find((session) => session.sessionKey === selected.sessionKey)
        if (next) setSelected(current=>current?.sessionKey===selected.sessionKey?{...current,active:next.active}:current)
        else setSelected(current => current?.sessionKey===selected.sessionKey ? {...current, active: Date.now() - Date.parse(current.lastSeen) <= 90000 && current.active} : current)
      }
    } catch (error) {
      setLastError(error instanceof Error ? error.message : 'Snapshot unavailable')
    } finally { refreshLock.current = false; setLoading(false) }
  }

  useEffect(() => {
    if (paused || tab === 'historical') return
    if(tab==='ledger') return
    void refresh()
    const id = window.setInterval(() => { void refresh() }, refreshMs)
    return () => window.clearInterval(id)
  }, [paused, tab, refreshMs, windowMinutes, selected?.sessionKey, follow])

  useEffect(() => {
    const onVisibility = () => { if (document.visibilityState === 'visible' && !paused && tab !== 'historical') void refresh() }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [paused, tab, windowMinutes])

  useEffect(()=>{
    setCountrySessions(null)
    if(country==='all'||tab!=='visitors')return
    const controller=new AbortController()
    let inFlight=false
    const load=async()=>{
      if(inFlight||controller.signal.aborted||document.visibilityState!=='visible')return
      inFlight=true
      try {
        const response=await fetch('/api/angelcare-marketplace/analytics/xray/snapshot?'+new URLSearchParams({window:String(windowMinutes),country}),{cache:'no-store',credentials:'same-origin',signal:controller.signal})
        const body=await response.json() as ApiEnvelope<XraySummary>
        if(!response.ok||!body.data)throw Error(body.error?.message||'Country snapshot unavailable')
        if(!controller.signal.aborted)setCountrySessions(body.data.sessionsLive)
      } catch(error) { if(!controller.signal.aborted)setLastError(error instanceof Error?error.message:'Country snapshot unavailable') }
      finally {inFlight=false}
    }
    void load()
    const timer=paused?null:window.setInterval(()=>void load(),refreshMs)
    return ()=>{controller.abort();if(timer!==null)window.clearInterval(timer)}
  },[country,tab,windowMinutes,paused,refreshMs])
  const detailKey=selected?.sessionKey
  useEffect(()=>{
    if(!detailKey)return
    const controller=new AbortController()
    let inFlight=false
    const load=async()=>{
      if(inFlight||controller.signal.aborted||document.visibilityState!=='visible')return
      inFlight=true
      try {
        const response=await fetch('/api/angelcare-marketplace/analytics/xray/snapshot?'+new URLSearchParams({mode:'detail',session:detailKey,window:String(windowMinutes)}),{cache:'no-store',credentials:'same-origin',signal:controller.signal})
        const body=await response.json() as ApiEnvelope<XraySession>
        if(!response.ok)throw Error(body.error?.message||'Session detail unavailable')
        if(body.data&&!controller.signal.aborted)setSelected(current=>current?.sessionKey===detailKey?body.data!:current)
      } catch(error) { if(!controller.signal.aborted)setLastError(error instanceof Error?error.message:'Session detail unavailable') }
      finally {inFlight=false}
    }
    void load()
    const timer=follow&&!paused?window.setInterval(()=>void load(),refreshMs):null
    return ()=>{controller.abort();if(timer!==null)window.clearInterval(timer)}
  },[detailKey,windowMinutes,follow,paused,refreshMs])
  const returningVisitors = useMemo(() => new Set(snapshot.visitorProfiles.filter((profile) => profile.sessions > 1).map((profile) => profile.visitorKey)), [snapshot.visitorProfiles])
  const filtered = useMemo(() => (tab==='visitors'&&country!=='all'&&countrySessions!==null?countrySessions:snapshot.sessionsLive).filter((session) => {
    const haystack = `${session.network.ip || ''} ${session.network.country || ''} ${session.network.city || ''} ${session.currentPage} ${session.traffic.source} ${session.traffic.campaign} ${session.device.browser} ${session.device.os} ${session.intent} ${session.sessionKey} ${session.visitorKey}`.toLowerCase()
    if (query && !haystack.includes(query.toLowerCase())) return false
    if (device !== 'all' && session.device.class !== device) return false
    if (country !== 'all' && (session.network.countryCode || '??') !== country) return false
    if (intent !== 'all' && session.intent !== intent) return false
    if (segment === 'active' && !session.active) return false
    if (segment === 'returning' && !returningVisitors.has(session.visitorKey)) return false
    if (segment === 'known' && !session.known) return false
    if (segment === 'high-intent' && session.scores.intent.value < 70) return false
    if (segment === 'friction' && session.scores.friction.value < 30) return false
    if (segment === 'errors' && session.errors + session.apiFailures + session.resourceErrors === 0) return false
    if (segment === 'sanila' && !session.pathway.some((event) => /sanila/i.test(event.pathname))) return false
    if (segment === 'checkout' && session.intent !== 'checkout' && !session.pathway.some((event) => /checkout/.test(textMeta(event.metadata.businessEvent)))) return false
    if (segment === 'booking' && session.intent !== 'booking' && !session.pathway.some((event) => /booking/.test(textMeta(event.metadata.businessEvent)))) return false
    return true
  }), [snapshot.sessionsLive, countrySessions,tab,query, device, country, intent, segment, returningVisitors])

  const health = snapshot.health
  const countryTotals = health?.pageCountries || []
  const activeSessions = filtered.filter((session) => session.active)
  const compareSessions = compare.map((key) => snapshot.sessionsLive.find((session) => session.sessionKey === key)).filter((value): value is XraySession => Boolean(value))

  const tabs: Array<[Tab, string]> = [
    ['unified','Vue globale · 4 univers'], ['live', 'Détail adulte historique'], ['ledger', 'Registre intégral R14'], ['historical', 'Historique & carte R6'], ['visitors', 'Visiteurs'], ['journeys', 'Journeys'], ['commerce', 'Commerce'], ['discovery', 'Discovery'],
    ['experience', 'Experience'], ['performance', 'Performance'], ['errors', 'Erreurs'], ['alerts', `Alertes ${snapshot.alerts.filter((x) => x.level !== 'success').length || ''}`.trim()], ['capabilities', 'X-Ray MAX'],
  ]

  return <div className={styles.shell} data-xray-r13>
    <section className={styles.hero}>
      <div className={styles.heroIdentity}>
        <div className={styles.eyebrow}><span className={styles.liveDot}/> ANGELCARE GLOBAL OPERATIONS · COMMAND NETWORK</div>
        <h1>X-Ray Analyst 360</h1>
        <p>Supervision des signaux, sessions observées, géo-attribution, acquisition, conversions et diagnostics.</p>
      </div>
      <div className={styles.heroControls}>
        <label className={styles.selectControl}><Clock3 size={14}/><select value={windowMinutes} onChange={(event) => setWindowMinutes(Number(event.target.value))}><option value={15}>15 min</option><option value={30}>30 min</option><option value={60}>1 h</option><option value={180}>3 h</option><option value={1440}>24 h</option></select></label>
        <div className={styles.speedControl}>{[5000, 15000, 30000].map((value) => <button key={value} className={refreshMs === value && !paused ? styles.speedActive : ''} onClick={() => { setRefreshMs(value); setPaused(false) }}>{value / 1000}s</button>)}<button className={paused ? styles.speedActive : ''} onClick={() => setPaused((value) => !value)} aria-label={paused ? 'Reprendre' : 'Pause'}>{paused ? <Play size={14}/> : <Pause size={14}/>}</button></div>
        <button className={styles.refreshButton} disabled={loading} onClick={() => void refresh()}><RefreshCw size={14} className={loading ? styles.spin : ''}/> Snapshot</button>
      </div>
    </section>

    <nav className={styles.tabs}>{tabs.map(([key, label]) => <button key={key} className={tab === key ? styles.tabActive : ''} onClick={() => setTab(key)}>{label}</button>)}<Link className={styles.tabLink} href="/angelcare-marketplace/admin/analytics/data-quality">Data Quality <ArrowUpRight size={12}/></Link></nav>
    {lastError ? <div className={styles.errorBanner}><AlertTriangle size={14}/>{lastError}</div> : null}
    {tab!=='unified' && snapshot.truncated ? <div className={styles.warningBanner}><AlertTriangle size={14}/>Vue globale échantillonnée pour la performance. Le registre intégral permet de parcourir les événements conservés.</div> : null}

    <div className={styles.r13Layout} data-inspecting={Boolean(selected || record)}><main className={styles.r13Main}>
    {tab === 'unified' ? <UnifiedCommandR18 minutes={windowMinutes} paused={paused} refreshMs={refreshMs}/> : null}
    {tab === 'historical' ? <HistoricalIntelligenceR6/> : null}
    {tab === 'ledger' ? <XrayLedgerR14 key={ledgerCountry+'|'+ledgerSession} initialCountry={ledgerCountry} initialSession={ledgerSession} initialMinutes={ledgerSession?0:ledgerCountry?windowMinutes:1440} onRecord={value=>{setSelected(null);setRecord(value)}}/> : null}
    {tab === 'live' ? <>
      <section className={styles.kpiGridMax}>
        <Kpi icon={UsersRound} label="Sessions actives" value={health?.activeSessions ?? snapshot.activeNow} note="90 s · sessions observées" emphasis/>
        <Kpi icon={Eye} label="Signaux de page" value={health?.pageSignals ?? '—'} note="Navigateur · non uniques"/>
        <Kpi icon={Network} label="Requêtes origine" value={health?.originRequests ?? '—'} note="Documents publics · non uniques"/>
        <Kpi icon={Activity} label="Événements / 5 min" value={health?.events5m ?? '—'} note="Registre détaillé"/>
        <Kpi icon={BarChart3} label="Événements / 24 h" value={health?.events24h ?? '—'} note="Registre détaillé"/>
        <Kpi icon={Globe2} label="Pays · signaux" value={health ? countryTotals.filter(c=>c.code!=='??').length : '—'} note="Attribution pays"/>
        <Kpi icon={MapPin} label="Non résolus" value={health ? (countryTotals.find(c=>c.code==='??')?.signals || 0) : '—'} note="Signaux sans pays"/>
        <Kpi icon={ShoppingBag} label="Conversions observées" value={snapshot.orders + snapshot.sessionsLive.reduce((s,x)=>s+x.bookingsConfirmed+x.demoSubmissions,0)} note="Échantillon détaillé"/>
        <Kpi icon={Gauge} label="LCP / INP" value={snapshot.avgLcpMs ? snapshot.avgLcpMs+' ms' : '—'} note={snapshot.avgInpMs ? 'INP '+snapshot.avgInpMs+' ms' : 'INP indisponible'}/>
        <Kpi icon={Clock3} label="Dernier événement" value={health?.lastEventAt ? formatAgo(health.lastEventAt) : '—'} note={health?.lastEventAt ? 'Dernier reçu' : 'Aucune observation / indisponible'}/>
        <Kpi icon={ShieldCheck} label="Diagnostic SQL" value={health ? 'Connecté' : 'Indisponible'} note={lastError ? 'Actualisation en échec' : 'RPC R14'} risk={!health || !!lastError}/>
      </section>
      {snapshot.coverageError ? <div className={styles.warningBanner}><AlertTriangle size={14}/>{snapshot.coverageError}</div> : null}
      <AlertStrip alerts={snapshot.alerts} onOpen={() => setTab('alerts')}/>
      <GlobalRadarCommand snapshot={snapshot} paused={paused} refreshMs={refreshMs} error={lastError} onVisitor={setSelected} onCountry={(code)=>{setCountry(code);setTab('visitors')}} onLedger={code=>{setLedgerCountry(code);setLedgerSession('');setTab('ledger')}} onRecord={value=>{setSelected(null);setRecord(value)}} onTab={setTab}/>
      <div className={styles.r13Triple}>
        <section className={styles.panel}><div className={styles.cardHead}><h3><Globe2 size={14}/> Géographie · signaux agrégés</h3><span>{snapshot.windowMinutes} min</span></div>
        {countryTotals.length ? <div className={styles.r13Rows}>{countryTotals.map(c=><div key={c.code}><span><CountryLabel code={c.code}/></span><i><b style={{width:100*c.signals/Math.max(1,health?.pageSignals||0)+'%'}}/></i><strong>{c.signals.toLocaleString('fr-FR')}</strong></div>)}</div> : <p className={styles.r13Empty}>{health?'Aucun signal agrégé reçu.':'Source indisponible.'}</p>}
        <small>Pays uniquement · aucune position individuelle inventée.</small>{health?.originCountries?.length?<><div className={styles.cardHead}><h3>Origine · requêtes documents</h3></div><div className={styles.r13Rows}>{health.originCountries.map(c=><div key={c.code}><span><CountryLabel code={c.code}/></span><i><b style={{width:100*c.signals/Math.max(1,health.originRequests||0)+'%'}}/></i><strong>{c.signals.toLocaleString('fr-FR')}</strong></div>)}</div></>:null}</section>
        <Breakdown title="Acquisition · sessions échantillonnées" icon={Route} items={snapshot.sources}/>
        <Breakdown title="Appareils · sessions actives échantillonnées" icon={Smartphone} items={snapshot.devices}/>
        <section className={styles.panel}><div className={styles.cardHead}><h3>Pages et routes observées</h3><button className={styles.linkButton} onClick={()=>setTab('journeys')}>Détails <ChevronRight size={12}/></button></div><RouteInsightTable snapshot={{...snapshot,routeInsights:snapshot.routeInsights.slice(0,7)}}/></section>
        <section className={styles.panel}><div className={styles.cardHead}><h3>Santé & couverture</h3><Link href="/angelcare-marketplace/admin/analytics/data-quality">Diagnostic</Link></div><div className={styles.r13Facts}>
        <div><span>Événements · fenêtre</span><strong>{health?.eventsWindow ?? '—'}</strong></div><div><span>Événements chargés</span><strong>{snapshot.observedEvents ?? '—'}</strong></div>
        <div><span>Sessions · fenêtre</span><strong>{health?.sessionsWindow ?? '—'}</strong></div><div><span>Dossiers disponibles</span><strong>{snapshot.sessionsLive.length}</strong></div>
        <div><span>Dernier signal de page</span><strong>{health?.lastPageSignalAt ? formatAgo(health.lastPageSignalAt) : '—'}</strong></div><div><span>Couverture de l’aperçu</span><strong>{snapshot.truncated?'Partielle':'Échantillon complet'}</strong></div><div><span>Autorité de synthèse</span><strong>{health?.summaryMode==='minute_rollup'?'Agrégats minute R14':health?.summaryMode==='legacy'?'Transition R13/R14':'Indisponible'}</strong></div>
        <div><span>Erreurs API / ressources</span><strong>{snapshot.apiFailures} / {snapshot.resourceErrors}</strong></div></div></section>
        <section className={styles.panel}><div className={styles.cardHead}><h3>Alertes & anomalies</h3><button className={styles.linkButton} onClick={()=>setTab('alerts')}>Toutes</button></div><div className={styles.r13Facts}>{snapshot.alerts.slice(0,6).map(a=><div key={a.id}><span><AlertTriangle size={12}/> {a.title}</span><strong>{a.value}</strong></div>)}{!snapshot.alerts.length?<p>Aucune alerte calculée.</p>:null}</div></section>
        <Funnel title="Commerce · sessions observées" stages={snapshot.commerceFunnel}/>
        <section className={styles.panel}><div className={styles.cardHead}><h3>Évolution des signaux de page</h3><span>Par heure</span></div><div className={styles.r13Trend}>{health?.timeline.map(t=><div key={t.bucket} title={new Date(t.bucket).toLocaleString('fr-FR')+' : '+t.signals}><b style={{height:Math.max(2,100*t.signals/Math.max(1,...health.timeline.map(v=>v.signals)))+'%'}}/><small>{new Date(t.bucket).getHours()}h</small></div>)}</div>{!health?.timeline.length?<p className={styles.r13Empty}>Aucune série disponible.</p>:null}</section>
        <Breakdown title="Intentions · sessions observées" icon={Target} items={snapshot.intents.map(item=>({...item,key:intentLabel(item.key)}))}/>
      </div>
      <section className={styles.panel}><VisitorToolbar filtered={filtered.length} snapshot={snapshot} query={query} setQuery={setQuery} country={country} setCountry={setCountry} device={device} setDevice={setDevice} intent={intent} setIntent={setIntent} segment={segment} setSegment={setSegment} reset={()=>{setQuery('');setCountry('all');setDevice('all');setIntent('all');setSegment('all')}}/><SegmentBar segment={segment} setSegment={setSegment}/><VisitorTable sessions={filtered.slice(0,50)} onOpen={setSelected} compare={compare} onCompare={setCompare}/><button className={styles.linkButton} onClick={()=>setTab('visitors')}>Toutes les sessions de l’échantillon <ChevronRight size={14}/></button><small>{activeSessions.length} actives dans l’aperçu · <button className={styles.linkButton} onClick={()=>setTab('ledger')}>Ouvrir le registre intégral R14</button></small></section>
    </> : null}

    {tab === 'visitors' ? <section className={styles.panel}>
      <VisitorToolbar filtered={filtered.length} snapshot={snapshot} query={query} setQuery={setQuery} country={country} setCountry={setCountry} device={device} setDevice={setDevice} intent={intent} setIntent={setIntent} segment={segment} setSegment={setSegment} reset={() => { setQuery(''); setCountry('all'); setDevice('all'); setIntent('all'); setSegment('all') }}/>
      <SegmentBar segment={segment} setSegment={setSegment}/>
      {compareSessions.length >= 2 ? <CompareSessions sessions={compareSessions} clear={() => setCompare([])}/> : null}
      <VisitorTable sessions={filtered} onOpen={setSelected} compare={compare} onCompare={setCompare}/>
    </section> : null}

    {tab === 'journeys' ? <JourneysPanel snapshot={snapshot} sessions={filtered} onOpen={setSelected}/> : null}
    {tab === 'commerce' ? <CommercePanel snapshot={snapshot} sessions={filtered} onOpen={setSelected}/> : null}
    {tab === 'discovery' ? <DiscoveryPanel snapshot={snapshot} sessions={filtered} onOpen={setSelected}/> : null}
    {tab === 'experience' ? <ExperiencePanel sessions={filtered} onOpen={setSelected}/> : null}
    {tab === 'performance' ? <PerformancePanel snapshot={snapshot} sessions={filtered} onOpen={setSelected}/> : null}
    {tab === 'errors' ? <ErrorsPanel sessions={filtered.filter((s) => s.errors + s.apiFailures + s.resourceErrors > 0)} onOpen={setSelected}/> : null}
    {tab === 'alerts' ? <AlertsPanel snapshot={snapshot}/> : null}
    {tab === 'capabilities' ? <CapabilitiesPanel/> : null}

    </main>{record?<XrayRecordDrawer record={record} onClose={()=>setRecord(null)} onSession={session=>{setRecord(null);setSelected(session)}} onLedger={(code,session)=>{setRecord(null);setLedgerCountry(code);setLedgerSession(session||'');setTab('ledger')}}/>:null}{selected ? <SessionDrawer session={selected} follow={follow} setFollow={setFollow} onClose={() => { setSelected(null); setFollow(false) }}/> : null}
    </div>
  </div>
}

function Kpi({ icon: Icon, label, value, note, emphasis = false, risk = false }: { icon: typeof Eye; label: string; value: string | number; note: string; emphasis?: boolean; risk?: boolean }) {
  return <article className={styles.kpi} data-emphasis={emphasis} data-risk={risk}><div className={styles.kpiIcon}><Icon size={17}/></div><div><small>{label}</small><strong>{value}</strong><span>{note}</span></div></article>
}

function AlertStrip({ alerts, onOpen }: { alerts: XraySummary['alerts']; onOpen: () => void }) {
  const critical = alerts.find((item) => item.level === 'critical') || alerts.find((item) => item.level === 'warning') || alerts[0]
  if (!critical) return null
  return <button className={styles.alertStrip} data-level={critical.level} onClick={onOpen}><div><BellRing size={16}/><strong>{critical.title}</strong><span>{critical.detail}</span></div><ChevronRight size={16}/></button>
}

function SegmentBar({ segment, setSegment }: { segment: Segment; setSegment: (value: Segment) => void }) {
  const values: Array<[Segment, string]> = [['all', 'Tous'], ['active', 'Live'], ['returning', 'Returning'], ['known', 'Clients'], ['high-intent', 'High intent'], ['friction', 'Friction'], ['errors', 'Errors'], ['sanila', 'SANILA'], ['checkout', 'Checkout'], ['booking', 'Booking']]
  return <div className={styles.segmentBar}>{values.map(([key, label]) => <button key={key} className={segment === key ? styles.segmentActive : ''} onClick={() => setSegment(key)}>{label}</button>)}</div>
}

function VisitorToolbar(props: { filtered: number; snapshot: XraySummary; query: string; setQuery: (v: string) => void; country: string; setCountry: (v: string) => void; device: string; setDevice: (v: string) => void; intent: string; setIntent: (v: string) => void; segment: Segment; setSegment: (v: Segment) => void; reset: () => void }) {
  return <div className={styles.visitorToolbar}><div><small>SESSION EXPLORER · CROSS-SESSION AWARE</small><h2>{props.filtered} sessions visibles</h2></div><div className={styles.filters}><label><Search size={14}/><input value={props.query} onChange={(event) => props.setQuery(event.target.value)} placeholder="IP, ville, route, campagne, visitor…"/></label><select value={props.country} onChange={(event) => props.setCountry(event.target.value)}><option value="all">Tous pays</option>{props.snapshot.countries.map((item) => <option value={item.code} key={item.code}>{countryName(item.code)} · {item.count}</option>)}</select><select value={props.device} onChange={(event) => props.setDevice(event.target.value)}><option value="all">Tous appareils</option><option value="desktop">Desktop</option><option value="mobile">Mobile</option><option value="tablet">Tablet</option></select><select value={props.intent} onChange={(event) => props.setIntent(event.target.value)}><option value="all">Toutes intentions</option>{props.snapshot.intents.map((item) => <option value={item.key} key={item.key}>{intentLabel(item.key)} · {item.count}</option>)}</select><button onClick={props.reset}><Filter size={14}/> Reset</button></div></div>
}

function VisitorTable({ sessions, onOpen, compare, onCompare }: { sessions: XraySession[]; onOpen: (session: XraySession) => void; compare: string[]; onCompare: (value: string[]) => void }) {
  const toggle = (key: string) => onCompare(compare.includes(key) ? compare.filter((x) => x !== key) : [...compare.slice(-9), key])
  return <div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>Cmp</th><th>Live</th><th>Visiteur</th><th>Réseau</th><th>Appareil</th><th>Source</th><th>Page actuelle</th><th>Scores</th><th>Intent</th><th/></tr></thead><tbody>{sessions.length ? sessions.map((session) => {
    const Device = deviceIcon(session.device.class)
    return <tr key={session.sessionKey} onClick={event=>{if(!(event.target as HTMLElement).closest('button,a,input,label'))onOpen(session)}} style={{cursor:'pointer'}}><td><input type="checkbox" aria-label="Comparer" checked={compare.includes(session.sessionKey)} onChange={() => toggle(session.sessionKey)}/></td><td><span className={session.active ? styles.activePulse : styles.inactivePulse}/>{formatAgo(session.lastSeen)}</td><td><div className={styles.identityCell}><span><CountryFlag code={session.network.countryCode}/></span><div><strong>{session.known ? 'Client connu' : 'Visiteur anonyme'}</strong><small>{session.network.city || session.network.country || 'Localisation indisponible'} · {session.visitorKey.slice(0, 12)}</small></div></div></td><td><strong className={styles.mono}>{maskedIp(session.network.ip)}</strong><small>{session.network.asn || session.network.region || countryName(session.network.countryCode)}</small></td><td><div className={styles.deviceCell}><Device size={15}/><div><strong>{session.device.class}</strong><small>{session.device.browser} · {session.device.os}</small></div></div></td><td><strong>{prettySource(session.traffic.source)}</strong><small>{session.traffic.campaign || session.traffic.medium || '—'}</small></td><td><strong>{routeFamily(session.currentPage)}</strong><small className={styles.routeText}>{session.currentPage}</small></td><td><ScorePills session={session}/></td><td><span className={styles.intent} data-intent={session.intent}>{intentLabel(session.intent)}</span></td><td><button className={styles.rowAction} onClick={() => onOpen(session)} aria-label="Ouvrir X-Ray"><Eye size={15}/></button></td></tr>
  }) : <tr><td colSpan={10}><div className={styles.empty}><Eye size={20}/><strong>Aucune session pour ces filtres.</strong><span>Les nouveaux événements apparaîtront ici automatiquement.</span></div></td></tr>}</tbody></table></div>
}

function ScorePills({ session }: { session: XraySession }) {
  return <div className={styles.scorePills}><span data-score={session.scores.intent.value >= 70 ? 'high' : 'normal'}>I {session.scores.intent.value}</span><span>E {session.scores.engagement.value}</span><span data-score={session.scores.friction.value >= 30 ? 'risk' : 'normal'}>F {session.scores.friction.value}</span></div>
}

function Breakdown({ title, icon: Icon, items, countryFlags=false }: { title: string; icon: typeof Route; items: Array<{ key: string; count: number }>;countryFlags?:boolean }) {
  const max = Math.max(1, ...items.map((item) => item.count))
  return <article className={styles.breakdown}><div className={styles.cardHead}><div><small>BREAKDOWN</small><h3>{title}</h3></div><Icon size={17}/></div><div className={styles.barList}>{items.slice(0, 9).map((item) => <div key={item.key}><div><span>{countryFlags?<CountryLabel code={item.key}/>:item.key}</span><strong>{item.count}</strong></div><i><b style={{ width: `${Math.max(5, item.count / max * 100)}%` }}/></i></div>)}</div></article>
}

function CompareSessions({ sessions, clear }: { sessions: XraySession[]; clear: () => void }) {
  return <section className={styles.comparePanel}><div className={styles.cardHead}><div><small>SESSION COMPARE</small><h3>{sessions.length} sessions comparées</h3></div><button className={styles.linkButton} onClick={clear}><X size={13}/> Effacer</button></div><div className={styles.compareGrid}>{sessions.map((session) => <article key={session.sessionKey}><div><span><CountryFlag code={session.network.countryCode}/></span><strong>{session.network.city || countryName(session.network.countryCode)}</strong><em>{session.device.class}</em></div><dl><div><dt>Source</dt><dd>{prettySource(session.traffic.source)}</dd></div><div><dt>Pages</dt><dd>{session.pageViews}</dd></div><div><dt>Durée</dt><dd>{duration(session.durationSeconds)}</dd></div><div><dt>Intent</dt><dd>{session.scores.intent.value}/100</dd></div><div><dt>Friction</dt><dd>{session.scores.friction.value}/100</dd></div><div><dt>API fail</dt><dd>{session.apiFailures}</dd></div></dl></article>)}</div></section>
}

function Funnel({ title, stages }: { title: string; stages: XraySummary['commerceFunnel'] }) {
  const max = Math.max(1, ...stages.map((stage) => stage.sessions))
  return <article className={styles.funnel}><div className={styles.cardHead}><div><small>FUNNEL</small><h3>{title}</h3></div><TrendingUp size={16}/></div>{stages.map((stage, index) => <div key={stage.key} className={styles.funnelStage}><div><span>{index + 1}</span><strong>{stage.label}</strong><em>{stage.sessions} · {stage.rate}%</em></div><i><b style={{ width: `${Math.max(4, stage.sessions / max * 100)}%` }}/></i></div>)}</article>
}

function JourneysPanel({ snapshot, sessions, onOpen }: { snapshot: XraySummary; sessions: XraySession[]; onOpen: (s: XraySession) => void }) {
  return <div className={styles.stack}><section className={styles.funnelGrid}><Funnel title="Commerce" stages={snapshot.commerceFunnel}/><Funnel title="Booking" stages={snapshot.bookingFunnel}/><Funnel title="SANILA Demo" stages={snapshot.sanilaFunnel}/></section><section className={styles.journeyGrid}><article className={styles.panel}><div className={styles.cardHead}><div><small>TOP TRANSITIONS</small><h2>Chemins agrégés</h2></div><Route size={18}/></div><div className={styles.transitionList}>{snapshot.transitions.slice(0, 20).map((item) => <div key={`${item.from}-${item.to}`}><span>{item.from.replace('/angelcare-marketplace', '') || '/'}</span><ArrowRight size={12}/><strong>{item.to.replace('/angelcare-marketplace', '') || '/'}</strong><em>{item.count}</em></div>)}</div></article><article className={styles.panel}><div className={styles.cardHead}><div><small>ROUTE XRAY</small><h2>Pages observées</h2></div><Layers3 size={18}/></div><RouteInsightTable snapshot={snapshot}/></article></section><section className={styles.panel}><div className={styles.cardHead}><div><small>SESSION PATHWAYS</small><h2>Parcours individuels</h2></div><Fingerprint size={18}/></div><div className={styles.pathwayGrid}>{sessions.slice(0, 36).map((session) => <button key={session.sessionKey} className={styles.pathCard} onClick={() => onOpen(session)}><div className={styles.pathTop}><span><CountryFlag code={session.network.countryCode}/> {session.network.city || session.network.country || 'Inconnu'}</span><span>{formatAgo(session.lastSeen)}</span></div><strong>{session.landingPage}</strong><div className={styles.pathLine}>{[...session.pathway].reverse().filter((event) => event.kind === 'page_view' || event.kind === 'session_start').slice(0, 8).map((event, index) => <span key={event.id}>{index ? <ChevronRight size={11}/> : null}<em>{event.pathname.replace('/angelcare-marketplace', '') || '/'}</em></span>)}</div><div className={styles.pathStats}><span>{session.pageViews} pages</span><span>{duration(session.durationSeconds)}</span><span>{session.clicks} clics</span><span>I {session.scores.intent.value}</span><span>F {session.scores.friction.value}</span></div></button>)}</div></section></div>
}

function RouteInsightTable({ snapshot }: { snapshot: XraySummary }) {
  return <div className={styles.routeInsightTable}>{snapshot.routeInsights.slice(0, 20).map((item) => <a key={item.route} href={item.route} target="_blank" rel="noreferrer"><div><strong>{item.route.replace('/angelcare-marketplace', '') || '/'}</strong><small>{item.sessions} sessions · {item.active} live</small></div><span>{item.avgScroll}% scroll</span><span>{item.avgLcpMs ? `${item.avgLcpMs}ms LCP` : 'LCP —'}</span><span data-risk={item.errors + item.apiFailures > 0}>{item.errors + item.apiFailures} err</span><ArrowUpRight size={13}/></a>)}</div>
}

function CommercePanel({ snapshot, sessions, onOpen }: { snapshot: XraySummary; sessions: XraySession[]; onOpen: (s: XraySession) => void }) {
  const commerce = sessions.filter((s) => s.businessEvents > 0 || ['product','service','course','cart','checkout','booking','order','quote','demo'].includes(s.intent))
  return <div className={styles.stack}><section className={styles.kpiGridMax}><Kpi icon={ShoppingBag} label="Panier" value={snapshot.carts} note="sessions avec intention panier"/><Kpi icon={Target} label="Checkout" value={snapshot.checkouts} note="checkout observé"/><Kpi icon={BookOpenCheck} label="Booking" value={snapshot.bookings} note="réservation observée"/><Kpi icon={CheckCircle2} label="Orders" value={snapshot.orders} note="événements order canoniques"/><Kpi icon={TrendingUp} label="Revenue attaché" value={snapshot.revenue ? money(snapshot.revenue, snapshot.currency || 'MAD') : '—'} note="uniquement si retourné par l'autorité"/><Kpi icon={Sparkles} label="SANILA demos" value={snapshot.demos} note="intentions / submissions"/></section><section className={styles.funnelGrid}><Funnel title="Commerce" stages={snapshot.commerceFunnel}/><Funnel title="Booking" stages={snapshot.bookingFunnel}/><Funnel title="SANILA" stages={snapshot.sanilaFunnel}/></section><section className={styles.panel}><div className={styles.cardHead}><div><small>CANONICAL BUSINESS BRIDGE</small><h2>Sessions business observées</h2></div><ShoppingBag size={18}/></div><BusinessSessionList sessions={commerce} onOpen={onOpen}/></section></div>
}

function BusinessSessionList({ sessions, onOpen }: { sessions: XraySession[]; onOpen: (s: XraySession) => void }) {
  return <div className={styles.businessList}>{sessions.slice(0, 60).map((session) => <button key={session.sessionKey} onClick={() => onOpen(session)}><span><CountryFlag code={session.network.countryCode}/></span><div><strong>{intentLabel(session.intent)} · {session.currentPage}</strong><small>{session.businessEvents} business events · {session.apiFailures} API fail · {session.revenue ? money(session.revenue, session.currency || 'MAD') : 'revenu non attaché'}</small></div><ScorePills session={session}/><ChevronRight size={15}/></button>)}</div>
}

function DiscoveryPanel({ snapshot, sessions, onOpen }: { snapshot: XraySummary; sessions: XraySession[]; onOpen: (s: XraySession) => void }) {
  const searchSessions = sessions.filter((s) => s.searches > 0 || s.intent === 'search')
  const zeroResults = searchSessions.filter((s) => s.pathway.some((event) => event.kind === 'search_result' && numMeta(event.metadata.resultCount) === 0))
  return <div className={styles.stack}><section className={styles.breakdownGrid}><Breakdown title="Sources" icon={Globe2} items={snapshot.sources}/><Breakdown title="Campagnes" icon={Target} items={snapshot.campaigns.length ? snapshot.campaigns : [{ key: 'Aucune campagne UTM', count: 0 }]}/><Breakdown title="Pays live" countryFlags icon={MapPin} items={snapshot.countries.map((x) => ({ key: x.code, count: x.count }))}/></section><section className={styles.kpiGridMax}><Kpi icon={Search} label="Search events" value={snapshot.searches} note={`${searchSessions.length} sessions`}/><Kpi icon={AlertTriangle} label="Zero results" value={zeroResults.length} note="résultat count=0 détecté" risk={zeroResults.length > 0}/><Kpi icon={Route} label="Sources" value={snapshot.sources.length} note="canaux observés"/><Kpi icon={Target} label="Campaigns" value={snapshot.campaigns.length} note="utm_campaign distinctes"/></section><section className={styles.panel}><div className={styles.cardHead}><div><small>SEARCH & DISCOVERY</small><h2>Sessions de découverte</h2></div><Search size={18}/></div><BusinessSessionList sessions={searchSessions} onOpen={onOpen}/></section></div>
}

function ExperiencePanel({ sessions, onOpen }: { sessions: XraySession[]; onOpen: (s: XraySession) => void }) {
  const clicks = sessions.flatMap((session) => session.pathway.filter((event) => event.kind === 'click').map((event) => ({ session, x: numMeta(event.metadata.xPct), y: numMeta(event.metadata.yPct), label: event.label })).filter((x) => x.x >= 0 && x.y >= 0))
  const scrolls = [25, 50, 75, 100].map((depth) => ({ depth, count: sessions.filter((session) => session.maxScroll >= depth).length }))
  const friction = [...sessions].sort((a, b) => b.scores.friction.value - a.scores.friction.value).filter((s) => s.scores.friction.value > 0).slice(0, 30)
  return <div className={styles.stack}><section className={styles.experienceGrid}><article className={styles.panel}><div className={styles.cardHead}><div><small>PRIVACY-SAFE CLICK DENSITY</small><h2>Heatmap agrégée viewport</h2></div><MousePointer2 size={18}/></div><div className={styles.heatmap}>{clicks.slice(0, 700).map((item, index) => <i key={`${item.session.sessionKey}-${index}`} title={item.label} style={{ left: `${item.x}%`, top: `${item.y}%`, opacity: .18 + Math.min(.65, index / Math.max(1, clicks.length)) }}/>) }<span>Aucune valeur de champ · aucune vidéo · points normalisés</span></div></article><article className={styles.panel}><div className={styles.cardHead}><div><small>SCROLL DEPTH</small><h2>Lecture des pages</h2></div><Eye size={18}/></div><div className={styles.scrollCurve}>{scrolls.map((item) => <div key={item.depth}><span>{item.depth}%</span><i><b style={{ width: `${sessions.length ? item.count / sessions.length * 100 : 0}%` }}/></i><strong>{item.count}</strong></div>)}</div></article></section><section className={styles.panel}><div className={styles.cardHead}><div><small>FRICTION XRAY</small><h2>Sessions à inspecter</h2></div><Zap size={18}/></div><div className={styles.frictionList}>{friction.length ? friction.map((session) => <button key={session.sessionKey} onClick={() => onOpen(session)}><span><CountryFlag code={session.network.countryCode}/></span><div><strong>Friction {session.scores.friction.value}/100 · {session.currentPage}</strong><small>{session.rageClicks} rage · {session.deadClicks} dead · {session.apiFailures} API · {session.formInvalid} invalid</small></div><ChevronRight size={15}/></button>) : <div className={styles.empty}><ShieldCheck size={20}/><strong>Aucune friction détectée.</strong></div>}</div></section></div>
}

function PerformancePanel({ snapshot, sessions, onOpen }: { snapshot: XraySummary; sessions: XraySession[]; onOpen: (s: XraySession) => void }) {
  const degraded = [...sessions].sort((a, b) => a.scores.technical.value - b.scores.technical.value).filter((s) => s.scores.technical.value < 90).slice(0, 30)
  return <div className={styles.stack}><section className={styles.kpiGridMax}><Kpi icon={Gauge} label="LCP moyen" value={`${snapshot.avgLcpMs} ms`} note="Largest Contentful Paint" risk={snapshot.avgLcpMs > 4000}/><Kpi icon={MousePointer2} label="INP moyen" value={`${snapshot.avgInpMs} ms`} note="Interaction to Next Paint" risk={snapshot.avgInpMs > 500}/><Kpi icon={Network} label="API moyen" value={`${snapshot.avgApiMs} ms`} note="latence same-origin observée"/><Kpi icon={AlertTriangle} label="API failures" value={snapshot.apiFailures} note="status ≥ 400" risk={snapshot.apiFailures > 0}/><Kpi icon={Code2} label="Resource errors" value={snapshot.resourceErrors} note="img/script/css" risk={snapshot.resourceErrors > 0}/><Kpi icon={Cpu} label="Routes lentes" value={snapshot.routeInsights.filter((x) => x.avgLcpMs > 4000).length} note="LCP moyen > 4s"/></section><section className={styles.journeyGrid}><article className={styles.panel}><div className={styles.cardHead}><div><small>ROUTE PERFORMANCE</small><h2>Routes à surveiller</h2></div><Gauge size={18}/></div><RouteInsightTable snapshot={snapshot}/></article><article className={styles.panel}><div className={styles.cardHead}><div><small>TECHNICAL SESSION QUALITY</small><h2>Sessions dégradées</h2></div><Cpu size={18}/></div><div className={styles.frictionList}>{degraded.map((session) => <button key={session.sessionKey} onClick={() => onOpen(session)}><span>{session.scores.technical.value}</span><div><strong>{session.currentPage}</strong><small>{session.apiFailures} API · {session.errors} JS · INP {session.maxInpMs}ms</small></div><ChevronRight size={15}/></button>)}</div></article></section></div>
}

function ErrorsPanel({ sessions, onOpen }: { sessions: XraySession[]; onOpen: (session: XraySession) => void }) {
  return <section className={styles.panel}><div className={styles.cardHead}><div><small>FAILURE CORRELATION XRAY</small><h2>Erreurs, API et ressources corrélées au parcours</h2></div><AlertTriangle size={18}/></div>{sessions.length ? <div className={styles.errorList}>{sessions.map((session) => <button key={session.sessionKey} onClick={() => onOpen(session)}><span><CountryFlag code={session.network.countryCode}/></span><div><strong>{session.errors} JS · {session.apiFailures} API · {session.resourceErrors} resource · {session.currentPage}</strong><small>{session.device.browser} · {session.device.os} · {prettySource(session.traffic.source)} · Technical {session.scores.technical.value}/100</small></div><ChevronRight size={16}/></button>)}</div> : <div className={styles.empty}><ShieldCheck size={22}/><strong>Aucune erreur technique dans la fenêtre sélectionnée.</strong></div>}</section>
}

function AlertsPanel({ snapshot }: { snapshot: XraySummary }) {
  return <section className={styles.panel}><div className={styles.cardHead}><div><small>DETERMINISTIC ALERT CENTER</small><h2>Signaux qui demandent l'œil opérateur</h2></div><BellRing size={18}/></div><div className={styles.alertList}>{snapshot.alerts.map((alert) => <article key={alert.id} data-level={alert.level}><div><span/><strong>{alert.title}</strong><small>{alert.detail}</small></div><em>{alert.value}</em>{alert.workspaceHref ? <a href={alert.workspaceHref} target="_blank" rel="noreferrer">Workspace <ArrowUpRight size={12}/></a> : null}</article>)}</div></section>
}

function CapabilitiesPanel() {
  const total = capabilities.reduce((sum, [, items]) => sum + items.length, 0)
  return <section className={styles.panel}><div className={styles.cardHead}><div><small>XRAY MAX CAPABILITY REGISTER</small><h2>{total} capacités exposées / certifiables</h2></div><Sparkles size={18}/></div><div className={styles.capabilityGrid}>{capabilities.map(([group, items]) => <article key={group}><div><CircleDot size={14}/><strong>{group}</strong><span>{items.length}</span></div><ul>{items.map((item) => <li key={item}><ShieldCheck size={12}/>{item}</li>)}</ul></article>)}</div></section>
}

function SessionDrawer({ session, follow, setFollow, onClose }: { session: XraySession; follow: boolean; setFollow: (v: boolean) => void; onClose: () => void }) {
  const Device = deviceIcon(session.device.class)
  const [copied, setCopied] = useState(false)
  const [revealIp, setRevealIp] = useState(false)
  const [drawerTab, setDrawerTab] = useState<'session'|'journey'|'commerce'|'technical'|'visitor'>('session')
  const [visitor, setVisitor] = useState<XrayVisitorProfile | null>(null)
  const [visitorLoading, setVisitorLoading] = useState(false)
  const copy = async () => { await navigator.clipboard.writeText(session.sessionKey); setCopied(true); window.setTimeout(() => setCopied(false), 1200) }
  useEffect(() => {
    setVisitor(null)
    if (!session.visitorKey) return
    setVisitorLoading(true)
    void fetch(`/api/angelcare-marketplace/analytics/xray/visitor/${encodeURIComponent(session.visitorKey)}`, { cache: 'no-store', credentials: 'same-origin' })
      .then((res) => res.json() as Promise<ApiEnvelope<XrayVisitorProfile | null>>)
      .then((body) => setVisitor(body.data || null)).catch(() => setVisitor(null)).finally(() => setVisitorLoading(false))
  }, [session.visitorKey])
  const business = session.pathway.filter((event) => event.kind === 'business_event')
  const api = session.pathway.filter((event) => event.kind === 'api_call')
  const technical = session.pathway.filter((event) => ['error','resource_error','api_call','performance','web_vital','rage_click','dead_click','form_invalid'].includes(event.kind))
  return <div className={styles.drawerBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><aside className={styles.drawer} aria-label="Visitor X-Ray MAX">
    <div className={styles.drawerHead}><div><small>VISITOR SESSION XRAY MAX</small><h2><CountryFlag code={session.network.countryCode}/> {session.network.city || session.network.country || 'Visiteur'}</h2><p>{session.known ? 'Client connu' : 'Visiteur anonyme'} · actif il y a {formatAgo(session.lastSeen)} · Intent {session.scores.intent.value}/100</p></div><button onClick={onClose}><X size={18}/></button></div>
    <div className={styles.drawerActions}><button className={follow ? styles.actionActive : ''} onClick={() => setFollow(!follow)}>{follow ? <Pause size={12}/> : <Play size={12}/>} {follow ? 'Suivi live actif' : 'Follow live'}</button><button onClick={() => void copy()}>{copied ? 'Copié' : 'Copier Session ID'}</button><a href={session.currentPage} target="_blank" rel="noreferrer">Ouvrir route <ArrowUpRight size={13}/></a>{session.customerAccountId ? <a href={`/angelcare-marketplace/admin/customers/${session.customerAccountId}`} target="_blank" rel="noreferrer">Ouvrir client <ArrowUpRight size={13}/></a> : null}</div>
    <div className={styles.drawerTabs}>{(['session','journey','commerce','technical','visitor'] as const).map((key) => <button key={key} className={drawerTab === key ? styles.drawerTabActive : ''} onClick={() => setDrawerTab(key)}>{key === 'visitor' ? 'Visitor 360' : key}</button>)}</div>
    <div className={styles.drawerBody}>
      <section className={styles.drawerHero}><div><span className={session.active ? styles.activePulse : styles.inactivePulse}/><small>Session</small><strong>{duration(session.durationSeconds)}</strong></div><div><Target size={16}/><small>Intent</small><strong>{session.scores.intent.value}</strong></div><div><MousePointer2 size={16}/><small>Engagement</small><strong>{session.scores.engagement.value}</strong></div><div><Zap size={16}/><small>Friction</small><strong>{session.scores.friction.value}</strong></div></section>

      {drawerTab === 'session' ? <>
        <DetailSection title="Réseau & localisation" icon={Globe2} rows={[[revealIp ? 'IP complète' : 'IP masquée', revealIp ? session.network.ip || 'Non exposée' : maskedIp(session.network.ip)], ['IP hash', session.network.ipHash || '—'], ['Pays', <CountryLabel code={session.network.countryCode}/>], ['Région', session.network.region || '—'], ['Ville', session.network.city || '—'], ['Lat/Lon', session.network.latitude != null && session.network.longitude != null ? `${session.network.latitude}, ${session.network.longitude}` : '—'], ['ASN', session.network.asn || '—'], ['Réseau', session.network.networkOrganization || '—'], ['Edge', session.network.edge || '—'], ['Forwarded', session.network.forwarded ? 'Oui' : 'Non']]}/>
        <button className={styles.revealButton} onClick={() => setRevealIp((v) => !v)}><Eye size={12}/>{revealIp ? 'Masquer IP' : 'Révéler IP'}</button>
        <DetailSection title="Appareil" icon={Device} rows={[[ 'Classe', session.device.class], ['OS', session.device.os], ['Navigateur', `${session.device.browser} ${session.device.browserVersion}`], ['Plateforme', session.device.platform], ['Modèle', session.device.model || '—'], ['Écran', session.device.screen], ['Viewport', session.device.viewport], ['DPR', String(session.device.dpr)], ['Touch', session.device.touch ? 'Oui' : 'Non'], ['Connexion', session.device.connection], ['Mémoire', session.device.memoryGb ? `${session.device.memoryGb} GB` : '—'], ['CPU', session.device.cores ? `${session.device.cores} cores` : '—'], ['Langue', session.device.language], ['Timezone', session.device.timezone]]}/>
        <DetailSection title="Acquisition" icon={Route} rows={[[ 'Source', prettySource(session.traffic.source)], ['Medium', session.traffic.medium || '—'], ['Campagne', session.traffic.campaign || '—'], ['Content', session.traffic.content || '—'], ['Term', session.traffic.term || '—'], ['Referrer', session.traffic.referrer || 'Direct'], ['Domaine', session.traffic.referrerDomain || '—'], ['Landing', session.landingPage], ['First touch', session.firstTouch ? prettySource(session.firstTouch.source) : '—'], ['Last touch', session.lastTouch ? prettySource(session.lastTouch.source) : '—']]}/>
      </> : null}

      {drawerTab === 'journey' ? <Timeline title="Pathway complet" events={session.pathway}/> : null}
      {drawerTab === 'commerce' ? <><DetailSection title="Business truth" icon={ShoppingBag} rows={[[ 'Business events', String(session.businessEvents)], ['Orders', String(session.orders)], ['Booking confirmés', String(session.bookingsConfirmed)], ['Checkout complétés', String(session.checkoutsCompleted)], ['Demo submissions', String(session.demoSubmissions)], ['Revenue attaché', session.revenue ? money(session.revenue, session.currency || 'MAD') : '—']]}/><Timeline title="Business events" events={business}/><Timeline title="API calls" events={api}/></> : null}
      {drawerTab === 'technical' ? <><DetailSection title="Qualité technique" icon={Gauge} rows={[[ 'Technical score', `${session.scores.technical.value}/100`], ['API avg', `${session.avgApiMs} ms`], ['API failures', String(session.apiFailures)], ['JS errors', String(session.errors)], ['Resource errors', String(session.resourceErrors)], ['INP max', `${session.maxInpMs} ms`], ['Long tasks', `${session.longTaskMs} ms`], ['Rage clicks', String(session.rageClicks)], ['Dead clicks', String(session.deadClicks)], ['Invalid form', String(session.formInvalid)]]}/><Timeline title="Technical timeline" events={technical}/></> : null}
      {drawerTab === 'visitor' ? <Visitor360 profile={visitor} loading={visitorLoading}/> : null}
    </div>
  </aside></div>
}

function Visitor360({ profile, loading }: { profile: XrayVisitorProfile | null; loading: boolean }) {
  if (loading) return <div className={styles.empty}><RefreshCw className={styles.spin} size={20}/><strong>Construction Visitor 360…</strong></div>
  if (!profile) return <div className={styles.empty}><Fingerprint size={20}/><strong>Historique Visitor 360 indisponible.</strong></div>
  return <div className={styles.stack}><section className={styles.visitor360Hero}><div><small>First seen</small><strong>{new Date(profile.firstSeen).toLocaleDateString('fr-FR')}</strong></div><div><small>Sessions 90j</small><strong>{profile.sessions}</strong></div><div><small>Pages</small><strong>{profile.pageViews}</strong></div><div><small>Conversions</small><strong>{profile.conversions}</strong></div><div><small>Revenue</small><strong>{profile.revenue ? money(profile.revenue, profile.currency || 'MAD') : '—'}</strong></div></section><section className={styles.breakdownGrid}><Breakdown title="Pays" countryFlags icon={Globe2} items={profile.countries}/><Breakdown title="Devices" icon={Smartphone} items={profile.devices}/><Breakdown title="Sources" icon={Route} items={profile.sources}/></section><section className={styles.detailSection}><div className={styles.sectionTitle}><Fingerprint size={15}/><strong>Sessions récentes</strong><span>{profile.recentSessions.length}</span></div><div className={styles.miniSessions}>{profile.recentSessions.map((session) => <div key={session.sessionKey}><span><CountryFlag code={session.network.countryCode}/></span><div><strong>{session.currentPage}</strong><small>{new Date(session.lastSeen).toLocaleString('fr-FR')} · {duration(session.durationSeconds)} · I {session.scores.intent.value}</small></div></div>)}</div></section></div>
}

function Timeline({ title, events }: { title: string; events: XraySession['pathway'] }) {
  return <section className={styles.timelineSection}><div className={styles.sectionTitle}><Activity size={15}/><strong>{title}</strong><span>{events.length}</span></div>{events.length ? <div className={styles.timeline}>{events.map((event) => <div key={event.id}><span className={styles.timelineDot}/><time>{new Date(event.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</time><div><details><summary><strong>{event.label}</strong></summary><small>{event.pathname} · {event.kind} · {event.id}</small><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(event.metadata,null,2)}</pre></details></div><em>{intentLabel(event.intent)}</em></div>)}</div> : <div className={styles.empty}><Activity size={18}/><strong>Aucun événement dans cette vue.</strong></div>}</section>
}

function DetailSection({ title, icon: Icon, rows }: { title: string; icon: typeof Globe2; rows: Array<[string, import('react').ReactNode]> }) {
  return <section className={styles.detailSection}><div className={styles.sectionTitle}><Icon size={15}/><strong>{title}</strong></div><dl>{rows.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl></section>
}
