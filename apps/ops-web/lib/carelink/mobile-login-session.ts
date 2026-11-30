import { cookies } from 'next/headers'
import { APP_SESSION_COOKIE } from '@/lib/auth/session'
import { createServiceClient, createClient } from '@/lib/supabase/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { getSupabaseEnv } from '@/lib/supabase/env'
import { generateSessionToken } from '@/lib/auth/session'

type AnyRecord = Record<string, any>
type SupabaseClient = Awaited<ReturnType<typeof createClient>>

const ACTIVE_ACCESS_STATUSES = new Set(['active', 'enabled', 'approved', 'live'])
const MOBILE_APP_USER_PASSWORD_HASH = 'carelink-supabase-auth-managed'
const MOBILE_APP_USER_PERMISSIONS = ['profile.view', 'staff_portal.view', 'interventions.view']

export class CareLinkMobileLoginError extends Error {
  code: string
  status: number

  constructor(message: string, code = 'carelink_mobile_login_failed', status = 401) {
    super(message)
    this.name = 'CareLinkMobileLoginError'
    this.code = code
    this.status = status
  }
}

function clean(value: unknown) {
  return String(value || '').trim()
}

function lower(value: unknown) {
  return clean(value).toLowerCase()
}

function activeStatus(value: unknown) {
  return ACTIVE_ACCESS_STATUSES.has(lower(value))
}

function bool(value: unknown) {
  return value === true || value === 'true' || value === 1 || value === '1' || lower(value) === 'yes'
}

function compact(row: AnyRecord) {
  const out: AnyRecord = {}
  Object.entries(row).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') out[key] = value
  })
  return out
}

async function strictRows(query: any): Promise<AnyRecord[]> {
  const { data, error } = await query
  if (error || !Array.isArray(data)) {
    console.error('[CareLink auth] lookup failed', error?.code || 'unknown')
    throw new CareLinkMobileLoginError('CareLink identity service unavailable.', 'carelink_identity_lookup_failed', 503)
  }
  return data
}
async function uniqueRow(query: any): Promise<AnyRecord | null> {
  const rows = await strictRows(query.limit(2))
  if (rows.length > 1) throw new CareLinkMobileLoginError('CareLink identity requires OPS review.', 'carelink_identity_ambiguous', 409)
  return rows[0] || null
}
async function getCaregiver(supabase: SupabaseClient, caregiverId: unknown) {
  const id = Number(caregiverId)
  if (!Number.isSafeInteger(id) || id <= 0) return null
  return uniqueRow(supabase.from('caregivers').select('*').eq('id', id))
}
export async function findCareLinkAccessForLoginIdentifier(supabase: SupabaseClient, identifier: string) {
  const value = lower(identifier)
  if (!value) return null
  const matches = new Map<string, AnyRecord>()
  // Exact normalized comparison: never interpret user input as SQL LIKE patterns.
  for (const column of ['email', 'login_identifier', 'username']) {
    const rows = await strictRows(supabase.from('carelink_agent_app_access').select('*').eq(column, value).limit(2))
    for (const row of rows) matches.set(String(row.id), row)
  }
  if (matches.size > 1) throw new CareLinkMobileLoginError('CareLink identity requires OPS review.', 'carelink_identity_ambiguous', 409)
  return [...matches.values()][0] || null
}
export async function findCareLinkAccessForAuthUser(supabase: SupabaseClient, authUserId: string, email: string) {
  const access = await uniqueRow(supabase.from('carelink_agent_app_access').select('*').eq('auth_user_id', authUserId))
  if (!access || lower(access.email) !== lower(email)) return null
  const byEmail = await findCareLinkAccessForLoginIdentifier(supabase, email)
  if (!byEmail || String(byEmail.id) !== String(access.id)) return null
  return access
}

function assertCareLinkMobileLoginAccess(access: AnyRecord | null) {
  if (!access) {
    throw new CareLinkMobileLoginError('This user is not provisioned from CareLink OPS Agents.', 'carelink_mobile_not_provisioned', 403)
  }

  if (!bool(access.mobile_enabled)) {
    throw new CareLinkMobileLoginError('CareLink Mobile access is disabled by OPS.', 'carelink_mobile_disabled', 403)
  }

  if (!activeStatus(access.access_status || access.status)) {
    throw new CareLinkMobileLoginError('CareLink Mobile access is not active.', 'carelink_mobile_inactive', 403)
  }

  if (access.revoked_at) {
    throw new CareLinkMobileLoginError('CareLink Mobile access has been revoked.', 'carelink_mobile_revoked', 403)
  }

  if (access.suspended_at) {
    throw new CareLinkMobileLoginError('CareLink Mobile access is suspended.', 'carelink_mobile_suspended', 403)
  }

  if (access.shutdown_until && new Date(access.shutdown_until).getTime() > Date.now()) {
    throw new CareLinkMobileLoginError('CareLink Mobile access is temporarily shut down.', 'carelink_mobile_shutdown', 423)
  }
}

