import { publisherInventory } from '@/angelcare-marketplace/localization-intelligence/publisher/repository'
import { CHUNK, sitemapXml } from '@/angelcare-marketplace/localization-intelligence/publisher/policy'
export const dynamic='force-dynamic'
export async function GET(_request:Request,{params}:{params:Promise<{part:string}>}) {
  if (process.env.ANGELCARE_PUBLISHER_DISCOVERY_R2 !== 'enabled') return new Response('Not found',{status:404})
  const {part}=await params
  if(!/^(0|[1-9][0-9]*)\\.xml$/.test(part))return new Response('Not found',{status:404})
  const index=Number(part.slice(0,-4))
  if(!Number.isSafeInteger(index))return new Response('Not found',{status:404})
  try {
    const entries=await publisherInventory(), offset=index*CHUNK
    if(offset>=entries.length)return new Response('Not found',{status:404})
    return new Response(sitemapXml(entries.slice(offset,offset+CHUNK)),{headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'public, max-age=300'}})
  } catch {
    return new Response('Sitemap temporarily unavailable',{status:503,headers:{'Retry-After':'300','Cache-Control':'no-store'}})
  }
}
