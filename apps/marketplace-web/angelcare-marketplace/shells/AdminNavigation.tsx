'use client'
import Link from 'next/link'
import {usePathname} from 'next/navigation'
import {BadgeDollarSign,Boxes,CalendarDays,ChartNoAxesCombined,FolderTree,Gauge,HeartHandshake,LayoutTemplate,Megaphone,Network,PackageSearch,School,ShieldCheck,Sparkles,UploadCloud,UsersRound,Headphones,ScanSearch,Globe2,Factory,BriefcaseBusiness,Mail} from 'lucide-react'
import styles from '../design-system/marketplace.module.css'
import {cx} from '../design-system/ui'

const masters=[
 {id:'01',href:'/angelcare-marketplace/admin',label:'Accueil',icon:Gauge},
 {id:'02',href:'/angelcare-marketplace/admin/orders',label:'Commandes & réservations',icon:CalendarDays},
 {id:'03',href:'/angelcare-marketplace/admin/catalog/items',label:'Produits & services',icon:PackageSearch},
 {id:'04',href:'/angelcare-marketplace/admin/catalog/categories',label:'Catégories & collections',icon:FolderTree},
 {id:'05',href:'/angelcare-marketplace/admin/customers',label:'Clients',icon:UsersRound},
 {id:'06',href:'/angelcare-marketplace/admin/boutique',label:'Boutique',icon:LayoutTemplate},
 {id:'07',href:'/angelcare-marketplace/admin/promotions',label:'Marketing & promotions',icon:Megaphone},
 {id:'08',href:'/angelcare-marketplace/admin/operations',label:'Opérations',icon:Network},
 {id:'09',href:'/angelcare-marketplace/admin/supply-network',label:'Prestataires & fournisseurs',icon:HeartHandshake},
 {id:'10',href:'/angelcare-marketplace/admin/academy',label:'Academy',icon:ShieldCheck},
 {id:'11',href:'/angelcare-marketplace/admin/verticals',label:'B2B & partenaires',icon:Boxes},
 {id:'12',href:'/angelcare-marketplace/admin/finance',label:'Finance',icon:BadgeDollarSign},
 {id:'13',href:'/angelcare-marketplace/admin/trust',label:'Trust & qualité',icon:ShieldCheck},
 {id:'14',href:'/angelcare-marketplace/admin/analytics',label:'Analytics & intelligence',icon:ChartNoAxesCombined},
 {id:'15',href:'/angelcare-marketplace/admin/configuration',label:'Paramètres & gouvernance',icon:Boxes},
 {id:'16',href:'/angelcare-marketplace/admin/public-experience-authority',label:'Public Experience Pro Max',icon:Sparkles},
 {id:'17',href:'/angelcare-marketplace/admin/sanila',label:'SANILA',icon:School},
 {id:'18',href:'/angelcare-marketplace/admin/imports',label:'Imports & ingestion',icon:UploadCloud},
 {id:'19',href:'/angelcare-marketplace/admin/hotline',label:'HOTLINE',icon:Headphones,ScanSearch},
 {id:'20',href:'/angelcare-marketplace/admin/digital-customer-experience',label:'Digital Customer Experience',icon:Sparkles},
 {id:'21',href:'/angelcare-marketplace/admin/seo-power',label:'SEO POWER',icon:ScanSearch},
 {id:'22',href:'/angelcare-marketplace/admin/one-world-currency',label:'ONE WORLD · Currency & Rates',icon:Globe2},
 {id:'23',href:'/angelcare-marketplace/admin/supplier-command-360',label:'SUPPLIER COMMAND 360',icon:Factory},
 {id:'24',href:'/angelcare-marketplace/admin/digital-customer-experience/angelcare-imagery',label:'AngelCare · Images & visuels',icon:Sparkles},
 {id:'25',href:'/angelcare-marketplace/admin/jobkix/workspaces',label:'JOBKIX · Admin & workspaces',icon:BriefcaseBusiness},
 {id:'26',href:'/angelcare-marketplace/admin/promo-studio',label:'PROMO STUDIO',icon:Megaphone},
 {id:'27',href:'/angelcare-marketplace/admin/emailing-center',label:'Emailing Center',icon:Mail},
 {id:'28',href:'/angelcare-marketplace/admin/bd-network',label:'BD Network',icon:Network},
] as const

export function AdminNavigation({collapsed=false,canHotline=false,canDce=false,canSeo=false,canSupplierCommand=false,canJobkix=false,canPromoStudio=false,canEmailingCenter=false}:{collapsed?:boolean;canHotline?:boolean;canDce?:boolean;canSeo?:boolean;canSupplierCommand?:boolean;canJobkix?:boolean;canPromoStudio?:boolean;canEmailingCenter?:boolean}){
 const pathname=usePathname()
 const visible=masters.filter(m=>(m.id!=='19'||canHotline)&&(!['20','24'].includes(m.id)||canDce)&&(m.id!=='21'||canSeo)&&(m.id!=='23'||canSupplierCommand)&&(m.id!=='25'||canJobkix)&&(!['26','28'].includes(m.id)||canPromoStudio)&&(m.id!=='27'||canEmailingCenter))
 return <nav className={styles.sidebarNav} aria-label="Marketplace Admin">
  <div className={styles.navGroup}><div className={styles.navGroupLabel}>ANGELCARE MARKETPLACE</div></div>
  <div className={styles.navGroup}><div className={styles.navGroupLabel}>{visible.length} WORKSPACES</div>{visible.map(({id,href,label,icon:Icon})=>{const active=(id==='25'&&(pathname==='/angelcare-marketplace/admin/jobkix'||pathname.startsWith('/angelcare-marketplace/admin/jobkix/')))||!(id==='20'&&pathname.startsWith('/angelcare-marketplace/admin/digital-customer-experience/angelcare-imagery'))&&(pathname===href||(href!=='/angelcare-marketplace/admin'&&pathname.startsWith(`${href}/`)));return <Link key={`${id}-${href}`} href={href} className={cx(styles.sideNavLink,active&&styles.sideNavLinkActive)} aria-current={active?'page':undefined} title={collapsed?`${id} · ${label}`:undefined}><span className={styles.sideNavIcon}><Icon size={17}/></span><span className={styles.sideNavLabel}>{id} · {label}</span></Link>})}</div>
 </nav>
}
