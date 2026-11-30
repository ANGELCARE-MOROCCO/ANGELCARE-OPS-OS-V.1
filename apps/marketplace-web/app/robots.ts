import type { MetadataRoute } from 'next'
import { buildRobots } from '@/angelcare-marketplace/web-presence/runtime'
import { appendJobkixSitemap } from '@/angelcare-marketplace/jobkix/sitemap'
export const dynamic = 'force-dynamic'
export const revalidate = 0

export default async function robots(): Promise<MetadataRoute.Robots> {
  const value = await appendJobkixSitemap(await buildRobots())
  const entries = Array.isArray(value.sitemap) ? value.sitemap : value.sitemap ? [value.sitemap] : []
  const origins = [...new Set(entries.flatMap(entry => {
    try { return [new URL(entry).origin] }
    catch { return [] }
  }))]
  const existing = [...entries, ...origins.map(origin => origin + '/seo-power-sitemap.xml')]
  const extended = process.env.ANGELCARE_PUBLISHER_DISCOVERY_R2 === 'enabled'
    && origins.includes('https://my.angelcarehub.com')
    ? [...existing, 'https://my.angelcarehub.com/angelcare-marketplace/publisher-sitemap.xml']
    : existing
  return { ...value, sitemap: [...new Set(extended)] }
}
