import {sitemapIndex} from '@/angelcare-marketplace/public-indexing/runtime'
export const runtime='nodejs'
export const dynamic='force-dynamic'
export async function GET(){return sitemapIndex('kidflix')}
