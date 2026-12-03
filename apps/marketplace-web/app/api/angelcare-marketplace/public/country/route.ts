import {countryForHeaders, COUNTRY_HEADER_NAMES} from '@/angelcare-marketplace/visitor-country/lookup'
export const runtime='nodejs'
export const dynamic='force-dynamic'
export async function GET(request:Request){const result=await countryForHeaders(request.headers);return Response.json(result,{headers:{'Cache-Control':'private, no-store, max-age=0','Vary':COUNTRY_HEADER_NAMES.join(', '),'X-Content-Type-Options':'nosniff'}})}
