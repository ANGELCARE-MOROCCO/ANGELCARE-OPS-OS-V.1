import {createServiceClient} from '@/lib/supabase/server'
export const dynamic='force-dynamic'
const headers={'content-type':'text/html; charset=utf-8','cache-control':'private, no-store','referrer-policy':'no-referrer','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"}
const page=(body:string,status=200)=>new Response('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AngelCare · Email preferences</title><body style="font-family:Arial,sans-serif;margin:32px;color:#081c48"><h1>Email preferences</h1>'+body+'</body></html>',{status,headers})
export async function GET(){return page('<p>Confirmer le désabonnement / Confirm unsubscribe / تأكيد إلغاء الاشتراك</p><form method="post"><button type="submit">Confirmer / Confirm / تأكيد</button></form>')}
export async function POST(request:Request,{params}:{params:Promise<{token:string}>}){
 const {token}=await params
 if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(token))return page('<p>Invalid link.</p>',400)
 if(request.headers.get('origin')!==new URL(request.url).origin)return page('<p>Invalid origin.</p>',403)
 try{const db=await createServiceClient();const r=await db.rpc('ac_ec_r7_unsubscribe',{p_token:token});if(r.error)throw Error('UNAVAILABLE');return page('<p>Votre demande a été traitée. / Your request has been processed. / تمت معالجة طلبك.</p>')}catch{return page('<p>Service temporairement indisponible. / Please try again.</p>',503)}
}
