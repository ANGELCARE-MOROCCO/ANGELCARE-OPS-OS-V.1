import 'server-only'
import {sitemapIndex,sitemapPart} from '../../public-indexing/runtime'
export async function publicSitemap(page?:number){return page===undefined?sitemapIndex('jobkix'):sitemapPart('jobkix','jobs-'+page+'.xml')}
