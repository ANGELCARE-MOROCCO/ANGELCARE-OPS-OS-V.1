import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { createServiceClient, createUserClient } from '@/lib/supabase/server'
import type { CatalogLocale } from '../catalog-discovery/types'
import type { MarketplacePermission, MarketplaceRequestContext } from '../domain/types'
import { MarketplaceError } from '../server/errors'
import { emailValue, localeValue, passwordValue, phoneValue, requiredText } from './validation'
import type { CustomerAccount, CustomerContext } from './types'
import { CUSTOMER_ACCESS_REVISION, customerReturnTo } from './auth-navigation'
import { completionHref, supportedSocialIdentity } from './customer-social/contracts'

const CUSTOMER_PERMISSIONS: MarketplacePermission[] = [
  'marketplace.workspace.access',
  'marketplace.journeys.view',
  'marketplace.journeys.actions.manage',
  'marketplace.journeys.documents.manage',
  'marketplace.journeys.notifications.manage',
  'marketplace.journeys.recovery.manage',
  'marketplace.family.access',
  'marketplace.family.dashboard',
  'marketplace.family.profile.view',
  'marketplace.family.profile.manage',
  'marketplace.family.children.view',
  'marketplace.family.children.manage',
  'marketplace.family.diagnostics.create',
  'marketplace.family.diagnostics.view',
  'marketplace.family.requests.create',
  'marketplace.family.requests.view',
  'marketplace.family.missions.view',
  'marketplace.family.support.create',
  'marketplace.family.support.view',
]

type Row = Record<string, unknown>
const text = (value: unknown) => typeof value === 'string' ? value : ''
const nullable = (value: unknown) => text(value) || null

function mapAccount(row: Row): CustomerAccount {
  return {
    id: text(row.id), public_reference: text(row.public_reference), auth_user_id: text(row.auth_user_id),
    account_kind: text(row.account_kind) as CustomerAccount['account_kind'], status: text(row.status) as CustomerAccount['status'],
    display_name: text(row.display_name), email: nullable(row.email), phone: nullable(row.phone),
    preferred_locale: localeValue(row.preferred_locale), family_account_id: nullable(row.family_account_id),
    crm_account_id: nullable(row.crm_account_id), tenant_id: nullable(row.tenant_id), territory_id: nullable(row.territory_id),
    email_verified_at: nullable(row.email_verified_at), phone_verified_at: nullable(row.phone_verified_at),
    premium_status: Boolean(row.premium_status), created_at: text(row.created_at), updated_at: text(row.updated_at),
  }
}

export function customerSignupDiagnostic(stage:string, requestId:string|undefined, error:unknown) {
  const safe=(v:unknown)=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(v)?v:undefined
  const e=error&&typeof error==='object'?error as Record<string,unknown>:{}
  const cause=e.cause&&typeof e.cause==='object'?e.cause as Record<string,unknown>:{}
  console.warn('[customer-signup]',JSON.stringify({stage,requestId:safe(requestId),code:safe(e.code),status:typeof e.status==='number'?e.status:undefined,causeCode:safe(cause.code),causeStatus:typeof cause.status==='number'?cause.status:undefined}))
}

async function customerAccountByAuthId(authUserId: string): Promise<CustomerAccount | null> {
  const db = await createServiceClient()
  const { data, error } = await db.from('angelcare_marketplace_customer_accounts').select('*').eq('auth_user_id', authUserId).maybeSingle()
  if (error) throw new MarketplaceError('INTERNAL_ERROR', 'Impossible de charger le compte client.', { cause: error })
  return data ? mapAccount(data as Row) : null
}


/** Recover a partially provisioned email signup only after Auth proves the identity.
 * Never create a dossier for an unverified identity or overwrite an existing account. */
