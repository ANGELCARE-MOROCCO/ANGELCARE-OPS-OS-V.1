'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity, ArrowRight, ArrowUpRight, CircleAlert, Compass, Eye, Fingerprint,
  Globe2, Layers3, MapPinned, MousePointer2, RadioTower, Radar, ShieldCheck,
  ShoppingCart, Signal, Target, UsersRound, Zap,
} from 'lucide-react'
import { CountryFlag, CountryLabel } from './CountryFlagR15'
import { countryName, countryCode, layerLabel, radarCountries, isAggregate, matchLayer } from './radar-model-r15'
import type { RadarLayer, RadarDisplay, Palette } from './radar-model-r15'
import type { RadarVisual } from './GlobalRadarMap'
import type { XraySession, XraySummary } from './types'
import type {RecordSelection} from './XrayRecordDrawer'
import styles from './global-intelligence.module.css'

const GlobalRadarMap = dynamic(() => import('./GlobalRadarMap').then((module) => module.GlobalRadarMap), { ssr: false })
export type { RadarLayer, RadarDisplay } from './radar-model-r15'
export { radarCategory } from './radar-model-r15'

type Props = {
  snapshot: XraySummary
  paused: boolean
  refreshMs: number
  error: string
  onVisitor: (session: XraySession) => void
  onCountry: (country: string) => void
  onLedger: (country: string) => void
  onRecord: (record:RecordSelection)=>void
  onTab: (tab: 'visitors' | 'journeys' | 'commerce' | 'performance' | 'alerts') => void
}

const layers: Array<{ key: RadarLayer; label: string; icon: typeof Globe2 }> = [
  { key: 'origin', label: 'Documents', icon: Globe2 },
  { key: 'pages', label: 'Pages', icon: Activity },
  { key: 'all', label: 'Sessions', icon: UsersRound },
  { key: 'active', label: 'Présence live', icon: Signal },
  { key: 'intent', label: 'Haute intention', icon: Target },
  { key: 'commerce', label: 'Commerce', icon: ShoppingCart },
  { key: 'risk', label: 'Friction / risques', icon: CircleAlert },
]

