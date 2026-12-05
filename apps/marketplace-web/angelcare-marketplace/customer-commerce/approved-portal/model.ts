import type {CatalogLocale} from '../../catalog-discovery/types'
import type {MarketplaceJourney} from '../../journey-control/types'
export type Locale=CatalogLocale
export const L=(l:Locale,fr:string,en:string,ar:string)=>l==='fr'?fr:l==='ar'?ar:en
export const accountHref=(l:Locale,s='')=>`/angelcare-marketplace/${l}/account${s?'/'+s:''}`
export function date(value:string|null|undefined,l:Locale,time=false){if(!value||!Number.isFinite(Date.parse(value)))return '—';return new Intl.DateTimeFormat(l,{dateStyle:'medium',...(time?{timeStyle:'short' as const}:{})}).format(new Date(value))}
export function amount(value:unknown,l:Locale,currency='Dh'){return typeof value==='number'&&Number.isFinite(value)?`${new Intl.NumberFormat(l,{maximumFractionDigits:2}).format(value)} ${currency}`:'—'}
export const activeJourney=(j:MarketplaceJourney)=>!['completed','cancelled'].includes(j.status)
export const openActions=(j:MarketplaceJourney)=>j.actions.filter(a=>['open','in_progress'].includes(a.status))
export const publicDocuments=(j:MarketplaceJourney)=>j.documents.filter(d=>['customer','organization'].includes(d.visibility)&&!['draft','archived','withdrawn'].includes(d.status))
export const journeySuffix=(j:MarketplaceJourney)=>['product_order','kit_order'].includes(j.journey_type)?'orders':['family_booking','recurring_service'].includes(j.journey_type)?'bookings':j.journey_type==='academy_enrollment'?'enrollments':j.journey_type==='partner_activation'?'subscriptions':j.journey_type==='quality_assessment'?'assessments':'quotations'
export function upcoming(journeys:MarketplaceJourney[],now=Date.now()){return journeys.filter(j=>activeJourney(j)&&j.scheduled_start_at&&Number.isFinite(Date.parse(j.scheduled_start_at))&&Date.parse(j.scheduled_start_at)>=now).sort((a,b)=>Date.parse(a.scheduled_start_at!)-Date.parse(b.scheduled_start_at!))}
export function weekOf(value:string|undefined,now=Date.now()){const at=value&&Number.isFinite(Date.parse(value))?new Date(value):new Date(now);at.setHours(12,0,0,0);at.setDate(at.getDate()-(at.getDay()+6)%7);return Array.from({length:7},(_,i)=>new Date(at.getFullYear(),at.getMonth(),at.getDate()+i,12))}
export const sameDay=(a:string,b:Date)=>{const x=new Date(a);return Number.isFinite(x.getTime())&&x.getFullYear()===b.getFullYear()&&x.getMonth()===b.getMonth()&&x.getDate()===b.getDate()}
export const GATEWAYS=[
 {key:'home-services',fr:'Garde à domicile',en:'Home childcare',ar:'رعاية منزلية',image:'care',slot:'home.commerce.r1.closing-home-services'},
 {key:'development',fr:'Développement',en:'Development',ar:'التطور',image:'games',slot:'home.commerce.r1.closing-development'},
 {key:'development',fr:'Montessori',en:'Montessori',ar:'مونتيسوري',image:'montessori',slot:'home.visual.living-commerce-homepage.8'},
 {key:'kits',fr:'Kits & ressources',en:'Kits & resources',ar:'المجموعات والموارد',image:'kits',slot:'home.commerce.r1.closing-kits'},
 {key:'academy',fr:'Academy',en:'Academy',ar:'الأكاديمية',image:'academy',slot:'home.commerce.r1.closing-academy'},
 {key:'establishments',fr:'Solutions établissements',en:'School solutions',ar:'حلول المؤسسات',image:'preschool',slot:'home.visual.living-commerce-homepage.3.5'},
] as const
export const imageSource=(image:string)=>image==='academy'?'/angelcare-marketplace/living-world-02/academy-editorial.jpg':`/angelcare-marketplace/families-world-r2/${image}.jpg`