export async function recoverVerifiedEmailCustomer(user:{id:string;email?:string;email_confirmed_at?:string;user_metadata?:Record<string,unknown>;app_metadata?:Record<string,unknown>}):Promise<CustomerAccount|null>{
 const existing=await customerAccountByAuthId(user.id)
 if(existing)return existing
 const metadata=user.user_metadata||{},consent=metadata.marketplace_customer_consent as Record<string,unknown>|undefined
 if(!user.email_confirmed_at||!user.email||user.app_metadata?.provider!=='email'||!['family','organization'].includes(String(metadata.marketplace_account_kind))||consent?.version!==CUSTOMER_ACCESS_REVISION||consent?.purpose!=='customer_account'||typeof consent?.accepted_at!=='string'||!Number.isFinite(Date.parse(consent.accepted_at)))return null
 const fullName=requiredText(metadata.full_name,'fullName',180),email=emailValue(user.email),phone=phoneValue(metadata.phone)
 const db=await createServiceClient()
 const result=await db.from('angelcare_marketplace_customer_accounts').upsert({auth_user_id:user.id,account_kind:metadata.marketplace_account_kind,status:'active',display_name:fullName,email,phone,preferred_locale:localeValue(metadata.locale),email_verified_at:user.email_confirmed_at,premium_status:false,updated_at:new Date().toISOString()},{onConflict:'auth_user_id',ignoreDuplicates:true})
 if(result.error)throw new MarketplaceError('INTERNAL_ERROR','Impossible de finaliser le dossier client.',{cause:result.error})
 return customerAccountByAuthId(user.id)
}

async function ensureFamilyLink(account: CustomerAccount): Promise<CustomerAccount> {
  if (account.account_kind !== 'family' || account.family_account_id) return account
  const db = await createServiceClient()
  const { data: existing, error: lookupError } = await db.from('angelcare_marketplace_family_accounts').select('id').eq('app_user_id', account.auth_user_id).maybeSingle()
  if(lookupError) throw new MarketplaceError('INTERNAL_ERROR','Impossible de charger le dossier famille.',{cause:lookupError})
  let familyId = existing?.id ? String(existing.id) : null
  if (!familyId) {
    const { data, error } = await db.from('angelcare_marketplace_family_accounts').insert({
      app_user_id: account.auth_user_id, display_name: account.display_name, email: account.email,
      phone: account.phone, preferred_locale: account.preferred_locale, status: 'active', onboarding_status: 'in_progress', consent_status: 'pending',
    }).select('id').single()
    if(error?.code==='23505') {
      const retry=await db.from('angelcare_marketplace_family_accounts').select('id').eq('app_user_id',account.auth_user_id).maybeSingle()
      if(retry.error||!retry.data)throw new MarketplaceError('INTERNAL_ERROR','Impossible de récupérer le dossier famille.',{cause:retry.error||error})
      familyId=String(retry.data.id)
    } else {
      if (error || !data) throw new MarketplaceError('INTERNAL_ERROR', 'Impossible de créer le dossier famille canonique.', { cause: error })
      familyId = String(data.id)
    }
  }
  const { data: updated, error: updateError } = await db.from('angelcare_marketplace_customer_accounts').update({ family_account_id: familyId, updated_at: new Date().toISOString() }).eq('id', account.id).select('*').single()
  if (updateError || !updated) throw new MarketplaceError('INTERNAL_ERROR', 'Impossible de lier le dossier famille.', { cause: updateError })
  return mapAccount(updated as Row)
}

