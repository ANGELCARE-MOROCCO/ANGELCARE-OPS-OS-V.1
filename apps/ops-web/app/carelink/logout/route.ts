import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { APP_SESSION_COOKIE } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { CARELINK_STAFF_ORIGIN, isCareLinkStaffHost } from '@/lib/carelink/staff-origin'
export const dynamic = 'force-dynamic'
export async function POST(request: Request) {
  if (!isCareLinkStaffHost(request.headers, new URL(request.url).hostname) || request.headers.get('origin') !== CARELINK_STAFF_ORIGIN) return new NextResponse(null, {status:403})
  const token = (await cookies()).get(APP_SESSION_COOKIE)?.value
  if (token) {
    const db = await createClient()
    const {error} = await db.from('app_sessions').delete().eq('session_token',token)
    if (error) return new NextResponse('Déconnexion indisponible. Réessayez.', {status:503,headers:{'Cache-Control':'no-store'}})
  }
  const response = NextResponse.redirect(CARELINK_STAFF_ORIGIN+'/carelink/login',303)
  response.cookies.set(APP_SESSION_COOKIE,'',{path:'/',httpOnly:true,secure:true,sameSite:'lax',maxAge:0})
  response.headers.set('Cache-Control','no-store')
  return response
}

