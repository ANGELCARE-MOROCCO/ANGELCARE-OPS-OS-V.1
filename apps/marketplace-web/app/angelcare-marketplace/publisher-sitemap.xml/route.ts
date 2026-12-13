import {sitemapIndex} from '@/angelcare-marketplace/public-indexing/runtime'
export const dynamic='force-dynamic'
export async function GET(){return sitemapIndex('angelcare')}
