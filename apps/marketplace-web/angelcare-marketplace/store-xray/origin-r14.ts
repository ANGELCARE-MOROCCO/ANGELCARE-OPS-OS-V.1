import {publicRouteR18} from './unified-policy-r18'
import {recordUnifiedOriginR18} from './unified-repository-r18'
import { countryForHeaders } from '../visitor-country/lookup'
import { createServiceClient } from '@/lib/supabase/server'
import { trackingAllowedOnPath } from '@/components/compliance/consent-policy'
/** Document requests are separate from browser signals and never unique-visitor counts. */
export function isXrayOriginDocumentR14(request:Request,pathname:string){
 const h=request.headers
 if(request.method!=='GET'||!publicRouteR18(pathname))return false
 if(h.get('dnt')==='1'||h.get('sec-gpc')==='1')return false
 if(h.has('rsc')||h.has('next-router-prefetch')||h.has('next-router-segment-prefetch')||/prefetch|prerender/i.test((h.get('purpose')||'')+' '+(h.get('sec-purpose')||'')))return false
 const dest=h.get('sec-fetch-dest')
 return (dest==='document'||(!dest&&/text\/html/i.test(h.get('accept')||''))) && !/\.[a-z0-9]{1,8}$/i.test(pathname)
}
export async function recordXrayOriginR14(request:Request){
 await recordUnifiedOriginR18(request)
 if(!trackingAllowedOnPath(new URL(request.url).pathname))return
 const country=await countryForHeaders(request.headers)
 const db=await createServiceClient()
 const {error}=await db.rpc('angelcare_xray_origin_signal_r14',{p_country:country.code||'??'})
 if(error)throw Error('X-Ray R14 origin signal unavailable: '+(error.code||'database'))
}
