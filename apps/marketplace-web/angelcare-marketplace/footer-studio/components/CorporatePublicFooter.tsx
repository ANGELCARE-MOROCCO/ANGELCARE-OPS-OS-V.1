'use client'
import {useEffect,useState} from 'react'
import {ArrowRight,ArrowUp,Baby,BedDouble,BookOpen,BriefcaseBusiness,Building2,CalendarClock,ClipboardCheck,Globe2,GraduationCap,Grid2X2,Headset,Heart,House,Layers3,LockKeyhole,Mail,Network,Package,Search,ShieldCheck,ShoppingCart,Sparkles,UserRound,Users} from 'lucide-react'
import Link from '@/angelcare-marketplace/navigation-care-orbit/CareOrbitLink'
import type { FooterLocale } from '../types'
import type {PublicStorefrontNavigationItem} from '../../public-experience-authority/storefront-navigation'
import {CORPORATE_SIGNATURE,FOOTER_BRAND_ASSETS,FOOTER_SOCIALS,FOOTER_CONTACTS,FOOTER_GROUPS,FOOTER_LEGAL,FOOTER_PLATFORMS,FOOTER_COPY,text,footerHref,footerPlatformHref,utcCopyrightYear} from '../corporate-footer'
import s from './corporate-public-footer.module.css'
const icons={grid:Grid2X2,cart:ShoppingCart,search:Search,package:Package,heart:Heart,user:UserRound,users:Users,home:House,baby:Baby,clock:CalendarClock,clipboard:ClipboardCheck,building:Building2,bed:BedDouble,briefcase:BriefcaseBusiness,network:Network,shield:ShieldCheck,graduation:GraduationCap,book:BookOpen,sparkles:Sparkles,layers:Layers3,cards:Layers3,headset:Headset,mail:Mail,lock:LockKeyhole}
function Icon({name,size=15}:{name:string;size?:number}){const Component=icons[name as keyof typeof icons]||Grid2X2;return <Component size={size} strokeWidth={1.8} aria-hidden="true"/>}
const worldIcons:Record<string,string>={families:'users','home-services':'home',development:'sparkles',kits:'package',academy:'graduation',establishments:'building',hospitality:'bed','health-partners':'heart',corporates:'briefcase','partner-os':'network','quality-check':'shield',professionals:'user'}
function SocialIcon({name}:{name:string}){
 if(name==='youtube')return <svg viewBox="0 0 28 28" aria-hidden="true"><rect x="1" y="5" width="26" height="18" rx="5" fill="#ff0033"/><path d="M11 9.5 20 14l-9 4.5Z" fill="#fff"/></svg>
 if(name==='instagram')return <svg viewBox="0 0 28 28" aria-hidden="true"><defs><linearGradient id="ac-footer-instagram-r1" x1="0" y1="1" x2="1" y2="0"><stop stopColor="#ffb700"/><stop offset=".48" stopColor="#f50066"/><stop offset="1" stopColor="#9b25df"/></linearGradient></defs><rect x="3" y="3" width="22" height="22" rx="6" fill="none" stroke="url(#ac-footer-instagram-r1)" strokeWidth="2.8"/><circle cx="14" cy="14" r="5" fill="none" stroke="#f50066" strokeWidth="2.5"/><circle cx="21" cy="7.5" r="1.5" fill="#9b25df"/></svg>
 if(name==='facebook')return <svg viewBox="0 0 28 28" aria-hidden="true"><rect x="1" y="1" width="26" height="26" rx="5" fill="#1877f2"/><path d="M16 27V16h4l.6-4.3H16V9.2c0-1.2.3-2 2.3-2H21V3.4c-.5-.1-1.8-.4-3.4-.4-3.5 0-5.9 2.1-5.9 6v2.7H8V16h3.7v11Z" fill="#fff"/></svg>
 return <svg viewBox="0 0 28 28" aria-hidden="true"><rect x="1" y="1" width="26" height="26" rx="4" fill="#0a66c2"/><path fill="#fff" d="M6 11h4v12H6zm2-6.5a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6zM12.5 11h3.8v1.7c.6-1 1.8-2 3.5-2 3.7 0 4.2 2.5 4.2 5.6V23h-4v-6c0-1.5-.1-2.9-1.9-2.9-1.9 0-2.1 1.5-2.1 2.9v6h-3.5Z"/></svg>
}
/** Server year is hydration-safe; visible tabs refresh after UTC rollover even
 * when a cached HTML shell or long-lived client remains open. */
