import { publisherInventory } from '@/angelcare-marketplace/localization-intelligence/publisher/repository'
import { CHUNK, sitemapXml, sitemapIndex } from '@/angelcare-marketplace/localization-intelligence/publisher/policy'
export const dynamic = 'force-dynamic'
export async function GET() {
  if (process.env.ANGELCARE_PUBLISHER_DISCOVERY_R2 !== 'enabled') return new Response('Not found', {status:404})
  try {
    const entries = await publisherInventory()
    return new Response(entries.length > CHUNK ? sitemapIndex(entries.length).replaceAll('https://my.angelcarehub.com/sitemaps/', 'https://my.angelcarehub.com/angelcare-marketplace/publisher-sitemaps/') : sitemapXml(entries), {headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'public, max-age=300'}})
  } catch {
    return new Response('Sitemap temporarily unavailable', {status:503, headers:{'Retry-After':'300','Cache-Control':'no-store'}})
  }
}
