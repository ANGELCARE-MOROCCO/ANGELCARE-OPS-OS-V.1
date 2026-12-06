'use client'
import {PromoSlot} from '../../promo-studio/Runtime'
import {Artwork} from '../../sanila-admin/imagery/Runtime'
import {useState,type ReactNode,type CSSProperties} from 'react'
import Link from '@/angelcare-marketplace/navigation-care-orbit/CareOrbitLink'
import {CUSTOMER_ACCESS,getSanilaPublicPage,sanilaHref} from '../content'
import {DOMAINS,SOLUTIONS,type Batch2Route} from './design'
import {BATCH2_DATA} from './batch2-data'
import {Icon,CTA,Checks,Screen,Mini,Section,Frame,Workflow,ModuleRail,Modules,Solutions,Trust} from './Enterprise'
import s from './enterprise.module.css'
import b from './batch2.module.css'
const get=(route:string)=>getSanilaPublicPage(route)!
const color=(route:string)=>DOMAINS.find(d=>d[0]===route)?.[4]||'#a66b08'
const icon=(route:string)=>DOMAINS.find(d=>d[0]===route)?.[3]||'layers'
const logo='/sanila/sanila-operating-system-logo-white.png'
const photo=(asset:string)=>'/sanila-enterprise/r1/'+asset+'.webp'
function Device({route,children}:{route:Batch2Route;children?:ReactNode}){
 const d=BATCH2_DATA[route]
 return <div className={b.devices}><div className={b.laptop}><Screen route={route}/><div className={b.base}/></div><aside className={b.mobileDevice} aria-label="Aperçu illustratif mobile"><img src={logo} alt="SANILA" width="112" height="40"/><small>Exemple fictif</small><strong>{get(route).nav}</strong>{d.tabs.map((t,i)=><div key={t}><Icon name={[d.icon,'file','users','chart'][i]} size={17}/>{t}</div>)}{children}</aside></div>
}
function Hero2({route}:{route:Batch2Route}){
 const d=BATCH2_DATA[route],p=get(route)
 return <section className={b.hero} data-sanila-enterprise-hero={route}><Artwork slot="opening.hero" section="Hero" label="Photographie de fond" sequence kind="sprite" className={b.backdrop} style={{backgroundImage:'url('+photo(d.asset)+')'}}/><div className={b.heroCopy}><span className={s.eyebrow}>{d.tag}</span><h1>{d.title}</h1><p>{d.lead}</p><Checks items={p.features.slice(0,4)}/><div className={s.actions}><CTA>Demander une démo</CTA><CTA secondary href="#explorer-sanila">{route.startsWith('solutions')?'Explorer la solution':'Explorer le module'}</CTA></div></div><Device route={route}/></section>
}
function MetricRail({route}:{route:Batch2Route}){
 const d=BATCH2_DATA[route],names=[d.icon,'users','calendar','building','chart','alert']
 return <section className={b.metricRail} data-sanila-b2-metrics="true" aria-label="Indicateurs illustratifs"><small>Exemple fictif · indicateurs de démonstration</small><div>{d.metrics.map(([name,value],i)=><article key={name}><Icon name={names[i%names.length]} size={25}/><span><b>{value}</b><small>{name}</small></span></article>)}</div></section>
}
function RouteMap(){return <figure className={b.map}><svg viewBox="0 0 300 140" role="img" aria-label="Schéma fictif d’un circuit et de quatre arrêts"><rect width="300" height="140" fill="#e6eddf"/>{[0,1,2,3,4,5].map(i=><path key={i} d={'M'+(i*55-30)+' 0L'+(i*55+35)+' 140'} stroke="white" strokeWidth="9"/>)}{[0,1,2,3].map(i=><path key={i} d={'M0 '+(i*38+12)+'L300 '+(i*38-4)} stroke="#fff" strokeWidth="7"/>)}<path d="M32 100L83 67L145 93L192 33L264 56" fill="none" stroke="#196de0" strokeWidth="4" strokeLinejoin="round"/>{[[32,100],[83,67],[145,93],[192,33],[264,56]].map(([x,y],i)=><g key={i}><circle cx={x} cy={y} r="7" fill={i===4?'#bc502d':'#196de0'} stroke="#fff" strokeWidth="2"/><text x={x+9} y={y-8} fontSize="10" fill="#173a5e">{i===4?'École':'A'+(i+1)}</text></g>)}</svg><figcaption>Schéma de planification · sans suivi GPS actif</figcaption></figure>}
function ContextPanel({route}:{route:Batch2Route}){
 const d=BATCH2_DATA[route]
 if(route==='transport')return <RouteMap/>
 return <div className={b.contextPanel}><div className={b.panelTitle}><Icon name={d.icon}/><b>{d.tabs[1]}</b></div>{d.rows.map((r,i)=><div key={r[0]} className={b.contextRow}><span className={b.index}>{String(i+1).padStart(2,'0')}</span><span><b>{r[0]}</b><small>{r[1]}</small></span><em>{r[2]}</em></div>)}<small className={b.demoNote}>Données fictives · illustration du workflow</small></div>
}
function CommandCenter({route}:{route:Batch2Route}){
 const d=BATCH2_DATA[route],p=get(route)
 return <section className={b.command} id="explorer-sanila"><div className={b.commandCopy}><small>LE CENTRE DE COMMANDE {p.nav.toLocaleUpperCase('fr')}</small><h2>{d.headline}</h2><p>{p.outcome}</p><Checks items={p.features.slice(0,5)}/></div><div className={b.commandScreen}><Screen route={route}/></div><ContextPanel route={route}/></section>
}
function Capabilities2({route}:{route:Batch2Route}){
 const d=BATCH2_DATA[route],p=get(route),palette=[d.icon,'users','calendar','file','building','alert','chart','shield']
 return <section className={b.featureStage}><div className={b.stageTitle}><h2>Les fonctionnalités clés {route.startsWith('solutions')?'de votre solution':'du module '+p.nav}.</h2><p>{p.audience}</p></div><div className={b.capabilities} data-sanila-b2-capabilities="true">{p.features.map((v,i)=>{const domain=DOMAINS.find(x=>x[1]===v);const solution=SOLUTIONS.find(x=>x[1]===v);const href=domain?.[0]||solution?.[0];return href?<Link key={v} href={sanilaHref(href)}><Icon name={domain?.[3]||solution?.[3]||palette[i%palette.length]} size={26}/><b>{v}</b></Link>:<article key={v}><Icon name={palette[i%palette.length]} size={26}/><b>{v}</b></article>})}</div></section>
}
function Process({route}:{route:Batch2Route}){return <section className={b.process} data-sanila-b2-workflow="true"><div className={b.stageTitle}><small>UN PROCESSUS STRUCTURÉ</small><h2>De la préparation au suivi.</h2><p>{get(route).outcome}</p></div><Workflow route={route}/></section>}
function Confidence({route}:{route:Batch2Route}){
 const d=BATCH2_DATA[route],p=get(route)
 return <section className={b.confidence}><Artwork slot="confidence.photo" section="Confiance" label="Photographie commerciale" sequence kind="sprite" className={b.photo} style={{backgroundImage:'url('+photo(d.asset)+')'}}/><div><small>UNE ORGANISATION MAÎTRISÉE</small><h2>{d.banner}</h2><p>{p.outcome}</p></div><div className={b.confidencePanel}><Icon name="layers" size={56}/><Checks items={p.features.slice(-4)}/></div></section>
}
function RoleStrip({route}:{route:Batch2Route}){
 const d=BATCH2_DATA[route]
 return <section className={b.roleStage}><div className={b.stageTitle}><h2>Des expériences adaptées à chaque profil.</h2><p>Des espaces dédiés selon les droits et responsabilités.</p></div><div className={b.roles} style={{'--roles':d.roles.length} as CSSProperties}>{d.roles.map(i=>{const r=CUSTOMER_ACCESS[i];return <Link key={r.key} href={r.href}><Artwork slot={"roles."+r.key} section="Espaces utilisateurs" label={r.title} kind="sprite" className={s.rolePortrait} aria-hidden="true" style={{backgroundPosition:(i%3)*50+'% '+Math.floor(i/3)*100+'%'}}/><div><b><Icon name={i===0?'building':'users'} size={17}/>{r.title}</b><p>{r.description}</p><span className={b.goldAction}>Accéder à l’espace <Icon name="arrow" size={13}/></span></div></Link>})}</div></section>
}
function Related2({route}:{route:Batch2Route}){
 const d=BATCH2_DATA[route]
 return <section className={b.relatedStage}><div className={b.stageTitle}><h2>Une solution connectée à votre établissement.</h2><p>Explorez les autres domaines de l’écosystème.</p></div><div className={b.related}>{d.related.map(r=><Link key={r} href={sanilaHref(r)} style={{'--domain':color(r)} as CSSProperties}><Icon name={icon(r)} size={27}/><span><b>{get(r).nav}</b><small>{DOMAINS.find(d=>d[0]===r)?.[2]}</small></span><Icon name="arrow" size={15}/></Link>)}</div></section>
}
function Examples({route}:{route:Batch2Route}){
 const d=BATCH2_DATA[route],[active,setActive]=useState<number|null>(null)
 return <section className={b.examplesStage}><div className={b.stageTitle}><small>LE PRODUIT EN ACTION</small><h2>{get(route).nav} : des usages concrets.</h2><p>Explorez des situations illustratives, sans action sur vos données.</p></div><div className={b.examples}>{d.examples.map(([title,description,i],n)=><article key={title}><div className={b.exampleHead}><Icon name={i} size={25}/><h3>{title}</h3></div>{route==='transport'&&n===0?<RouteMap/>:<Mini slug={route}/>}<p>{description}</p><button type="button" data-sanila-example={n} className={b.goldAction} aria-expanded={active===n} aria-controls={'sanila-example-'+n} onClick={()=>setActive(v=>v===n?null:n)}>{active===n?'Fermer l’exemple':'Voir l’exemple'}<Icon name="arrow" size={14}/></button>{active===n&&<div className={b.exampleDetail} id={'sanila-example-'+n}><strong>Exemple fictif</strong><p>{d.rows[n%d.rows.length].join(' · ')}</p><CTA>Demander une démonstration</CTA></div>}</article>)}</div></section>
}
const comparison=[['Dossiers et admissions','Admission & accueil','Inscription & scolarité','Périmètres des sites'],['Présences','Suivi quotidien','Appels par classe','Contexte par établissement'],['Pédagogie','Activités et équipes','Cours & évaluations','Standards communs'],['Finance','Frais & paiements','Facturation & soldes','Lecture par périmètre'],['Communication','Relation familles','Échanges école-familles','Organisation des responsabilités'],['Pilotage','Organisation quotidienne','Direction & rapports','Gouvernance multi-sites']]
function Comparison(){return <section className={b.comparison}><h2>Quelle solution pour vos besoins ?</h2><div className={b.tableScroll}><table><thead><tr><th>Vos besoins</th>{SOLUTIONS.map(x=><th key={x[0]}><Link href={sanilaHref(x[0])}><Icon name={x[3]}/>{x[1]}</Link></th>)}</tr></thead><tbody>{comparison.map(row=><tr key={row[0]}>{row.map((v,i)=>i===0?<th scope="row" key={i}>{v}</th>:<td key={i}><Icon name="check" size={15}/>{v}</td>)}</tr>)}</tbody></table></div></section>}
function Close2({route}:{route:Batch2Route}){
 const p=get(route)
 return <><section className={b.ecosystem}><div><Icon name="layers" size={29}/><span><b>Explorez l’écosystème SANILA.</b><small>13 domaines de gestion, une plateforme.</small></span></div><ModuleRail current={route}/><CTA to="fonctionnalites">Voir tous les modules</CTA></section><section className={b.closing}><div><h2>Prêt à découvrir {p.nav} avec SANILA ?</h2><p>Découvrez la solution en action et obtenez une démonstration personnalisée.</p></div><div className={s.actions}><CTA>Demander une démonstration</CTA><CTA secondary to="contact">Nous contacter</CTA></div></section><div className={b.trustBar}>{[['shield','Rôles et permissions','Sécurité & gouvernance','securite'],['layers','Solution intégrée','13 domaines','fonctionnalites'],['building','Organisation multi-sites','Solutions institutionnelles','solutions'],['clock','Mise en service','Parcours accompagné','mise-en-service'],['message','Support','Contact commercial','contact']].map(([i,t,sub,r])=><Link key={r} href={sanilaHref(r)}><Icon name={i} size={25}/><span><b>{t}</b><small>{sub}</small></span></Link>)}</div></>
}
function BatchPage({route}:{route:Batch2Route}){
 const solution=route.startsWith('solutions')
 return <Frame route={route}><div className={b.body} style={{'--domain':color(route)} as CSSProperties}><Hero2 route={route}/><PromoSlot anchor="after-hero"/><MetricRail route={route}/>{route==='solutions'?<><Section id="solutions-portfolio" tag="NOS SOLUTIONS INSTITUTIONNELLES" title="Un écosystème unifié pour tous les acteurs de l’éducation."><Solutions/></Section><CommandCenter route={route}/><Section title="Tous les métiers de votre établissement, dans un seul système."><ModuleRail/></Section><Comparison/><Capabilities2 route={route}/></>:<><CommandCenter route={route}/><Capabilities2 route={route}/></>}<Process route={route}/><Confidence route={route}/><RoleStrip route={route}/><Related2 route={route}/><Examples route={route}/>{solution&&route!=='solutions'&&<Section title="Explorez les solutions SANILA"><Solutions/></Section>}<Close2 route={route}/></div></Frame>
}
export function EnterpriseTransport(){return <BatchPage route="transport"/>}
export function EnterpriseCommunication(){return <BatchPage route="communication"/>}
export function EnterpriseLibrary(){return <BatchPage route="bibliotheque"/>}
export function EnterpriseInventory(){return <BatchPage route="inventaire"/>}
export function EnterpriseClaims(){return <BatchPage route="reclamations"/>}
export function EnterpriseReports(){return <BatchPage route="rapports"/>}
export function EnterpriseSolutions(){return <BatchPage route="solutions"/>}
export function EnterpriseNursery(){return <BatchPage route="solutions/creches-maternelles"/>}
export function EnterprisePrivateSchool(){return <BatchPage route="solutions/ecoles-privees"/>}
export function EnterpriseSchoolGroup(){return <BatchPage route="solutions/groupes-scolaires"/>}