function buildMobileAppUserRow(args: {
  authUserId: string
  access: AnyRecord
  caregiver: AnyRecord | null
  email: string
}) {
  const fullName = clean(args.caregiver?.full_name || args.caregiver?.name || args.caregiver?.display_name || args.email || 'CareLink Agent')
  const phone = clean(args.caregiver?.phone || args.caregiver?.mobile_phone || '')
  const isActive = bool(args.access.mobile_enabled) && activeStatus(args.access.access_status || args.access.status)

  return compact({
    id: args.authUserId,
    full_name: fullName,
    username: args.email,
    password_hash: MOBILE_APP_USER_PASSWORD_HASH,
    role: 'caregiver',
    role_key: 'caregiver',
    status: isActive ? 'active' : 'inactive',
    language: 'fr',
    phone,
    email: args.email,
    department: 'CareLink Mobile',
    job_title: 'CareLink Field Agent',
    permissions: MOBILE_APP_USER_PERMISSIONS,
    must_change_password: false,
    updated_at: new Date().toISOString(),
  })
}

export async function findExistingMobileAppUser(supabase: SupabaseClient, authUserId: string, email: string) {
  const matches = new Map<string, AnyRecord>()
  for (const [column, value] of [['id', authUserId], ['email', lower(email)], ['username', lower(email)]]) {
    if (!value) continue
    const rows = await strictRows(supabase.from('app_users').select('*').eq(column, value).limit(2))
    for (const row of rows) matches.set(String(row.id), row)
  }
  if (matches.size > 1) throw new CareLinkMobileLoginError('CareLink application identity requires OPS review.', 'carelink_app_user_ambiguous', 409)
  const user = [...matches.values()][0] || null
  if (user && (lower(user.role) !== 'caregiver' || lower(user.email || user.username) !== lower(email))) {
    throw new CareLinkMobileLoginError('CareLink application identity requires OPS review.', 'carelink_app_user_conflict', 409)
  }
  return user
}

export async function upsertCareLinkMobileAppUserFromAccess(args: {
  supabase: SupabaseClient
  authUserId: string
  email: string
  caregiverId: number
  access?: AnyRecord | null
  allowRestore?: boolean
}) {
  const email = lower(args.email)
  const access = await findCareLinkAccessForAuthUser(args.supabase, args.authUserId, email)
  if (!access || Number(access.caregiver_id) !== args.caregiverId || (args.access && String(args.access.id) !== String(access.id))) {
    throw new CareLinkMobileLoginError('CareLink identity linkage requires OPS review.', 'carelink_identity_mismatch', 409)
  }
  const caregiver = await getCaregiver(args.supabase, args.caregiverId)
  if (!caregiver) throw new CareLinkMobileLoginError('Caregiver profile not found.', 'carelink_caregiver_missing', 403)
  const existing = await findExistingMobileAppUser(args.supabase, args.authUserId, email)
  const isActive = bool(access.mobile_enabled) && activeStatus(access.access_status) && !access.revoked_at && !access.suspended_at && !(access.shutdown_until && Date.parse(access.shutdown_until) > Date.now())
  if (existing) {
    // Preserve primary key, password hash, role, permissions, tenant and historical references.
    if (existing.status !== 'active' && isActive && !args.allowRestore) {
      throw new CareLinkMobileLoginError('Application identity inactive. Contact OPS to restore access.', 'carelink_app_user_inactive', 403)
    }
    if (args.allowRestore && isActive && existing.status !== 'active') {
      // Only the explicitly authorized restoration handler may request this.
      const { data, error } = await args.supabase.from('app_users').update({status: 'active', updated_at: new Date().toISOString()}).eq('id', existing.id).eq('status', existing.status).select('*').single()
      if (error || !data || data.status !== 'active') throw new CareLinkMobileLoginError('Application identity restoration failed.', 'carelink_app_user_restore_failed', 500)
      return data
    }
    return existing
  }
  const row = buildMobileAppUserRow({ authUserId: args.authUserId, access, caregiver, email })
  row.status = isActive ? 'active' : 'inactive'
  const { data, error } = await args.supabase.from('app_users').insert(row).select('*').single()
  if (error || !data?.id) {
    console.error('[CareLink auth] app identity insert failed', error?.code || 'unknown')
    throw new CareLinkMobileLoginError('Unable to sync CareLink Mobile app user. Contact OPS.', 'carelink_mobile_app_user_sync_failed', 500)
  }
  return data
}

