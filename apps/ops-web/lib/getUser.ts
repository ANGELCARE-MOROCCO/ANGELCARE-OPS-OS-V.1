import { emcPrincipal } from '@/lib/emc-service'
import { cookies } from 'next/headers'
import { createServiceClient } from '@/lib/supabase/server'
import { APP_SESSION_COOKIE } from '@/lib/auth/session'

export async function getCurrentUser() {
  const machine = emcPrincipal()
  const cookieStore = await cookies()
  const token = cookieStore.get(APP_SESSION_COOKIE)?.value

  if (!token && !machine) return null

  const supabase = await createServiceClient()

  const { data: session, error: sessionError } = machine ? {data: {user_id:machine.id,created_at:null,mfa_verified_at:null}, error:null} : await supabase
    .from('app_sessions')
    .select('*')
    .eq('session_token', token)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle()

  if (sessionError || !session?.user_id) return null

  const { data: user, error: userError } = await supabase
    .from('app_users')
    .select('*')
    .eq('id', session.user_id)
    .maybeSingle()

  if (userError || !user || user.status !== 'active') return null

  return user
}