export async function getCustomerContext(): Promise<CustomerContext | null> {
  const userClient = await createUserClient()
  const { data: { user }, error } = await userClient.auth.getUser()
  if (error || !user) return null
  let account = await customerAccountByAuthId(user.id) || await recoverVerifiedEmailCustomer(user)
  if (!account) return null
  if (!['active','pending_verification'].includes(account.status) || !user.email_confirmed_at) return null
  if (account.status === 'pending_verification' || !account.email_verified_at) {
    const db = await createServiceClient()
    const { data: updated, error: syncError } = await db.from('angelcare_marketplace_customer_accounts').update({ status: 'active', email_verified_at: user.email_confirmed_at, updated_at: new Date().toISOString() }).eq('id', account.id).in('status', ['active', 'pending_verification']).select('*').maybeSingle()
    if (syncError || !updated) throw new MarketplaceError('INTERNAL_ERROR', 'Impossible de confirmer le dossier client.', { cause: syncError })
    account = mapAccount(updated as Row)
  }
  account = await ensureFamilyLink(account)
  const marketplace: MarketplaceRequestContext = {
    actor: { id: user.id, email: account.email, displayName: account.display_name, sourceRole: 'marketplace_customer' },
    roleKeys: ['marketplace_customer'], permissions: CUSTOMER_PERMISSIONS,
    assignments: [{ roleKey: 'marketplace_customer', scopeType: 'self', territoryId: account.territory_id, tenantId: account.tenant_id }],
    territoryId: account.territory_id, tenantId: account.tenant_id, locale: account.preferred_locale, sessionReference: user.id,
  }
  return { account, authUserId: user.id, locale: account.preferred_locale, marketplace }
}

export async function requireCustomerContext(): Promise<CustomerContext> {
  const context = await getCustomerContext()
  if (!context) throw new MarketplaceError('AUTHENTICATION_REQUIRED', 'Connectez-vous à Mon ANGELCARE pour continuer.')
  return context
}

export async function requireCustomerPageContext(locale: CatalogLocale, returnTo?: string): Promise<CustomerContext> {
  const context = await getCustomerContext()
  if (!context) {
    const target = customerReturnTo(returnTo || (await headers()).get('x-angelcare-customer-path'), locale)
    const client = await createUserClient(), auth = await client.auth.getUser(), user = auth.data.user
    if (!auth.error && user?.email_confirmed_at && supportedSocialIdentity(user) && !await customerAccountByAuthId(user.id)) redirect(completionHref(locale, target))
    redirect(`/angelcare-marketplace/${locale}/auth/login?returnTo=${encodeURIComponent(target)}`)
  }
  return context
}

export async function registerCustomer(input: { fullName: unknown; email: unknown; phone?: unknown; password: unknown; locale?: unknown; accountKind?: unknown; returnTo?: string; destination?: unknown; accepted?: unknown; requestId?: string }): Promise<{ account: CustomerAccount | null; verificationRequired: boolean }> {
  if (input.accepted !== true) throw new MarketplaceError('VALIDATION_ERROR', 'Votre accord est requis pour créer le compte.', { fieldErrors: { accepted: ['Consentement requis.'] } })
  const fullName = requiredText(input.fullName, 'fullName', 180)
  const email = emailValue(input.email)
  const phone = phoneValue(input.phone)
  const password = passwordValue(input.password)
  const locale = localeValue(input.locale)
  const accountKind = input.accountKind === 'organization' ? 'organization' : 'family'
  const userClient = await createUserClient()
  const { data, error } = await userClient.auth.signUp({
    email, password,
    options: { data: { full_name: fullName, phone, marketplace_account_kind: accountKind, locale, marketplace_return_to: customerReturnTo(input.destination, locale), marketplace_customer_consent: { version: CUSTOMER_ACCESS_REVISION, accepted_at: new Date().toISOString(), purpose: 'customer_account', marketing: false } }, emailRedirectTo: input.returnTo },
  })
  if (error) {
    customerSignupDiagnostic('auth.signup',input.requestId,error)
    // A duplicate identity must not disclose account existence or replace its dossier.
    if (error.code==='user_already_exists'||error.code==='email_exists') return {account:null,verificationRequired:true}
    if(error.status===429||error.code==='over_email_send_rate_limit'||error.code==='over_request_rate_limit') throw new MarketplaceError('RATE_LIMITED','Veuillez patienter avant de réessayer.',{cause:error})
    if(error.code==='weak_password'||error.code==='email_address_invalid'||error.code==='validation_failed') throw new MarketplaceError('VALIDATION_ERROR','Vérifiez les informations saisies.',{cause:error})
    if(error.code==='signup_disabled'||error.code==='email_provider_disabled') throw new MarketplaceError('CONFIGURATION_ERROR','Inscription temporairement indisponible.',{cause:error})
    throw new MarketplaceError('INTERNAL_ERROR','Inscription temporairement indisponible.',{cause:error})
  }
  // Supabase can return an obfuscated user for an existing email. Do not reset an existing profile.
  if (!data.user?.id || data.user.identities?.length === 0) return { account: null, verificationRequired: true }
  // After successful Auth acceptance, a transient dossier lookup must not
  // force the unverified customer to create the same Auth identity again.
  let existing:CustomerAccount|null
  try { existing=await customerAccountByAuthId(data.user.id) }
  catch(cause) {
    customerSignupDiagnostic('dossier.lookup',input.requestId,cause)
    if(!data.session)return {account:null,verificationRequired:true}
    throw cause
  }
  if (existing) return { account: null, verificationRequired: true }
  const db = await createServiceClient()
  const { data: row, error: accountError } = await db.from('angelcare_marketplace_customer_accounts').insert({
    auth_user_id: data.user.id, account_kind: accountKind, status: data.user.email_confirmed_at ? 'active' : 'pending_verification',
    display_name: fullName, email, phone, preferred_locale: locale,
    email_verified_at: data.user.email_confirmed_at || null, premium_status: false, updated_at: new Date().toISOString(),
  }).select('*').single()
  if (accountError || !row) {
    customerSignupDiagnostic('dossier.insert',input.requestId,accountError)
    if (!data.session) return { account: null, verificationRequired: true }
    const recovered=await recoverVerifiedEmailCustomer(data.user)
    if(recovered)return {account:recovered,verificationRequired:false}
    throw new MarketplaceError('INTERNAL_ERROR','Impossible de finaliser le dossier client.',{cause:accountError})
  }
  return { account: mapAccount(row as Row), verificationRequired: !data.session }
}

