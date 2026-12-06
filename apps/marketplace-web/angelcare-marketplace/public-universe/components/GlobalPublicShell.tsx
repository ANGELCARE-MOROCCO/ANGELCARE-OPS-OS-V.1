import {PromoRuntime,PromoLogo,PromoSlot} from '../../promo-studio/Runtime'
import { StorefrontLogoBoundary, StorefrontLogoPlacement } from '../../reference-logo-rails/StorefrontLogoPlacement'
import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ImageryProvider } from '../../marketplace-imagery/Runtime'
import { SeoEnhancements } from '../../seo-power/public'
import {MarketplaceBrandPair} from '../../jobkix/MarketplaceEntry'
import {KidFlixMarketplaceEntry} from '../../kidflix/MarketplaceEntry'
import { HEADER_LOCALIZED_BRAND_COPY, HEADER_LOCALE_COPY } from '../header-brand-copy'
import {LiveExperienceSlot} from '../../live-experience-command/components/LiveExperienceSlot'
import Image from 'next/image'
import {VisitorCountry} from '../../visitor-country/VisitorCountry'
import {VisitorCurrency} from './VisitorCurrency'
import {MarketCurrencyProvider} from '../../one-world-currency/Runtime'
import {headers} from 'next/headers'
import {countryForHeaders} from '../../visitor-country/lookup'
import {publicCurrency} from '../../one-world-currency/public-projection'
import countryStyles from '../../visitor-country/country.module.css'
import Link from '@/angelcare-marketplace/navigation-care-orbit/CareOrbitLink'
import type { ReactNode } from 'react'
import { GitCompareArrows, Heart, MapPin, Menu, Search, ShoppingBag, UserRound, ShieldCheck, Headphones, UsersRound } from 'lucide-react'
import type { CmsMenuItem } from '../../experience-builder/types'
import styles from '../public.module.css'
import { EnterpriseFooter } from '../../footer-studio/components/EnterpriseFooter'
import { LiveExperienceLayer } from '../../live-experience-command/components/LiveExperienceLayer'
import { buildStructuredData } from '../../web-presence/runtime'
import { getPublicStorefrontNavigation } from '../../public-experience-authority/storefront-navigation'

const localeNames={fr:'FR',en:'EN',ar:'AR'} as const

