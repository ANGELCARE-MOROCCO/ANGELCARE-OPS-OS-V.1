import {createServiceClient} from '@/lib/supabase/server'
export const dynamic='force-dynamic'
const gif=Uint8Array.from(Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7','base64'))
export async function GET(request:Request,{params}:{params:Promise<{token:string}>}){
 const {token}=await params,ua=request.headers.get('user-agent')||''
 if(process.env.ANGELCARE_EMAILING_CENTER_R7_ENABLED==='true'&&/^[a-f0-9-]{36}$/i.test(token)&&ua&&!/bot|crawler|scanner|preview|headless|prefetch/i.test(ua)){
  try{const db=await createServiceClient();await db.rpc('ac_ec_r7_open',{p_token:token})}catch{/* always return the same pixel */}
 }
 return new Response(gif,{headers:{'content-type':'image/gif','cache-control':'private, no-store, max-age=0','x-content-type-options':'nosniff'}})
}
