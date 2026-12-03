import {DiscoveryRail} from '../../angelcare-marketplace/kidflix/storefront-reference/DiscoveryRail'
import discoveryRailStyles from '../../angelcare-marketplace/kidflix/storefront-reference/discovery-rail.module.css'
import referenceRailStyles from '../../angelcare-marketplace/kidflix/storefront-reference/reference.module.css'
import {Art as DiscoveryArt} from '../../angelcare-marketplace/kidflix/storefront-reference/CategoryShell'
import {FOCUS,NEEDS} from '../../angelcare-marketplace/kidflix/storefront-reference/taxonomy'
import {SUBTYPES as nativeSubtypes} from '../../angelcare-marketplace/digital-customer-experience/reference-model'
import {nativeArt,focusArtByFamily} from '../../angelcare-marketplace/kidflix/imagery/category-art'
import {SUBTYPES as documentSubtypes,USES as documentUses,NEEDS as documentNeeds} from '../../angelcare-marketplace/kidflix/documents/model'
import {ArtIcon as DocumentDiscoveryArt} from '../../angelcare-marketplace/kidflix/documents/DocumentShell'
import documentRailStyles from '../../angelcare-marketplace/kidflix/documents/documents.module.css'
import {tr} from '../../angelcare-marketplace/kidflix/catalogue'
import {WorldHeader} from "../../angelcare-marketplace/kidflix/world/WorldHeader"
import {KidFlixExperienceCard360} from '../../angelcare-marketplace/kidflix/card360/KidFlixExperienceCard360'
import {WORLDS,type Resource} from '../../angelcare-marketplace/kidflix/catalogue'
import {PersonalProvider} from '../../angelcare-marketplace/kidflix/journey/store'
import {EnterpriseSecurity,EnterpriseImplementation,EnterprisePricing,EnterpriseResources,EnterpriseFAQ,EnterpriseDemo,EnterpriseContact,EnterpriseOnboarding,EnterpriseAccess} from '../../angelcare-marketplace/sanila-public/enterprise/Batch3'
import { EnterpriseTransport, EnterpriseCommunication, EnterpriseLibrary, EnterpriseInventory, EnterpriseClaims, EnterpriseReports, EnterpriseSolutions, EnterpriseNursery, EnterprisePrivateSchool, EnterpriseSchoolGroup } from '../../angelcare-marketplace/sanila-public/enterprise/Batch2'
import {EnterpriseHeader,EnterpriseFooter,EnterpriseHome,EnterpriseProduct,EnterpriseFeatures,EnterpriseDirection,EnterpriseAdministration,EnterpriseAdmissions,EnterpriseAttendance,EnterprisePedagogy,EnterpriseFinance,EnterprisePayroll} from '../../angelcare-marketplace/sanila-public/enterprise/Enterprise'
import {CorporatePublicFooter} from '../../angelcare-marketplace/footer-studio/components/CorporatePublicFooter'
import {getPublicStorefrontNavigation} from '../../angelcare-marketplace/public-experience-authority/storefront-navigation'
import {utcCopyrightYear} from '../../angelcare-marketplace/footer-studio/corporate-footer'
import homeGrid from '../../angelcare-marketplace/homepage-living-marketplace/immersive/immersive.module.css'
import storefrontGrid from '../../angelcare-marketplace/storefront-immersive/storefront.module.css'
import flagship from '../../angelcare-marketplace/homepage-flagship/homepage.module.css'
import catalog from '../../angelcare-marketplace/catalog-discovery/catalog-discovery.module.css'
import family from '../../angelcare-marketplace/families-storefront/components/families-storefront.module.css'
import services from '../../angelcare-marketplace/home-services-storefront/components/home-services.module.css'
import specialist from '../../angelcare-marketplace/specialist-worlds/specialist.module.css'
import category from '../../angelcare-marketplace/category-native-experience/experience.module.css'
import studio from '../../angelcare-marketplace/studio-universal/components/studio-storefront-semantic-runtime.module.css'
import canonical from '../../angelcare-marketplace/public-experience-authority/components/canonical-atomic-storefront-world.module.css'
import hospitality from '../../angelcare-marketplace/business-worlds/hospitality-executive-r3.module.css'
import business from '../../angelcare-marketplace/business-worlds/commerce.module.css'
import related from '../../angelcare-marketplace/offer-discovery/discovery.module.css'
import conseil from '../../angelcare-marketplace/establishments-world/ConseilExperienceR6.module.css'
import {useState} from 'react'
import {createRoot} from 'react-dom/client'
import {dispatchCommercialCards,commercialDensity,type MeasuredCard} from '../../angelcare-marketplace/approved-cards/CommercialCardDispatcher'
import {ApprovedOfferCard} from '../../angelcare-marketplace/approved-cards/ApprovedOfferCard'
import {NativeCommercialCard} from '../../angelcare-marketplace/approved-cards/NativeCommercialCard'
import type {CardItem} from '../../angelcare-marketplace/approved-cards/model'
import type {CatalogLocale} from '../../angelcare-marketplace/catalog-discovery/types'
import fixtures from './fixtures.cjs'
declare global {interface Window {__cardCalls:string[];__cardFixtures:CardItem[];__plannerChecks:number}}
window.__cardCalls=[];window.__cardFixtures=fixtures
// Pure packing invariants: both orientations, order, multiple pairs, rejected
// oversized pairs, insufficient media growth, one-column fallback.
const tall:MeasuredCard={natural:610,compact:0,density:'tall'}
const compact:MeasuredCard={natural:420,compact:285,density:'compact',mediaGrowth:80}
const medium:MeasuredCard={natural:455,compact:295,density:'medium',mediaGrowth:80}
let checks=0
function check(ok:boolean,message:string){if(!ok)throw Error(message);checks++}
for(const rail of [false,true])for(const items of [[tall,compact,compact],[compact,compact,tall],[tall,compact,medium,tall,medium,compact]]){
 const p=dispatchCommercialCards(items,3,rail)
 check(p.length===items.length&&p.every((v,i)=>v.index===i),'R3 source order')
 check(p.filter(v=>v.compact).length>=2,'R3 compatible pair missing')
 for(const item of p){
  check(item.height>0&&item.height>=(item.compact?items[item.index].compact:items[item.index].natural),'R3 clipping')
  for(const other of p)if(item.index!==other.index&&item.column===other.column)check(item.top+item.height<=other.top||other.top+other.height<=item.top,'R3 overlap')
 }
}
check(!dispatchCommercialCards([tall,compact,compact],1,false).some(v=>v.compact),'R3 mobile pairs')
check(!dispatchCommercialCards([tall,{...compact,compact:400},{...compact,compact:400}],3,false).some(v=>v.compact),'R3 oversized pairs')
check(!dispatchCommercialCards([compact,compact,medium],3,false).some(v=>v.compact),'R3 no anchor')
check(!dispatchCommercialCards([tall,{...compact,compact:200,mediaGrowth:0},{...compact,compact:200,mediaGrowth:0}],3,false).some(v=>v.compact),'R3 whitespace')
check(commercialDensity({facts:0,highlights:0,notes:0,strips:0,critical:true,context:false})==='tall','R3 critical warning')
window.__plannerChecks=checks
const hosts:Record<string,string>={home:homeGrid.rail,storefront:storefrontGrid.rail,homeGallery:homeGrid.galleryGrid,storefrontGrid:storefrontGrid.offerGrid,flagship:flagship.itemRail,flagshipGrid:flagship.b2bGrid,catalog:catalog.cardGrid,family:family.commerceRail,services:services.serviceGrid,specialist:specialist.offerGrid,category:category.recommendationGrid,studio:studio.catalogGrid,canonical:canonical.grid,canonicalRail:canonical.horizontal,hospitality:hospitality.showroomGrid,business:business.grid,related:related.rail}
const params=new URLSearchParams(location.search),rail=params.get('rail'),host=params.get('host'),locale=(params.get('locale')||'fr') as CatalogLocale,only=params.get('card')
const sparse=(id:string,name:string):CardItem=>({...fixtures[1],id,name,slug:id,metadata:{experience_schema_key:'home-childcare-one-time',card_attributes:{age_min:3,age_max:8,minimum_duration_hours:8,maximum_duration_hours:12,territory_codes:['MA-04'],minimum_lead_time_hours:24,available_days:['monday','tuesday'],caregiver_language_options:['FR','AR']}},price_mode:'starting_from',price_amount:400})
const mixedRows=[fixtures[1],sparse('compact-a','Babysitting avancé'),sparse('compact-b','Babysitting urgence'),fixtures[0],sparse('compact-c','Soutien scolaire à domicile'),sparse('compact-d','Accompagnement personnalisé')] as CardItem[]
function TestCard({item,rich=false}:{item:CardItem;rich?:boolean}){
 const [saved,setSaved]=useState(false),[compared,setCompared]=useState(false)
 const context=rich&&item.id==='service'?<div style={{padding:'4px 0',fontSize:11,lineHeight:1.4}} data-card-critical="true"><strong>{locale==='ar'?'شروط الخدمة':locale==='en'?'Service conditions':'Conditions de service'}</strong><div>1. {locale==='ar'?'تأكيد مقدم الرعاية قبل بدء الخدمة':'Confirmation de l’intervenant avant la prestation.'}</div><div>2. {locale==='ar'?'تحديد الجدول الزمني بالتوافق':'Planning convenu avec la famille.'}</div><div>3. {locale==='ar'?'الشروط حسب المنطقة':'Conditions applicables selon la zone.'}</div></div>:undefined
 if(params.has('unmanaged'))return <ApprovedOfferCard item={item} locale={locale}/>
 return <ApprovedOfferCard item={item} locale={locale} context={context} saved={saved} compared={compared} onSave={()=>{window.__cardCalls.push('save:'+item.id);setSaved(v=>!v)}} onCompare={()=>{window.__cardCalls.push('compare:'+item.id);setCompared(v=>!v)}}/>
}
function App(){
 const [filtered,setFiltered]=useState(false),[reverse,setReverse]=useState(false)
 const mixed=params.has('mixed'),rows=mixed?mixedRows:(fixtures as CardItem[]).filter(row=>!only||row.id===only)
 const visible=filtered?rows.filter(row=>!row.id.startsWith('compact-')):rows
 const ordered=reverse?[...visible].reverse():visible
 const cards=ordered.map(item=><TestCard key={item.id} rich={mixed} item={{...item,media_url:'/photo-'+(item.id.startsWith('compact-')?'service':item.id)+'.jpg'}}/>)
 const sanila=params.get('sanila')
 const newPages:Record<string,typeof EnterpriseHome>={accueil:EnterpriseHome,produit:EnterpriseProduct,fonctionnalites:EnterpriseFeatures,direction:EnterpriseDirection,administration:EnterpriseAdministration,admissions:EnterpriseAdmissions,presences:EnterpriseAttendance,pedagogie:EnterprisePedagogy,finance:EnterpriseFinance,paie:EnterprisePayroll,"transport":EnterpriseTransport,"communication":EnterpriseCommunication,"bibliotheque":EnterpriseLibrary,"inventaire":EnterpriseInventory,"reclamations":EnterpriseClaims,"rapports":EnterpriseReports,"solutions":EnterpriseSolutions,"solutions/creches-maternelles":EnterpriseNursery,"solutions/ecoles-privees":EnterprisePrivateSchool,"solutions/groupes-scolaires":EnterpriseSchoolGroup,"securite":EnterpriseSecurity,"mise-en-service":EnterpriseImplementation,"tarifs":EnterprisePricing,"ressources":EnterpriseResources,"faq":EnterpriseFAQ,"demonstration":EnterpriseDemo,"contact":EnterpriseContact,"creer-mon-etablissement":EnterpriseOnboarding,"connexion":EnterpriseAccess}
 if(sanila&&newPages[sanila]){const Page=newPages[sanila];return <div lang="fr" dir="ltr"><EnterpriseHeader extraLinks={[{slug:'ressources',label:'Documentation'}]}/><main><Page/></main><EnterpriseFooter/></div>}
 if(params.has('kidflixHeader'))return <PersonalProvider><div lang={locale} dir={locale==='ar'?'rtl':'ltr'}><WorldHeader locale={locale}/><main style={{minHeight:900}} data-header-protected-content>Unchanged content fixture</main></div></PersonalProvider>
 if(params.has('kidflixDiscoveryRails')){
  const family=params.get('family')||'visual-cards',documents=family==='documents';
  return <main style={{maxWidth:1320,margin:'auto',padding:8}} dir={locale==='ar'?'rtl':'ltr'} data-imagery-editing={params.has('imageryEditing')||undefined}>{(['categories','focus','needs'] as const).map(kind=>{
   const choices=kind==='categories'?(documents?documentSubtypes:(nativeSubtypes[family]?.authored||[]).map((c,i)=>({key:c.id,title:c.label,icon:nativeArt[family][i]}))):documents?(kind==='focus'?documentUses:documentNeeds):(kind==='focus'?(FOCUS[family]||[]):NEEDS);
   const cls=documents?(kind==='categories'?documentRailStyles.subtypes:kind==='focus'?documentRailStyles.useGrid:documentRailStyles.needGrid):referenceRailStyles.sixTiles;
   return <section key={kind} id={kind==='categories'&&!documents?'subcategories':undefined} className={`${documents?documentRailStyles.section:referenceRailStyles.section} ${discoveryRailStyles.section}`} data-kf-discovery-section={kind}><div><h2>{kind==='categories'?'Browse Categories':kind==='focus'?'Browse by Learning Focus':'Browse by Need'}</h2><button>View All</button></div><DiscoveryRail kind={kind} locale={locale} label={kind} className={cls}>{choices.map((c,i)=><button key={c.key} className={documents?undefined:referenceRailStyles.tile} aria-pressed={false} onClick={()=>window.__cardCalls.push(kind+':'+c.key)}>{documents?<DocumentDiscoveryArt slot={(kind==='categories'?'categories.subtype':kind==='focus'?'categories.use':'needs')+'.'+c.key} index={('icon' in c?Number(c.icon):i)}/>:<DiscoveryArt slot={kind+'.'+c.key} index={kind==='categories'?nativeArt[family][i]:kind==='focus'?focusArtByFamily[family][i]:i}/>}<strong>{tr(c.title,locale)}</strong>{documents&&kind==='needs'&&'body' in c&&c.body?<p>{tr(c.body as [string,string,string],locale)}</p>:null}</button>)}</DiscoveryRail></section>
  })}</main>
 }
 if(params.has('kidflix360'))return <PersonalProvider><main dir={locale==='ar'?'rtl':'ltr'} style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,170px),1fr))',gap:6,alignItems:'stretch'}}>{WORLDS.map((w,i)=>{const item:Resource={id:'qa-'+w.key,releaseId:'qa-release-'+w.key,key:'qa-'+w.key,family:w.key,title:(locale==='ar'?'تجربة تعليمية تجريبية':locale==='en'?'Educational experience fixture':'Expérience éducative de test')+' '+w.key,summary:'QA fixture only',image:'/photo-product.jpg',imageAlt:'Fixture',audience:'family',ageMin:1,ageMax:6,duration:10,difficulty:'introductory',subject:'Education',skills:['Long educational skill for overflow testing','Language','Motor skills'],formats:['PDF','PNG'],publishedAt:'',intent:[],collection:[],loveCount:8,discoveryFacts:[{icon:'Layers',label:'12'}]};return <KidFlixExperienceCard360 key={w.key} item={item} locale={locale}/>})}</main></PersonalProvider>
 if(params.has('footer'))return <CorporatePublicFooter locale={locale} worlds={getPublicStorefrontNavigation(locale)} initialYear={utcCopyrightYear()}/>
 if(params.has('native'))return <main dir={locale==='ar'?'rtl':'ltr'}><div className={conseil.formulaGrid}>{[1,2,3].map(n=><NativeCommercialCard key={n} className={conseil.formulaCard}><h3>Formule {n}</h3><p>Conditions contractuelles</p><button onClick={()=>window.__cardCalls.push('native:'+n)}>Sélectionner</button></NativeCommercialCard>)}</div><div className={business.planGrid}>{[1,2,3].map(n=><NativeCommercialCard key={n} className={business.plan}><h3>Plan {n}</h3><button onClick={()=>window.__cardCalls.push('plan:'+n)}>Choisir</button></NativeCommercialCard>)}</div></main>
 const cls=hosts[host||rail||'']
 return <><div style={{display:mixed?'flex':'none',gap:8}}><button data-filter onClick={()=>setFiltered(v=>!v)}>Filter</button><button data-sort onClick={()=>setReverse(v=>!v)}>Sort</button></div><main dir={locale==='ar'?'rtl':'ltr'} style={{minWidth:0,display:'grid',gridTemplateColumns:only?'1fr':cls?'minmax(0,1fr)':'repeat(auto-fit,minmax(min(280px,100%),1fr))',gap:8,maxWidth:only?'1000px':undefined,margin:'auto',alignItems:'stretch'}}>{cls?<section data-test-host={host||rail} className={cls}>{cards}</section>:cards}</main></>
}
createRoot(document.getElementById('root')!).render(<App/>)
