import {canonicalMetadata} from '@/angelcare-marketplace/public-indexing/policy'
import { canonicalLegalAlias } from '@/angelcare-marketplace/compliance/legal-policy'
import { seoMetadata } from '@/angelcare-marketplace/seo-power/public'
import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'

import { MegaCommerceHomepage as HomepageFlagship } from '@/angelcare-marketplace/homepage-megacommerce/MegaCommerceHomepage'
import { getHomepageExperience } from '@/angelcare-marketplace/homepage-flagship/repository'
import type { HomepageLocale } from '@/angelcare-marketplace/homepage-flagship/types'
import { MarketplaceIndex } from '@/angelcare-marketplace/catalog-discovery/components/MarketplaceIndex'
import { searchDiscovery } from '@/angelcare-marketplace/catalog-discovery/repository'
import type { CatalogLocale } from '@/angelcare-marketplace/catalog-discovery/types'
import { GlobalPublicShell } from '@/angelcare-marketplace/public-universe/components/GlobalPublicShell'
import { PublicPageRenderer } from '@/angelcare-marketplace/public-universe/components/PublicPageRenderer'
import { getPublicPage, getPublishedStudioHomepage, publicRoutePath } from '@/angelcare-marketplace/public-universe/repository'
import { SanilaPublicUniverse } from '@/angelcare-marketplace/sanila-public/SanilaPublicUniverse'
import { getSanilaWorldState } from '@/angelcare-marketplace/sanila-world/repository'
import { SANILA_LOCKED_ROUTES } from '@/angelcare-marketplace/sanila-world/world-engine'
import { isSanilaPublicRoute, resolveSanilaPublicSlug } from '@/angelcare-marketplace/sanila-public/content'
import { getSanilaPublicMetadata } from '@/angelcare-marketplace/sanila-public/metadata'
import { resolvePublishedDictionary } from '@/angelcare-marketplace/localization-intelligence/runtime'

const locales = new Set(['fr', 'en', 'ar'])
type PublicLocale = HomepageLocale

const legacyRouteAliases: Record<PublicLocale, Record<string, string>> = {
  fr: { etablissements: 'establishments', entreprises: 'corporates', confiance: 'trust', hotels: 'hospitality', cliniques: 'health-partners', 'cliniques-maternite': 'health-partners' },
  en: {}, ar: {},
}

function canonicalAlias(locale: PublicLocale, slug: string): string | null { return canonicalLegalAlias(slug) || legacyRouteAliases[locale][slug] || null }