function UtcCopyright({initialYear,locale}:{initialYear:number;locale:FooterLocale}){
 const [year,setYear]=useState(initialYear)
 useEffect(()=>{const update=()=>setYear(utcCopyrightYear());update();const timer=window.setInterval(update,1000*30);document.addEventListener('visibilitychange',update);window.addEventListener('focus',update);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',update);window.removeEventListener('focus',update)}},[])
 return <span className={s.copyright}>© <span data-copyright-year>{year}</span> AngelCare. {FOOTER_COPY[locale].rights}</span>
}
export function CorporatePublicFooter({locale,worlds,initialYear}:{locale:FooterLocale;worlds:PublicStorefrontNavigationItem[];initialYear:number}){
 const t=FOOTER_COPY[locale],base='/angelcare-marketplace/'+locale
 return <footer data-corporate-footer="r1" data-footer-authority="code" className={s.footer} dir={locale==='ar'?'rtl':'ltr'} lang={locale}>
  <div className={s.main}>
   <div className={s.brand}>
    <Link href={base} aria-label={t.home} className={s.brandLink}><img src={FOOTER_BRAND_ASSETS.angelcare} alt="ANGELCARE" width={720} height={240} loading="lazy" decoding="async"/></Link>
    <strong className={s.signature} lang="en" dir="ltr" aria-label={CORPORATE_SIGNATURE}><span>ONE WORLD.</span><span>EVERY CHILD.</span><span>EVERY POSSIBILITY.</span></strong>
   </div>
   <div className={s.groups}>{FOOTER_GROUPS.map(group=><nav key={group.key} className={s.group} aria-label={text(group.title,locale)}><h2><Icon name={group.icon} size={17}/>{text(group.title,locale)}</h2><ul>{group.links.map(entry=><li key={entry.key}><Link href={footerHref(entry,locale)}><Icon name={entry.icon}/><span>{text(entry.label,locale)}</span></Link></li>)}</ul></nav>)}</div>
   <section className={s.ecosystem} aria-label={t.ecosystem}><h2><Layers3 size={20} strokeWidth={1.8}/>{t.ecosystem}</h2>{FOOTER_PLATFORMS.map(platform=><Link key={platform.key} data-ecosystem={platform.key} href={footerPlatformHref(platform.key,locale)} className={s.platform} aria-label={platform.name+' — '+text(platform.description,locale)}><img src={platform.logo} width={platform.width} height={platform.height} alt={platform.name} loading="lazy" decoding="async"/><span>{text(platform.description,locale)}</span><span className={s.platformArrow}><ArrowRight size={17} aria-hidden="true"/></span></Link>)}</section>
  </div>
  <nav data-footer-directories className={s.directories} aria-label={t.directories}>{worlds.map(world=><Link href={world.href} key={world.key} data-footer-world={world.key}><Icon name={worldIcons[world.key]||'grid'}/><span>{world.label}</span></Link>)}</nav>
  <nav data-footer-contacts className={s.contacts} aria-label={t.contacts}>{FOOTER_CONTACTS.map(contact=><a href={'mailto:'+contact.email} key={contact.key} title={text(contact.label,locale)} aria-label={text(contact.label,locale)+' — '+contact.email}><Mail size={15} strokeWidth={1.8} aria-hidden="true"/><bdi dir="ltr">{contact.email}</bdi></a>)}</nav>
  <div className={s.bottom}>
   <UtcCopyright locale={locale} initialYear={initialYear}/>
   <nav className={s.legal} aria-label={t.legal}>{FOOTER_LEGAL.map(entry=><Link key={entry.key} href={footerHref(entry,locale)}>{text(entry.label,locale)}</Link>)}</nav>
   <nav className={s.languages} aria-label={t.language}><Globe2 size={17} aria-hidden="true"/>{(['fr','en','ar'] as const).map(code=><Link key={code} href={'/angelcare-marketplace/'+code} aria-label={{fr:'Français',en:'English',ar:'العربية'}[code]} lang={code} aria-current={code===locale?'page':undefined}>{code.toUpperCase()}</Link>)}</nav>
   <nav className={s.socials} aria-label={t.socials}>{FOOTER_SOCIALS.map(social=><a key={social.key} data-social={social.key} href={social.href} target="_blank" rel="noopener noreferrer" aria-label={social.label} title={social.label}><SocialIcon name={social.key}/></a>)}</nav>
   <a className={s.backTop} href="#angelcare-marketplace-top" aria-label={t.back} title={t.back}><ArrowUp size={15} aria-hidden="true"/></a>
  </div>
 </footer>
}