export async function loginCustomer(input: { email: unknown; password: unknown }): Promise<CustomerAccount> {
  const userClient = await createUserClient()
  const { data, error } = await userClient.auth.signInWithPassword({ email: emailValue(input.email), password: String(input.password || '') })
  if (error || !data.user) throw new MarketplaceError('AUTHENTICATION_REQUIRED', 'Email ou mot de passe incorrect.', { cause: error })
  const account = await customerAccountByAuthId(data.user.id) || await recoverVerifiedEmailCustomer(data.user)
  if (!account) throw new MarketplaceError('CONFIGURATION_ERROR', 'Le compte existe mais son dossier Marketplace est introuvable.')
  if (account.status === 'suspended' || account.status === 'closed' || !data.user.email_confirmed_at) {
    await userClient.auth.signOut({ scope: 'local' })
    throw new MarketplaceError('PERMISSION_DENIED', 'Ce compte ne peut pas se connecter actuellement.')
  }
  const db = await createServiceClient()
  const { error: syncError } = await db.from('angelcare_marketplace_customer_accounts').update({
    status: 'active', email_verified_at: data.user.email_confirmed_at || account.email_verified_at,
    last_login_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  }).eq('id', account.id)
  if (syncError) throw new MarketplaceError('INTERNAL_ERROR', 'Impossible de confirmer le dossier client.', { cause: syncError })
  return { ...account, status: 'active', email_verified_at: data.user.email_confirmed_at || account.email_verified_at }
}

export async function logoutCustomer(): Promise<void> {
  const userClient = await createUserClient()
  const { error } = await userClient.auth.signOut()
  if (error) throw new MarketplaceError('INTERNAL_ERROR', 'Déconnexion impossible.', { cause: error })
}

export async function requestCustomerRecovery(email: unknown, redirectTo: string): Promise<void> {
  const userClient = await createUserClient()
  const { error } = await userClient.auth.resetPasswordForEmail(emailValue(email), { redirectTo })
  if (error) throw new MarketplaceError('INTERNAL_ERROR', 'Impossible d’envoyer le lien de récupération.', { cause: error })
}

