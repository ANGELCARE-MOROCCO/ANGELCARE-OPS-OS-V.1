import {publicImagery} from '@/angelcare-marketplace/sanila-admin/imagery/service'
export const dynamic='force-dynamic'
export const runtime='nodejs'
export async function GET(r:Request){const u=new URL(r.url),headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};try{return Response.json(await publicImagery(u.searchParams.get('page')||'accueil',r.headers.get('host')||u.host),{headers})}catch{return Response.json({error:'SANILA_IMAGERY_UNAVAILABLE'},{status:503,headers})}}
