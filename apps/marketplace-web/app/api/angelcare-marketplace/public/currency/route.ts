import {NextRequest,NextResponse} from 'next/server'
import {countryForHeaders} from '@/angelcare-marketplace/visitor-country/lookup'
import {publicCurrency} from '@/angelcare-marketplace/one-world-currency/public-projection'
export const dynamic='force-dynamic'
export const runtime='nodejs'
export async function GET(request:NextRequest){
 const {code}=await countryForHeaders(request.headers)
 return NextResponse.json(await publicCurrency(code),{headers:{'Cache-Control':'private, no-store'}})
}
