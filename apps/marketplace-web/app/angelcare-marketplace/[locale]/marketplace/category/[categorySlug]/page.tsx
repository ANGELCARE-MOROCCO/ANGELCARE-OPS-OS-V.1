import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { seoMetadata } from '@/angelcare-marketplace/seo-power/public'
import { createServiceClient } from '@/lib/supabase/server'
import { CategoryCollection } from '@/angelcare-marketplace/public-discovery/CategoryCollection'
import { Storefront } from '@/angelcare-marketplace/catalog-discovery/components/Storefront'
import {businessTerritoryFromSearch} from '@/angelcare-marketplace/business-worlds/repository'
import { storefrontExperience } from '@/angelcare-marketplace/catalog-discovery/repository'
import { storefrontHero } from '@/angelcare-marketplace/catalog-discovery/content'
import type { CatalogLocale, StorefrontKey } from '@/angelcare-marketplace/catalog-discovery/types'

const keys = ['families','home-services','development','kits','academy','establishments','hospitality','health-partners','corporates','partner-os','quality-check','professionals'] as const
const locales = new Set<string>(['fr','en','ar'])
const safeSlug = (slug: string) => /^[a-z0-9][a-z0-9_.-]{0,119}$/i.test(slug)
const isStorefront = (slug: string): slug is StorefrontKey => keys.includes(slug as StorefrontKey)

type RouteParams = Promise<{locale:string;categorySlug:string}>
type CategoryRow = { category_key:string|null; title:string|null; short_description:string|null; locale:string|null }

/** The sitemap publishes category slugs; CategoryCollection queries category_key.
 * Resolve both from the same published row instead of rendering a soft-404.
 * Errors must not be interpreted as an unpublished category. */
async function publishedCategory(slug: string, locale: CatalogLocale): Promise<CategoryRow|null> {
  const db = await createServiceClient()
  const result = await db
    .from('angelcare_marketplace_catalog_categories')
    .select('category_key,title,short_description,locale')
    .eq('slug', slug)
    .eq('status', 'published')
    .limit(100)
  if (result.error) throw result.error
  const rows = (result.data || []) as CategoryRow[]
  return rows.find(row => row.locale === locale)
    || rows.find(row => row.locale === 'fr')
    || rows[0]
    || null
}

export async function generateMetadata({params}:{params:RouteParams}):Promise<Metadata> {
  const {locale,categorySlug} = await params
  if (!locales.has(locale) || !safeSlug(categorySlug)) return { robots: {index:false,follow:false} }
  const safe = locale as CatalogLocale
  const path = `/angelcare-marketplace/${safe}/marketplace/category/${encodeURIComponent(categorySlug)}`
  if (isStorefront(categorySlug)) {
    const hero = storefrontHero(categorySlug, safe)
    return seoMetadata('angelcare', path, {
      title: hero.title,
      description: hero.lead,
      alternates: {canonical: path},
    })
  }
  const record = await publishedCategory(categorySlug, safe)
  if (!record?.category_key || !record.title) return {robots:{index:false,follow:false}}
  return seoMetadata('angelcare', path, {
    title: record.title,
    description: record.short_description || undefined,
    alternates: {canonical:path},
  })
}

export default async function Page({
  params,searchParams,
}:{
  params:RouteParams
  searchParams:Promise<Record<string,string|string[]|undefined>>
}){
  const {locale,categorySlug} = await params
  if (!locales.has(locale) || !safeSlug(categorySlug)) notFound()
  const safe = locale as CatalogLocale
  if (isStorefront(categorySlug)) {
    return <Storefront experience={await storefrontExperience({locale:safe,key:categorySlug,territoryCode:businessTerritoryFromSearch(await searchParams)})}/>
  }
  const category = await publishedCategory(categorySlug, safe)
  if (!category?.category_key) notFound()
  const search = await searchParams
  const value = Array.isArray(search.page) ? search.page[0] : search.page
  const page = Math.max(1, Math.min(100000, Math.floor(Number(value)||1)))
  return <CategoryCollection categoryKey={category.category_key} publicSlug={categorySlug} locale={safe} page={page}/>
}