export function GlobalRadarCommand({ snapshot, paused, refreshMs, error, onVisitor, onCountry, onLedger, onRecord, onTab }: Props) {
  const [layer, setLayer] = useState<RadarLayer>(()=>snapshot.health?.originCountries?.some(c=>countryCode(c.code)!=='??'&&c.signals>0)?'origin':snapshot.health?.pageCountries?.some(c=>countryCode(c.code)!=='??'&&c.signals>0)?'pages':'all')
  const [display, setDisplay] = useState<RadarDisplay>('countries')
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [towerCode, setTowerCode] = useState('all')
  const [feedOpen, setFeedOpen] = useState<'signals' | 'towers'>('towers')
  const [visual,setVisual]=useState<RadarVisual>({palette:'blue',opacity:80,radius:30,motion:true,labels:true,grid:true,tiles:false})
  const [reset,setReset]=useState(0),[expanded,setExpanded]=useState(false),[settings,setSettings]=useState(false),[members,setMembers]=useState<string[]>([]),[countryQuery,setCountryQuery]=useState('')
  const chooseCountry=useCallback((code:string)=>{setTowerCode(code);setMembers([]);setSelectedKey(null);setFeedOpen('towers')},[])
  const chooseGroup=useCallback((group:XraySession[])=>{setMembers(group.map(s=>s.sessionKey));setSelectedKey(group.length===1?group[0].sessionKey:null)},[])
  useEffect(()=>{if(!expanded)return;const close=(e:KeyboardEvent)=>{if(e.key==='Escape')setExpanded(false)};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close)},[expanded])
  const geographic=useMemo(()=>radarCountries(snapshot,layer),[snapshot,layer])
  const aggregate=isAggregate(layer),unit=aggregate?(layer==='origin'?'documents':'signaux'):'sessions'
  const effectiveDisplay=aggregate?'countries':display
  const mapVisual=useMemo(()=>({...visual,motion:visual.motion&&!paused&&!error}),[visual,paused,error])

  const sessions = snapshot.sessionsLive
  const countries=geographic.rows
  const activeCountries=useMemo(()=>[...new Set(sessions.filter(s=>s.active).map(s=>countryCode(s.network.countryCode)).filter(c=>c!=='??'))],[sessions])
  const visible=useMemo(()=>aggregate?[]:sessions.filter(s=>matchLayer(s,layer)&&(towerCode==='all'||countryCode(s.network.countryCode)===towerCode)),[sessions,layer,towerCode,aggregate])
  const countryMembers=useMemo(()=>sessions.filter(s=>countryCode(s.network.countryCode)===towerCode),[sessions,towerCode])
  const selectedMembers=members.map(k=>sessions.find(s=>s.sessionKey===k)).filter((s):s is XraySession=>Boolean(s))
  const filteredCountries=countries.filter(c=>(countryName(c.code)+' '+c.code).toLowerCase().includes(countryQuery.toLowerCase()))
  const currentCount=countries.find(c=>c.code===towerCode)?.count||0
  const total=countries.reduce((n,c)=>n+c.count,0)
  const selected = selectedKey ? sessions.find((session) => session.sessionKey === selectedKey) || null : null
  const knownVisible = visible.filter((session) => session.known).length
  const statusText = snapshot.truncated ? 'Échantillon plafonné' : 'Télémétrie observée'

  return <section className={styles.command+(expanded?' '+styles.radarFullscreen:'')} aria-label="Global Intelligence Command Center">
    <header className={styles.header}>
      <div>
        <div className={styles.eyebrow}><Radar size={15}/> GLOBAL INTELLIGENCE NETWORK <span className={styles.dot}/><span>OPERATIONAL SIGNALS</span></div>
        <h2>La planète, vos visiteurs, chaque signal.</h2>
        <p>Carte géographique réelle et tours de contrôle virtuelles, connectées à la télémétrie Marketplace. Les positions approximatives et non disponibles sont explicitement identifiées.</p>
      </div>
      <div className={styles.headerRight}>
        <div className={styles.readout}><span>ÉTAT DU FLUX</span><strong><span className={styles.dot}/>{statusText}</strong><small>Snapshot : {new Date(snapshot.generatedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</small></div>
        <Link href="/angelcare-marketplace/admin/live-map" className={styles.openLink}>Spatial Operations <ArrowUpRight size={16}/></Link>
      </div>
    </header>

    <div className={styles.pulseStrip}>
      <Pulse icon={UsersRound} label="Actifs dans la fenêtre" value={snapshot.activeNow.toLocaleString('fr-FR')} tint="blue" />
      <Pulse icon={Globe2} label="Pays observés" value={snapshot.countries.filter((country) => country.code !== '??').length.toLocaleString('fr-FR')} tint="violet" />
      <Pulse icon={Fingerprint} label="Identités connues" value={snapshot.known.toLocaleString('fr-FR')} tint="mint" />
      <Pulse icon={Target} label="Intentions fortes" value={sessions.filter((session) => session.scores.intent.value >= 70).length.toLocaleString('fr-FR')} tint="gold" />
      <Pulse icon={Zap} label="Incidents techniques" value={(snapshot.apiFailures + snapshot.errors + snapshot.resourceErrors).toLocaleString('fr-FR')} tint="coral" />
    </div>

    <div className={styles.controls}>
      <div className={styles.layerControls} aria-label="Couches radar">
        {layers.map(({ key, label, icon: Icon }) => <button key={key} type="button" className={layer === key ? styles.activeFilter : ''} onClick={() => {setLayer(key);setTowerCode('all');setMembers([]);setSelectedKey(null);setReset(v=>v+1);if(isAggregate(key))setDisplay('countries')}} aria-pressed={layer === key}><Icon size={14}/>{label}</button>)}
      </div>
      <div className={styles.displayControls}>
        <Layers3 size={15}/>
        <label htmlFor="global-radar-render">Vue géographique</label>
        <select id="global-radar-render" disabled={aggregate} value={effectiveDisplay} onChange={(event) => setDisplay(event.target.value as RadarDisplay)}><option value="countries">Pays / intensité</option><option value="clusters">Clusters</option><option value="points">Individuel</option><option value="heat">Densité</option></select>
        {towerCode !== 'all' ? <button type="button" onClick={() => {chooseCountry('all');setReset(v=>v+1)}}>Effacer <CountryLabel code={towerCode}/> ×</button> : null}
        <button type="button" aria-expanded={settings} onClick={()=>setSettings(v=>!v)}>Paramètres</button>
        <button type="button" onClick={()=>{chooseCountry('all');setReset(v=>v+1)}}>Monde</button>
        <button type="button" aria-pressed={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?'Réduire':'Plein écran'}</button>
      </div>
    </div>
    {settings&&<div className={styles.radarSettings}>
      <label>Palette <select value={visual.palette} onChange={e=>setVisual(v=>({...v,palette:e.target.value as Palette}))}><option value="blue">Bleu</option><option value="mint">Menthe</option><option value="violet">Violet</option></select></label>
      <label>Intensité {visual.opacity}% <input aria-label="Intensité" type="range" min={25} max={100} value={visual.opacity} onChange={e=>setVisual(v=>({...v,opacity:Number(e.target.value)}))}/></label>
      <label>Rayon {visual.radius}px <input aria-label="Rayon" type="range" min={15} max={60} value={visual.radius} onChange={e=>setVisual(v=>({...v,radius:Number(e.target.value)}))}/></label>
      {(['motion','labels','grid','tiles'] as const).map(k=><label key={k}><input type="checkbox" checked={visual[k]} onChange={e=>setVisual(v=>({...v,[k]:e.target.checked}))}/>{{motion:'Motion live',labels:'Drapeaux / noms',grid:'Grille radar',tiles:'Fond OSM optionnel'}[k]}</label>)}
      <button type="button" onClick={()=>setVisual({palette:'blue',opacity:80,radius:30,motion:true,labels:true,grid:true,tiles:false})}>Valeurs par défaut</button>
    </div>}
    <div className={styles.mainGrid}>
      <div className={styles.mapFrame}>
        <div className={styles.mapTop}>
          <div><span className={styles.mapEyebrow}><MapPinned size={14}/> WORLD RADAR / LIVE TELEMETRY</span><strong>{layerLabel[layer]} · {geographic.available?(towerCode==='all'?total:currentCount).toLocaleString('fr-FR')+' '+unit:'—'}</strong></div>
          <div className={styles.liveIndicator}>{!paused&&!error&&<span className={styles.dot}/>} {error?'Lecture en échec':paused?'Pause':refreshMs/1000+'s · '+new Date(snapshot.generatedAt).toLocaleTimeString('fr-FR')}{expanded&&<button type="button" onClick={()=>setExpanded(false)}>Fermer ×</button>}</div>
        </div>
        <div className={styles.mapCanvas}>
          <GlobalRadarMap activeCountries={activeCountries} sessions={visible} totals={countries} available={geographic.available} unit={unit} display={effectiveDisplay} country={towerCode} selectedKey={selectedKey} reset={reset} visual={mapVisual} onCountry={chooseCountry} onGroup={chooseGroup}/>
          <div className={styles.mapOverlay}>{effectiveDisplay==='countries'?<span><i className={styles.intensityRamp} data-palette={visual.palette}/> Intensité relative · {unit}</span>:<><span><span className={styles.legendDot} data-color="blue"/>Présence</span><span><span className={styles.legendDot} data-color="violet"/>Intention</span><span><span className={styles.legendDot} data-color="mint"/>Commerce</span><span><span className={styles.legendDot} data-color="coral"/>Risque</span></>}{mapVisual.motion&&activeCountries.length>0&&<span>Halo · pays avec présence observée</span>}</div>
        </div>
        <div className={styles.mapBottom}>
          <div className={styles.mappingNote}><ShieldCheck size={14}/> <span>{geographic.source} · pays agrégés, positions IP approximatives uniquement</span></div>
          <span>{snapshot.truncated ? 'PÉRIMÈTRE PLAFONNÉ' : 'FENÊTRE D’ANALYSE'} · {snapshot.windowMinutes} MIN</span>
        </div>
        {selected ? <div className={styles.selectedStrip}><span>SESSION SÉLECTIONNÉE</span><strong><CountryFlag code={selected.network.countryCode}/> {selected.network.city || countryName(selected.network.countryCode)} · {selected.known ? 'Identité connue' : 'Anonyme'} · {selected.intent}</strong><button type="button" onClick={() => {setExpanded(false);onVisitor(selected)}}>Ouvrir dossier <ArrowRight size={14}/></button></div> : null}
      </div>

      <aside className={styles.intelligencePanel}>
        {towerCode!=='all'&&<div className={styles.radarInspector}><strong><CountryLabel code={towerCode}/> · {currentCount.toLocaleString('fr-FR')} {unit}</strong><button type="button" onClick={()=>{chooseCountry('all');setReset(v=>v+1)}}>×</button><small>{countryMembers.length} dossiers dans l’aperçu</small>{aggregate?<button type="button" onClick={()=>{setExpanded(false);onRecord({kind:'aggregate',country:towerCode,count:currentCount,unit,minutes:snapshot.windowMinutes})}}>Dossier territorial 360 ↗</button>:null}<button type="button" onClick={()=>{setExpanded(false);onCountry(towerCode)}}>Explorer l’aperçu ↗</button><button type="button" onClick={()=>{setExpanded(false);onLedger(towerCode)}}>Registre intégral ↗</button></div>}
        {selectedMembers.length>0&&<div className={styles.radarInspector}><strong>{selectedMembers.length} sessions du cluster</strong><button type="button" onClick={()=>setMembers([])}>×</button><div className={styles.radarMembers}>{selectedMembers.map(s=><button key={s.sessionKey} type="button" onClick={()=>{setExpanded(false);setSelectedKey(s.sessionKey);onVisitor(s)}}><CountryFlag code={s.network.countryCode}/> {s.sessionKey.slice(0,10)} · {s.currentPage}</button>)}</div></div>}
        <div className={styles.panelModes}>
          <button className={feedOpen === 'signals' ? styles.currentMode : ''} onClick={() => setFeedOpen('signals')}><Activity size={15}/> Radar de signaux</button>
          <button className={feedOpen === 'towers' ? styles.currentMode : ''} onClick={() => setFeedOpen('towers')}><RadioTower size={15}/> Tours mondiales</button>
        </div>
        {feedOpen === 'signals' ? <>
          <div className={styles.panelHeading}><div><span>FLUX ÉVÉNEMENTIEL RÉEL</span><h3>Ce qui se passe, maintenant</h3></div><div className={styles.feedCount}>{snapshot.feed.length} événements</div></div>
          <div className={styles.signalFeed}>
            {snapshot.feed.length === 0 ? <div className={styles.empty}><Signal size={24}/><strong>Aucun événement dans la fenêtre</strong><span>Les signaux apparaissent uniquement lorsqu’ils sont capturés.</span></div> : snapshot.feed.slice(0, 28).map((event) => {
              const session = sessions.find((candidate) => candidate.sessionKey === event.sessionKey)
              return <button type="button" key={event.id} onClick={() => {setExpanded(false);if(session)setSelectedKey(session.sessionKey);onRecord({kind:'event',id:event.id,sessionKey:event.sessionKey})}} className={styles.feedRow}>
                <span className={styles.feedGlyph}><CountryFlag code={event.countryCode}/></span>
                <span className={styles.feedNarrative}><strong>{event.label || event.kind}</strong><small>{event.pathname || 'Route non renseignée'}</small></span>
                <span className={styles.feedMeta}><time>{new Date(event.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</time><em>{event.intent}</em></span>
              </button>
            })}
          </div>
        </> : <>
          <div className={styles.panelHeading}><div><span>TOURS VIRTUELLES PAR TERRITOIRE</span><h3>Présence & pression géographique</h3></div><div className={styles.feedCount}>{countries.length} zones</div></div>
          <input className={styles.radarSearch} aria-label="Rechercher un pays" placeholder="Pays / code ISO" value={countryQuery} onChange={e=>setCountryQuery(e.target.value)}/>
          <div className={styles.towerFeed}>{filteredCountries.length===0?<div className={styles.empty}><small>{geographic.available?'Aucun pays pour ce filtre':'Source géographique indisponible'}</small></div>:filteredCountries.map(c=><button key={c.code} type="button" onClick={()=>{chooseCountry(c.code);if(aggregate){setExpanded(false);onRecord({kind:'aggregate',country:c.code,count:c.count,unit,minutes:snapshot.windowMinutes})}}} className={styles.towerRow+' '+(towerCode===c.code?styles.towerActive:'')}><span className={styles.towerFlag}><CountryFlag code={c.code}/></span><span className={styles.towerInfo}><strong>{countryName(c.code)}</strong><small>{unit} · {total?(100*c.count/total).toFixed(1):'0'}%</small><i><b style={{width:100*c.count/Math.max(1,total)+'%'}}/></i></span><strong className={styles.towerCount}>{c.count.toLocaleString('fr-FR')}</strong><ArrowRight size={13}/></button>)}</div>
        </>}
        <div className={styles.panelFoot}><span><Eye size={14}/> {aggregate?'Requêtes / signaux distincts des sessions':knownVisible+' identifiés dans le filtre'}</span><button onClick={() => {setExpanded(false);onTab('visitors')}}>Visitor 360 <ArrowRight size={14}/></button></div>
      </aside>
    </div>

    <div className={styles.routeDeck}>
      <CommandLink icon={Compass} title="Journey Intelligence" body="Parcours réels, transitions et sorties" action={() => onTab('journeys')} accent="violet"/>
      <CommandLink icon={ShoppingCart} title="Commerce Command" body="Checkout, réservations et conversions" action={() => onTab('commerce')} accent="mint"/>
      <CommandLink icon={MousePointer2} title="Experience & Friction" body="Erreurs, abandons et friction détectée" action={() => onTab('alerts')} accent="coral"/>
      <CommandLink icon={Activity} title="Technical Observatory" body="Performance Web, API et stabilité" action={() => onTab('performance')} accent="blue"/>
    </div>
    <div className={styles.secondaryLinks}><Link href="/angelcare-marketplace/admin/analytics/territories">Territory Analytics <ArrowUpRight size={13}/></Link><Link href="/angelcare-marketplace/admin/analytics/trust">Trust & Security <ArrowUpRight size={13}/></Link><Link href="/angelcare-marketplace/admin/analytics/data-quality">Data Quality Authority <ArrowUpRight size={13}/></Link></div>
  </section>
}

function Pulse({ icon: Icon, label, value, tint }: { icon: typeof Globe2; label: string; value: string; tint: string }) {
  return <div className={styles.pulse} data-tint={tint}><div className={styles.pulseIcon}><Icon size={18}/></div><div><small>{label}</small><strong>{value}</strong></div></div>
}

function CommandLink({ icon: Icon, title, body, accent, action }: { icon: typeof Globe2; title: string; body: string; accent: string; action: () => void }) {
  return <button type="button" className={styles.commandLink} data-accent={accent} onClick={action}><div className={styles.commandLinkIcon}><Icon size={20}/></div><div><strong>{title}</strong><span>{body}</span></div><ArrowUpRight size={17}/></button>
}
