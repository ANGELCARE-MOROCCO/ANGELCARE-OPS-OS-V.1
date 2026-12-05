import {revalidateTag} from 'next/cache'
import {OWC_PUBLIC_TAG} from '@/angelcare-marketplace/one-world-currency/public-projection'

import { requireMarketplaceApiContext } from '@/angelcare-marketplace/auth/context'
import { apiFailure,apiSuccess,parseJsonObject,requestId } from '@/angelcare-marketplace/server/request'
import { snapshot,mutate } from '@/angelcare-marketplace/one-world-currency/server'
export const dynamic='force-dynamic'
export async function GET(request:Request){
 const id=requestId(request)
 try{await requireMarketplaceApiContext('marketplace.admin.access');return apiSuccess(await snapshot(),{requestId:id})}
 catch(e){return apiFailure(e,id)}
}
export async function POST(request:Request){
 const id=requestId(request)
 try{const ctx=await requireMarketplaceApiContext('marketplace.admin.access');const input=await parseJsonObject(request);const result=await mutate(input,ctx.actor.id);if(input.action!=='simulate')revalidateTag(OWC_PUBLIC_TAG,{expire:0});return apiSuccess(result,{requestId:id})}
 catch(e){return apiFailure(e,id)}
}