async function nativeMetadata({ params }: { params: Promise<{ locale: string; slug?: string[] }> }): Promise<Metadata> {
  const current = await params
  if (!locales.has(current.locale)) return {}
  const locale = current.locale as PublicLocale
  const dictionary = locale === 'fr' ? null : await resolvePublishedDictionary(locale, 'public').catch(() => null)
  const translated = (value: string | null | undefined) => value ? dictionary?.bySource[value] || value : undefined
  const slug = current.slug?.length ? publicRoutePath(current.slug) : 'accueil'
  const alias = canonicalAlias(locale, slug)
  if(locale==='fr'&&(slug==='sanila'||slug.startsWith('sanila/'))){
    if(isSanilaPublicRoute(slug)){
      const original=getSanilaPublicMetadata(slug)
      const child=resolveSanilaPublicSlug(slug)
      if(!child||SANILA_LOCKED_ROUTES.has(child))return original
      const world=await getSanilaWorldState().catch(()=>null)
      const page=world?.pages[child]
      if(!page?.publishedData||page.deletedAt||page.pausedAt)return original
      return {
        ...original,
        title:page.seo?.title||page.title,
        description:page.seo?.description||undefined,
        robots:{index:!page.seo?.noindex,follow:true},
      }
    }
    const child=slug.slice('sanila/'.length)
    const world=await getSanilaWorldState().catch(()=>null)
    const page=world?.pages[child]
    if(!page||!page.publishedData||page.deletedAt||page.pausedAt||SANILA_LOCKED_ROUTES.has(child))
      return {title:'SANILA — Page indisponible',robots:{index:false,follow:false}}
    return {
      title:page.seo?.title||page.title,
      description:page.seo?.description||undefined,
      robots:{index:!page.seo?.noindex,follow:true},
      alternates:{canonical:'/angelcare-marketplace/fr/sanila/'+child},
    }
  }
  if (alias) return { title: 'ANGELCARE Marketplace', alternates: { canonical: `/angelcare-marketplace/${locale}/${alias}` } }
  if (slug === 'accueil') {
    const studioHomepage = await getPublishedStudioHomepage({ locale }).catch(() => null)
    if (studioHomepage) return {
      title: translated(studioHomepage.page.seo_title || studioHomepage.page.title),
      description: translated(studioHomepage.page.seo_description || studioHomepage.page.description),
      alternates: { canonical: `/angelcare-marketplace/${locale}` },
    }
    const homepage = await getHomepageExperience({ locale }).catch(() => null)
    const campaign = homepage?.campaigns[0]
    if (campaign) return { title: translated(campaign.title), description: translated(campaign.subtitle), alternates: { canonical: `/angelcare-marketplace/${locale}` } }
  }
  const result = await getPublicPage({ locale, slug }).catch(() => null)
  if (!result) return { title: 'ANGELCARE Marketplace', other:{'seo-power-body':'none'} }
  return { title: translated(result.page.seo_title || result.page.title), description: translated(result.page.seo_description || result.page.description), alternates: { canonical: result.page.canonical_url || undefined }, ...(result.page.sensitive?{robots:{index:false,follow:false}}:{}) }
}

