import {sitemapPart} from '@/angelcare-marketplace/public-indexing/runtime'
export const runtime='nodejs'
export const dynamic='force-dynamic'
export async function GET(_request:Request,{params}:{params:Promise<{world:string;part:string}>}){const {world,part}=await params;return sitemapPart(world,part)}
