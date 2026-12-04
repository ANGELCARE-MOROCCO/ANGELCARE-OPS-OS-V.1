import {publicImagery} from '@/angelcare-marketplace/sanila-admin/imagery/service'
export const dynamic='force-dynamic'
export const runtime='nodejs'
export async function GET(r:Request){try{return Response.json(await publicImagery(new URL(r.url).searchParams.get('page')||'accueil'),{headers:{'Cache-Control':'no-store'}})}catch{return Response.json({error:'IMAGERY_UNAVAILABLE'},{status:503})}}