export default async function Page({ params }: { params: Promise<{ locale: string; slug?: string[] }> }) {
  const current = await params
  if (!locales.has(current.locale)) notFound()
  const locale = current.locale as PublicLocale
  const seoPath=`/angelcare-marketplace/${locale}${current.slug?.length?"/"+current.slug.join("/"):""}`
  const seoBase=await nativeMetadata({params:Promise.resolve(current)})
  const slug = current.slug?.length ? publicRoutePath(current.slug) : 'accueil'
  const alias = canonicalAlias(locale, slug)
  if (alias) permanentRedirect(`/angelcare-marketplace/${locale}/${alias}`)
  if(locale==='fr'&&(slug==='sanila'||slug.startsWith('sanila/'))){
    const sanilaSlug=resolveSanilaPublicSlug(slug)||slug.slice('sanila/'.length)
    if(!sanilaSlug)notFound()
    if(!isSanilaPublicRoute(slug)){
      const world=await getSanilaWorldState().catch(()=>null)
      const record=world?.pages[sanilaSlug]
      if(!record?.publishedData||record.deletedAt||record.pausedAt||SANILA_LOCKED_ROUTES.has(sanilaSlug))notFound()
    }
    return <SanilaPublicUniverse slug={sanilaSlug} locale={locale}/>
  }
  if (slug === 'accueil') {
    // MODERN STUDIO HOMEPAGE AUTHORITY — blue/green, fail-open.
    // A freshly published Homepage Pro Max page wins without mutating the legacy
    // Homepage record. If none is published/valid, the established Flagship path
    // remains the continuity fallback.
    const studioHomepage = await getPublishedStudioHomepage({ locale }).catch(() => null)
    if (studioHomepage) {
      return (
        <GlobalPublicShell seoPath={seoPath} seoBase={seoBase} locale={locale} navigation={studioHomepage.navigation} variant="marketplace" homepageRenderer="studio">
          <PublicPageRenderer experience={studioHomepage} locale={locale} />
        </GlobalPublicShell>
      )
    }

    // MARKETPLACE_LOCALE_ROOT_FAIL_OPEN
    //
    // The canonical public entrypoint must remain commercially available
    // even when optional Homepage Flagship / CMS configuration is unavailable.
    //
    // Priority:
    // 1. Homepage Flagship
    // 2. Existing Marketplace catalogue experience
    // 3. Static continuity surface
    //
    // A valid locale root must never degrade into Next.js notFound().
    const homepage = await getHomepageExperience({ locale }).catch(() => null)

    if (homepage) {
      return (
        <GlobalPublicShell seoPath={seoPath} seoBase={seoBase}
          locale={locale}
          navigation={homepage.navigation}
          variant="marketplace"
          homepageRenderer="flagship"
        >
          <HomepageFlagship experience={homepage} />
        </GlobalPublicShell>
      )
    }

    const discovery = await searchDiscovery({
      locale: locale as CatalogLocale,
      limit: 80,
    }).catch(() => null)

    if (discovery) {
      return <MarketplaceIndex data={discovery} />
    }

    const continuityCopy = locale === 'fr'
      ? {
          eyebrow: 'ANGELCARE MARKETPLACE',
          title: 'Bienvenue dans votre univers AngelCare',
          body: 'Notre Marketplace reste disponible pendant la synchronisation de ses contenus dynamiques.',
        }
      : locale === 'ar'
        ? {
            eyebrow: 'ANGELCARE MARKETPLACE',
            title: 'مرحباً بكم في عالم AngelCare',
            body: 'يظل Marketplace متاحاً أثناء مزامنة المحتوى الديناميكي.',
          }
        : {
            eyebrow: 'ANGELCARE MARKETPLACE',
            title: 'Welcome to your AngelCare universe',
            body: 'Our Marketplace remains available while dynamic content is synchronizing.',
          }

    return (
      <GlobalPublicShell seoPath={seoPath} seoBase={seoBase} locale={locale} navigation={[]} variant="marketplace" homepageRenderer="continuity">
        <main
          dir={locale === 'ar' ? 'rtl' : 'ltr'}
          style={{
            minHeight: '100vh',
            background: '#ffffff',
            color: '#102847',
            display: 'grid',
            placeItems: 'center',
            padding: '48px 24px',
            fontFamily: 'Arial, Helvetica, sans-serif',
          }}
        >
          <section
            style={{
              width: '100%',
              maxWidth: 920,
              border: '1px solid #e6ebf1',
              borderRadius: 24,
              padding: '56px 48px',
              boxShadow: '0 20px 60px rgba(16, 40, 71, 0.08)',
              background: '#ffffff',
            }}
          >
            <p
              style={{
                margin: 0,
                fontSize: 13,
                fontWeight: 800,
                letterSpacing: '0.18em',
              }}
            >
              {continuityCopy.eyebrow}
            </p>

            <h1
              style={{
                margin: '18px 0 14px',
                fontSize: 'clamp(34px, 6vw, 68px)',
                lineHeight: 1.02,
                letterSpacing: '-0.04em',
              }}
            >
              {continuityCopy.title}
            </h1>

            <p
              style={{
                margin: 0,
                maxWidth: 680,
                fontSize: 18,
                lineHeight: 1.7,
                color: '#53657a',
              }}
            >
              {continuityCopy.body}
            </p>
          </section>
        </main>
      </GlobalPublicShell>
    )
  }

  const result = await getPublicPage({ locale, slug }).catch(() => null)
  if (!result) notFound()
  return <GlobalPublicShell seoPath={seoPath} seoBase={seoBase} locale={locale} navigation={result.navigation} variant={slug==='contact'?'marketplace':'standard'}><PublicPageRenderer experience={result} locale={locale}/></GlobalPublicShell>
}

export async function generateMetadata(props:{params:Promise<{locale:string;slug?:string[]}>}):Promise<Metadata>{const p=await props.params;const base=await nativeMetadata(props);if(p.locale==='fr'&&(p.slug?.[0]==='sanila'))return canonicalMetadata(`/angelcare-marketplace/${p.locale}/${p.slug.join('/')}`,base);return seoMetadata('angelcare',`/angelcare-marketplace/${p.locale}${p.slug?.length?"/"+p.slug.join("/"):""}`,base);}