export async function GlobalPublicShell({locale,navigation,children,preview=false,variant='standard',contentElement='main',seoPath,seoBase,homepageRenderer,localeSwitcher}:{locale:'fr'|'en'|'ar';navigation:CmsMenuItem[];children:ReactNode;preview?:boolean;variant?:'standard'|'marketplace';contentElement?:'main'|'div';seoPath?:string;seoBase?:Metadata;homepageRenderer?:string;localeSwitcher?:ReactNode}){
  const copy=HEADER_LOCALE_COPY[locale]
  const brandCopy=HEADER_LOCALIZED_BRAND_COPY[locale]
  const ContentElement=contentElement
  const marketplace=variant==='marketplace'
  const [structuredData,currencySeed]=await Promise.all([preview?Promise.resolve(null):buildStructuredData('MARKETPLACE'),preview?Promise.resolve(null):headers().then(countryForHeaders).then(({code})=>publicCurrency(code))])
  const storefrontNavigation=marketplace?getPublicStorefrontNavigation(locale):[]
  return <PromoRuntime world="angelcare" enabled={!preview}><MarketCurrencyProvider enabled={!preview} seed={currencySeed}><StorefrontLogoBoundary><div id="angelcare-marketplace-top" className={styles.publicRoot} data-variant={variant} data-imagery-homepage-renderer={homepageRenderer} dir={locale==='ar'?'rtl':'ltr'} lang={locale}>
    {structuredData?<script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(structuredData).replace(/</g,'\\u003c')}}/>:null}
    {marketplace ? <>
      <div className={styles.marketHeaderAssembly} data-marketplace-header-assembly="r7">
      <div className={styles.marketTop} data-marketplace-header-top>
        <div className={styles.marketTopInner}>
          <div className={styles.marketTopContext} aria-label={locale==='fr'?'Pays et devise':locale==='ar'?'البلد والعملة':'Country and currency'}>
            <VisitorCountry locale={locale}/>
            <VisitorCurrency locale={locale}/>
          </div>
          <nav className={styles.marketTopLinks} aria-label={locale==='fr'?'Liens rapides':locale==='ar'?'روابط سريعة':'Quick links'}>
            <Link href={`/angelcare-marketplace/${locale}/trust`}><ShieldCheck size={14} aria-hidden="true"/>{copy.trust}</Link>
            <Link href={`/angelcare-marketplace/${locale}/account/support`}><Headphones size={14} aria-hidden="true"/>{copy.support}</Link>
            <Link href={`/angelcare-marketplace/${locale}/professionals`}><UsersRound size={15} aria-hidden="true"/>{copy.professionals}</Link>
          </nav>
        </div>
      </div>
      <header className={styles.marketHeader} data-marketplace-header-main><div className={styles.marketHeaderInner}><a className={styles.mobileMenu} href="#marketplace-primary-navigation" aria-label={copy.menu}><Menu/></a><Link href={`/angelcare-marketplace/${locale}`} className={styles.marketBrand}><PromoLogo><Image src="/brand/angelcare-pearl-rim-colour-r1.png" alt="ANGELCARE" width={720} height={240} priority/></PromoLogo><span><strong>{brandCopy.audience}</strong><small>{brandCopy.promise}</small></span></Link><form action={`/angelcare-marketplace/${locale}/marketplace/search`} className={styles.headerSearch}><Search size={20}/><input name="q" aria-label={copy.searchLabel} placeholder={locale==='ar'?'ابحث في سوق أنجل كير':locale==='en'?'Search the ANGELCARE Marketplace':'Rechercher dans tout le Marketplace'}/><button type="submit">{locale==='ar'?'بحث':locale==='en'?'Search':'Rechercher'}</button></form><div className={styles.marketActions}><VisitorCountry locale={locale}/><Link href={`/angelcare-marketplace/${locale}/account/saved`} aria-label={locale==='ar'?'المحفوظات':locale==='en'?'Saved items':'Favoris'}><Heart/></Link><Link href={`/angelcare-marketplace/${locale}/marketplace/compare`} aria-label={locale==='ar'?'المقارنة':locale==='en'?'Compare':'Comparer'}><GitCompareArrows/></Link><Link href={`/angelcare-marketplace/${locale}/basket`} aria-label={locale==='fr'?'Panier':locale==='ar'?'السلة':'Basket'}><ShoppingBag/></Link><Link href={`/angelcare-marketplace/${locale}/account`} aria-label={copy.account}><UserRound/></Link></div></div></header>
      <nav data-marketplace-header-nav className={styles.marketNav} id="marketplace-primary-navigation" aria-label={locale==='ar'?'واجهات سوق أنجل كير':locale==='en'?'ANGELCARE atomic storefronts':'Storefronts atomiques ANGELCARE'}><div><div className={styles.marketStorefrontRail}>{storefrontNavigation.map(item=><Link className={styles.marketStorefrontLink} data-accent={item.accent} data-storefront={item.key} href={item.href} key={item.key}>{item.label}</Link>)}<MarketplaceBrandPair locale={locale}><KidFlixMarketplaceEntry locale={locale}/></MarketplaceBrandPair><Link className={styles.marketAllLink} href={`/angelcare-marketplace/${locale}/marketplace`}>{locale==='ar'?'كل السوق':locale==='en'?'All Marketplace':'Tout le Marketplace'}</Link></div><div className={styles.marketLocale} role="group" aria-label={copy.localeNav}>{localeSwitcher ?? (['fr','en','ar'] as const).map(code=><Link href={`/angelcare-marketplace/${code}`} data-active={locale===code} aria-current={locale===code?'true':undefined} aria-label={copy.languageNames[code]} key={code}>{localeNames[code]}</Link>)}</div></div></nav>
      </div>
      {/* Legacy Studio slot name retained; all campaign insertions are below the indivisible header. */}
      <LiveExperienceSlot name="above_navigation"/>
    </> : <header className={styles.header}><div className={styles.headerInner}><Link href={`/angelcare-marketplace/${locale}`} className={styles.brand}><PromoLogo><Image src="/brand/angelcare-pearl-rim-colour-r1.png" alt="ANGELCARE" width={720} height={240} priority/></PromoLogo><span className={styles.brandMeta}><strong>{brandCopy.audience}</strong><span>{brandCopy.promise}</span></span></Link><nav className={styles.nav} aria-label={copy.publicNav}>{navigation.slice(0,7).map(item=><Link href={item.href} key={item.id}>{item.label}</Link>)}<Link href={`/angelcare-marketplace/${locale}/contact`}>{copy.contact}</Link><MarketplaceBrandPair locale={locale}><KidFlixMarketplaceEntry locale={locale}/></MarketplaceBrandPair></nav><div className={styles.locale} role="group" aria-label={copy.localeNav}><VisitorCountry locale={locale}/>{(['fr','en','ar'] as const).map(code=><Link href={`/angelcare-marketplace/${code}`} data-active={locale===code} aria-current={locale===code?'true':undefined} aria-label={copy.languageNames[code]} key={code}>{localeNames[code]}</Link>)}</div></div></header>}
    <PromoSlot anchor="after-header"/><LiveExperienceSlot name="after_header"/><LiveExperienceSlot name="below_navigation"/>{!preview?<LiveExperienceLayer locale={locale}/>:null}{preview ? <div role="status" className={styles.previewStatus}>PRÉVISUALISATION GOUVERNÉE · NON PUBLIÉE</div> : null}<ContentElement className={marketplace?styles.marketMain:styles.main}><PromoSlot anchor="before-content"/><LiveExperienceSlot name="before_content"/><Suspense fallback={children}><ImageryProvider>{children}</ImageryProvider></Suspense>{seoPath&&!preview?<SeoEnhancements world="angelcare" path={seoPath} base={seoBase}/>:null}<LiveExperienceSlot name="after_content"/><PromoSlot anchor="after-content"/></ContentElement>
    <LiveExperienceSlot name="before_footer"/>{marketplace&&!preview?<StorefrontLogoPlacement locale={locale}/>:null}<EnterpriseFooter locale={locale} marketplace={marketplace}/><div className={countryStyles.credit}><a href="https://db-ip.com" target="_blank" rel="noopener noreferrer">IP Geolocation by DB-IP</a></div>
  </div></StorefrontLogoBoundary></MarketCurrencyProvider></PromoRuntime>
}
