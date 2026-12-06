import {published} from '@/angelcare-marketplace/promo-studio/repository'
import {WORLDS,type World} from '@/angelcare-marketplace/promo-studio/model'
export const dynamic='force-dynamic'
export async function GET(r:Request){const world=new URL(r.url).searchParams.get('world') as World;if(!WORLDS.includes(world))return Response.json({rows:[]},{status:400});try{return Response.json({rows:await published(world)},{headers:{'cache-control':'public, max-age=0, s-maxage=5'}})}catch{return Response.json({rows:[]},{status:503,headers:{'cache-control':'no-store'}})}}