export async function updateCustomerPassword(password: unknown): Promise<void> {
  await requireCustomerContext()
  const userClient = await createUserClient()
  const { error } = await userClient.auth.updateUser({ password: passwordValue(password) })
  if (error) throw new MarketplaceError('INTERNAL_ERROR', 'Impossible de mettre à jour le mot de passe.', { cause: error })
}

export async function claimGuestCommerce(input: { visitorReference: string; account: CustomerAccount }): Promise<{ conversions: number; journeys: number }> {
  const db = await createServiceClient()
  const { data, error } = await db.rpc('angelcare_marketplace_claim_guest_commerce', {
    p_customer_account_id: input.account.id, p_auth_user_id: input.account.auth_user_id,
    p_visitor_reference: input.visitorReference, p_email: input.account.email,
  })
  if (error && error.code !== '42883') throw new MarketplaceError('INTERNAL_ERROR', 'Impossible de rattacher le parcours invité.', { cause: error })
  const result = data && typeof data === 'object' ? data as Record<string, unknown> : {}
  return { conversions: Number(result.conversions || 0), journeys: Number(result.journeys || 0) }
}

export async function sendCustomerMagicLink(input:{email:unknown;locale:unknown;redirectTo:string}):Promise<void>{
 const userClient=await createUserClient();const email=emailValue(input.email)
 const{error}=await userClient.auth.signInWithOtp({email,options:{emailRedirectTo:input.redirectTo,shouldCreateUser:false}})
 if(error)throw new MarketplaceError('INTERNAL_ERROR','Impossible d’envoyer le lien sécurisé.',{cause:error})
}
export async function sendCustomerPhoneOtp(phone:unknown):Promise<void>{
 const userClient=await createUserClient();const value=phoneValue(phone)
 if(!value)throw new MarketplaceError('VALIDATION_ERROR','Un numéro de téléphone valide est requis.')
 const{error}=await userClient.auth.signInWithOtp({phone:value,options:{shouldCreateUser:false}})
 if(error)throw new MarketplaceError('CONFIGURATION_ERROR','L’OTP téléphone nécessite un fournisseur SMS Supabase activé.',{cause:error})
}
export async function verifyCustomerPhoneOtp(input:{phone:unknown;token:unknown}):Promise<CustomerAccount>{
 const userClient=await createUserClient();const phone=phoneValue(input.phone);const token=requiredText(input.token,'token',12)
 if(!phone)throw new MarketplaceError('VALIDATION_ERROR','Le téléphone est requis.')
 const{data,error}=await userClient.auth.verifyOtp({phone,token,type:'sms'})
 if(error||!data.user)throw new MarketplaceError('AUTHENTICATION_REQUIRED','Code OTP invalide ou expiré.',{cause:error})
 const account=await customerAccountByAuthId(data.user.id);if(!account)throw new MarketplaceError('CONFIGURATION_ERROR','Dossier client introuvable.')
 const db=await createServiceClient();await db.from('angelcare_marketplace_customer_accounts').update({phone_verified_at:new Date().toISOString(),status:'active',updated_at:new Date().toISOString()}).eq('id',account.id)
 return{...account,phone_verified_at:new Date().toISOString(),status:'active'}
}
export async function logoutCustomerEverywhere():Promise<void>{
 const userClient=await createUserClient();const{error}=await userClient.auth.signOut({scope:'global'})
 if(error)throw new MarketplaceError('INTERNAL_ERROR','Impossible de fermer toutes les sessions.',{cause:error})
}
export async function customerSessionSummary():Promise<{currentUserId:string;lastSignInAt:string|null;email:string|null;phone:string|null}>{
 const userClient=await createUserClient();const{data:{user},error}=await userClient.auth.getUser();if(error||!user)throw new MarketplaceError('AUTHENTICATION_REQUIRED','Connexion requise.')
 return{currentUserId:user.id,lastSignInAt:user.last_sign_in_at||null,email:user.email||null,phone:user.phone||null}
}