// Read-only verified linkage, not a password test or a presence indicator.
export async function inspectCareLinkIdentity(supabase: SupabaseClient, access: AnyRecord | null) {
  try {
    assertCareLinkMobileLoginAccess(access)
    if (!access?.auth_user_id || !access.email || access.can_view_missions === false) return { ready: false, code: 'ACCESS_INCOMPLETE' }
    const { data, error } = await supabase.auth.admin.getUserById(String(access.auth_user_id))
    const auth = data?.user
    if (error || !auth || lower(auth.email) !== lower(access.email) || !auth.email_confirmed_at || ((auth as AnyRecord).banned_until && Date.parse((auth as AnyRecord).banned_until) > Date.now())) return {ready: false, code: 'AUTH_IDENTITY_UNVERIFIED'}
    const linked = await findCareLinkAccessForAuthUser(supabase, auth.id, lower(auth.email))
    if (!linked || String(linked.id) !== String(access.id) || !await getCaregiver(supabase, access.caregiver_id)) return {ready: false, code: 'LINKAGE_UNVERIFIED'}
    const user = await findExistingMobileAppUser(supabase, auth.id, lower(auth.email))
    if (!user || user.status !== 'active') return { ready: false, code: 'APP_IDENTITY_INACTIVE_OR_MISSING' }
    return {ready: true, code: 'IDENTITY_VERIFIED', lastLoginAt: user.last_login_at || null}
  } catch (error) {
    return {ready: false, code: error instanceof CareLinkMobileLoginError ? error.code : 'IDENTITY_CHECK_UNAVAILABLE'}
  }
}

export async function createCareLinkMobileAppSession(args: { supabase: SupabaseClient; appUserId: string }) {
  const token = generateSessionToken()
  const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000)

  const { error } = await args.supabase.from('app_sessions').insert({
    user_id: args.appUserId,
    session_token: token,
    expires_at: expiresAt.toISOString(),
  })

  if (error) {
    console.error('[CareLink auth] session insert failed', error.code || 'unknown')
    throw new CareLinkMobileLoginError('CareLink session creation failed. Contact OPS.', 'carelink_mobile_session_create_failed', 500)
  }

  await args.supabase
    .from('app_users')
    .update({ last_login_at: new Date().toISOString() })
    .eq('id', args.appUserId)

  const cookieStore = await cookies()
  cookieStore.set(APP_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  })

  return { token, expiresAt }
}

export async function loginCareLinkMobileAgent(args: { identifier: string; password: string }) {
  const identifier = lower(args.identifier)
  const password = String(args.password || '')

  if (!identifier || !password) {
    throw new CareLinkMobileLoginError('Login and password are required.', 'carelink_mobile_credentials_required', 400)
  }

  const supabase = await createServiceClient()
  const preResolvedAccess = await findCareLinkAccessForLoginIdentifier(supabase, identifier)
  const authEmail = lower(preResolvedAccess?.email || (identifier.includes('@') ? identifier : ''))

  if (!authEmail || !authEmail.includes('@')) {
    throw new CareLinkMobileLoginError(
      'This CareLink login identifier is not linked to a valid authentication email in OPS Agents.',
      'carelink_mobile_login_identifier_not_linked',
      403,
    )
  }

  const env = getSupabaseEnv()
  if (!env.anonKey) throw new CareLinkMobileLoginError('CareLink authentication service unavailable.', 'carelink_auth_config_missing', 503)
  const credentialClient = createSupabaseClient(env.url, env.anonKey, { auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false} })
  const { data, error } = await credentialClient.auth.signInWithPassword({ email: authEmail, password })

  if (error || !data?.user?.id) {
    const code = error?.code || 'unknown'
    console.warn('[CareLink auth] password exchange rejected', code, error?.status || 0)
    if (!error || !error.status || error.status >= 500 || error.status === 429) {
      throw new CareLinkMobileLoginError('CareLink authentication service temporarily unavailable.', 'carelink_auth_provider_unavailable', 503)
    }
    throw new CareLinkMobileLoginError('Invalid CareLink Mobile login credentials.', 'carelink_mobile_invalid_credentials', 401)
  }

  const authUserId = data.user.id
  const email = lower(data.user.email || authEmail)
  const access = await findCareLinkAccessForAuthUser(supabase, authUserId, email)
  if (!access || (preResolvedAccess && String(access.id) !== String(preResolvedAccess.id))) throw new CareLinkMobileLoginError('CareLink identity linkage requires OPS review.', 'carelink_identity_mismatch', 403)

  assertCareLinkMobileLoginAccess(access)

  const caregiverId = Number(access?.caregiver_id)
  if (!Number.isSafeInteger(caregiverId) || caregiverId <= 0) {
    throw new CareLinkMobileLoginError('CareLink Mobile user is not linked to a caregiver profile.', 'carelink_mobile_caregiver_missing', 403)
  }

  const appUser = await upsertCareLinkMobileAppUserFromAccess({
    supabase,
    authUserId,
    email,
    caregiverId,
    access,
  })

  if (!appUser?.id) {
    throw new CareLinkMobileLoginError('CareLink Mobile app user sync failed.', 'carelink_mobile_app_user_missing', 500)
  }

  const session = await createCareLinkMobileAppSession({ supabase, appUserId: String(appUser.id) })

  return {
    ok: true,
    redirectTo: '/carelink',
    caregiverId,
    appUserId: String(appUser.id),
    sessionToken: session.token,
    sessionExpiresAt: session.expiresAt.toISOString(),
  }
}

export function careLinkMobileLoginErrorMessage(value: unknown) {
  if (value instanceof CareLinkMobileLoginError) return value.message
  if (value instanceof Error) { console.error('[CareLink auth] unexpected error', value.name); return 'CareLink authentication service unavailable.' }
  return 'CareLink Mobile login failed.'
}
