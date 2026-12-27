import { emcPrincipal } from '@/lib/emc-service'
import { cookies } from 'next/headers'
import { createServiceClient } from '@/lib/supabase/server'
import { APP_SESSION_COOKIE } from '@/lib/auth/session'
import { DEMO_COOKIE } from '@/lib/sanila-demo/authority'

export async function getCurrentUser() {
  const machine = emcPrincipal()
  const cookieStore = await cookies()
  if (cookieStore.get(DEMO_COOKIE)?.value) return null
  const token = cookieStore.get(APP_SESSION_COOKIE)?.value

  if (!token && !machine) return null

  const supabase = await createServiceClient()

  const { data: session, error: sessionError } = machine ? {data: {user_id:machine.id,created_at:null,mfa_verified_at:null}, error:null} : await supabase
    .from('app_sessions')
    .select('*')
    .eq('session_token', token)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle()

  // A transient database failure must not masquerade as a revoked session.
  if (sessionError) throw new Error('SESSION_BACKEND_UNAVAILABLE')
  if (!session?.user_id) return null

  const { data: user, error: userError } = await supabase
    .from('app_users')
    .select('*')
    .eq('id', session.user_id)
    .maybeSingle()

  if (userError) throw new Error('SESSION_BACKEND_UNAVAILABLE')
  if (!user || user.status !== 'active') return null

  const { data: tenantAccess, error: tenantAccessError } = await supabase
      .from('angelcare360_operator_tenant_access_accounts')
      .select('status,security_policy,access_starts_at,access_expires_at,mfa_enrolled_at')
      .eq('app_user_id', user.id)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle()
  // Fail closed, preserving the cookie, when the policy authority is unavailable.
  if (tenantAccessError) throw new Error('SESSION_BACKEND_UNAVAILABLE')
  if (tenantAccess) {
      const now = Date.now()
      const startsAt = tenantAccess.access_starts_at ? new Date(tenantAccess.access_starts_at).getTime() : null
      const expiresAt = tenantAccess.access_expires_at ? new Date(tenantAccess.access_expires_at).getTime() : null
      if (tenantAccess.status !== 'active' || (startsAt && startsAt > now) || (expiresAt && expiresAt <= now)) return null
      const policy = (tenantAccess.security_policy || {}) as Record<string, unknown>
      const durationHours = Math.max(1, Math.min(168, Number(policy.session_duration_hours || 12)))
      const createdAt = session.created_at ? new Date(session.created_at).getTime() : null
      if (createdAt && createdAt + durationHours * 3600000 <= now) return null
      if (Boolean(policy.require_mfa) && (machine || (tenantAccess.mfa_enrolled_at && !session.mfa_verified_at))) return null
    }
  return user
}
