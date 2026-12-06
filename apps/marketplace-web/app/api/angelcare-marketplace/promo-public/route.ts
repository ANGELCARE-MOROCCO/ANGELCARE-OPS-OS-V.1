import {published} from '@/angelcare-marketplace/promo-studio/repository'
import {WORLDS,PAGES,type World} from '@/angelcare-marketplace/promo-studio/model'
export const dynamic='force-dynamic'
export async function GET(r:Request){const params=new URL(r.url).searchParams,world=params.get('world') as World,page=params.get('page')||'';if(!WORLDS.includes(world)||!PAGES[world].includes(page))return Response.json({rows:[]},{status:400});try{return Response.json({rows:await published(world,page)},{headers:{'cache-control':'public, max-age=0, s-maxage=5'}})}catch{return Response.json({rows:[]},{status:503,headers:{'cache-control':'no-store'}})}}
