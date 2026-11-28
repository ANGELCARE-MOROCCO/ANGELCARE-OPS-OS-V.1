import type { Metadata } from 'next'
import { staticMetadata,url,isLocale } from '@/angelcare-marketplace/localization-intelligence/publisher/policy'
import { cmsMetadata } from '@/angelcare-marketplace/localization-intelligence/publisher/repository'
import { notFound, permanentRedirect } from 'next/navigation'

import { HomepageFlagship } from '@/angelcare-marketplace/homepage-flagship/components/HomepageFlagship'
import { getHomepageExperience } from '@/angelcare-marketplace/homepage-flagship/repository'
import type { HomepageLocale } from '@/angelcare-marketplace/homepage-flagship/types'
import { GlobalPublicShell } from '@/angelcare-marketplace/public-universe/components/GlobalPublicShell'
import { PublicPageRenderer } from '@/angelcare-marketplace/public-universe/components/PublicPageRenderer'
import { getPublicPage, publicRoutePath } from '@/angelcare-marketplace/public-universe/repository'

const locales = new Set(['fr', 'en', 'ar'])
type PublicLocale = HomepageLocale

const legacyRouteAliases: Record<PublicLocale, Record<string, string>> = {
  fr: { etablissements: 'establishments', entreprises: 'corporates', confiance: 'trust', hotels: 'hospitality', cliniques: 'health-partners', 'cliniques-maternite': 'health-partners' },
  en: {}, ar: {},
}

function canonicalAlias(locale: PublicLocale, slug: string): string | null { return legacyRouteAliases[locale][slug] || null }

export async function generateMetadata({params}:{params:Promise<{locale:string;slug?:string[]}>}):Promise<Metadata>{const current=await params;if(!isLocale(current.locale))return {robots:{index:false,follow:false}};const locale=current.locale,slug=publicRoutePath(current.slug),alias=canonicalAlias(locale,slug);if(alias)return {...staticMetadata(locale,alias),alternates:{canonical:url(locale,alias)}};if(slug==='accueil')return staticMetadata(locale,'');const result=await getPublicPage({locale,slug});if(!result)return {robots:{index:false,follow:true}};return cmsMetadata(locale,slug,{...result.page})}

export default async function Page({ params }: { params: Promise<{ locale: string; slug?: string[] }> }) {
  const current = await params
  if (!locales.has(current.locale)) notFound()
  const locale = current.locale as PublicLocale
  const slug = publicRoutePath(current.slug)
  const alias = canonicalAlias(locale, slug)
  if (alias) permanentRedirect(`/angelcare-marketplace/${locale}/${alias}`)
  if (slug === 'accueil') {
    const homepage = await getHomepageExperience({ locale }).catch(() => null)
    if (homepage) return <GlobalPublicShell locale={locale} navigation={homepage.navigation} variant="marketplace"><HomepageFlagship experience={homepage}/></GlobalPublicShell>
  }
  const result = await getPublicPage({ locale, slug }).catch(() => null)
  if (!result) notFound()
  return <GlobalPublicShell locale={locale} navigation={result.navigation}><PublicPageRenderer experience={result} locale={locale}/></GlobalPublicShell>
}
