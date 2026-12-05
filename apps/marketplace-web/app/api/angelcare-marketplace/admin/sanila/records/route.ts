import {requireMarketplaceApiContext} from '@/angelcare-marketplace/auth/context'
import {readSanilaRecords} from '@/angelcare-marketplace/sanila-admin/records'
export const dynamic='force-dynamic'
export const runtime='nodejs'
export async function GET(request:Request){
 try{await requireMarketplaceApiContext('marketplace.public.inquiries.manage');return Response.json({ok:true,data:await readSanilaRecords(new URL(request.url).searchParams)},{headers:{'Cache-Control':'no-store'}})}
 catch(e){return Response.json({ok:false,error:e instanceof Error?e.message:'Registre SANILA indisponible.'},{status:400,headers:{'Cache-Control':'no-store'}})}
}
