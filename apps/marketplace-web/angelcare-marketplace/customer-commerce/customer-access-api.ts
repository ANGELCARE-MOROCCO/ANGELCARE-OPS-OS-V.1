import { emailChallengeTiming } from './email-challenge-timing'
import { createUserClient } from '@/lib/supabase/server'
import { cookies } from 'next/headers'
import { apiFailure, apiSuccess, parseJsonObject, requestId } from '../server/request'
import { MarketplaceError } from '../server/errors'
import { customerCallbackUrl, customerPublicOrigin, syncCustomerConfirmation } from './customer-auth-links'
import { claimGuestCommerce, getCustomerContext } from './customer-auth'
import { emailValue, localeValue } from './validation'

export function requireCustomerSameOrigin(request: Request): void {
  const origin = request.headers.get('origin')
  if (request.headers.get('sec-fetch-site') === 'cross-site' || (origin && origin !== new URL(request.url).origin && origin !== customerPublicOrigin(request))) throw new MarketplaceError('FORBIDDEN', 'Origine de la requête non autorisée.')
}
export async function handleCustomerResend(request: Request): Promise<Response> {
  const started = Date.now(), id = requestId(request)
  try {
    requireCustomerSameOrigin(request)
    const body = await parseJsonObject(request), locale = localeValue(body.locale)
    const client = await createUserClient()
    const { error } = await client.auth.resend({ type: 'signup', email: emailValue(body.email), options: { emailRedirectTo: customerCallbackUrl(request, locale, 'signup', body.returnTo) } })
    if (error) throw new MarketplaceError(error.status === 429 ? 'RATE_LIMITED' : 'INTERNAL_ERROR', 'Impossible de renvoyer le lien.', { cause: error })
    return apiSuccess({ sent: true, ...emailChallengeTiming(started) }, { requestId: id })
  } catch (error) { return apiFailure(error, id) }
}
export async function handleCustomerSessionBridge(request: Request): Promise<Response> {
  const id = requestId(request)
  try {
    requireCustomerSameOrigin(request)
    const body = await parseJsonObject(request)
    const client = await createUserClient()
    if (typeof body.tokenHash === 'string') {
      const type = body.type
      if (!/^[a-zA-Z0-9_-]{16,256}$/.test(body.tokenHash) || (type !== 'signup' && type !== 'magiclink' && type !== 'recovery' && type !== 'email')) throw new MarketplaceError('VALIDATION_ERROR', 'Lien incomplet.')
      const result = await client.auth.verifyOtp({ token_hash: body.tokenHash, type })
      if (result.error || !result.data.session) throw new MarketplaceError(result.error?.status === 429 ? 'RATE_LIMITED' : 'AUTHENTICATION_REQUIRED', 'Lien invalide ou expiré.', { cause: result.error })
    } else {
      if (typeof body.accessToken !== 'string' || typeof body.refreshToken !== 'string' || body.accessToken.length > 16000 || body.refreshToken.length > 4000) throw new MarketplaceError('VALIDATION_ERROR', 'Lien incomplet.')
      const { error } = await client.auth.setSession({ access_token: body.accessToken, refresh_token: body.refreshToken })
      if (error) throw new MarketplaceError('AUTHENTICATION_REQUIRED', 'Lien invalide ou expiré.', { cause: error })
    }
    const { data: { user }, error: userError } = await client.auth.getUser()
    if (userError || !user || !await syncCustomerConfirmation(user) || !await getCustomerContext()) {
      await client.auth.signOut({ scope: 'local' })
      throw new MarketplaceError('AUTHENTICATION_REQUIRED', 'Accès client indisponible.')
    }
    const context = await getCustomerContext()
    const visitor = (await cookies()).get('ac_marketplace_visitor')?.value
    if (context && visitor && /^[a-f\d-]{36}$/i.test(visitor)) await claimGuestCommerce({ visitorReference: visitor, account: context.account }).catch(()=>{console.warn('[customer-auth] Guest journey attachment deferred')})
    return apiSuccess({ authenticated: true }, { requestId: id })
  } catch (error) { return apiFailure(error, id) }
}

/** Email OTP and the signed link are alternatives to the same GoTrue challenge. */
export async function handleCustomerEmailOtp(request: Request): Promise<Response> {
  const id = requestId(request)
  try {
    requireCustomerSameOrigin(request)
    const body = await parseJsonObject(request)
    const email = emailValue(body.email)
    if (typeof body.token !== 'string' || !/^\d{6}$/.test(body.token)) throw new MarketplaceError('VALIDATION_ERROR', 'Code à six chiffres requis.')
    if (body.flow !== 'signup' && body.flow !== 'magic' && body.flow !== 'recovery') throw new MarketplaceError('VALIDATION_ERROR', 'Parcours de vérification invalide.')
    const client = await createUserClient()
    const type = body.flow === 'recovery' ? 'recovery' : 'email'
    const { data, error } = await client.auth.verifyOtp({ email, token: body.token, type })
    if (error || !data.user || !data.session) throw new MarketplaceError(error?.status === 429 ? 'RATE_LIMITED' : 'AUTHENTICATION_REQUIRED', 'Code invalide ou expiré.', { cause: error })
    if (!await syncCustomerConfirmation(data.user) || !await getCustomerContext()) {
      await client.auth.signOut({ scope: 'local' })
      throw new MarketplaceError('AUTHENTICATION_REQUIRED', 'Accès client indisponible.')
    }
    const context = await getCustomerContext()
    const visitor = (await cookies()).get('ac_marketplace_visitor')?.value
    if (context && visitor && /^[a-f\d-]{36}$/i.test(visitor)) await claimGuestCommerce({ visitorReference: visitor, account: context.account }).catch(() => { console.warn('[customer-auth] Guest journey attachment deferred') })
    return apiSuccess({ authenticated: true }, { requestId: id })
  } catch (error) { return apiFailure(error, id) }
}
