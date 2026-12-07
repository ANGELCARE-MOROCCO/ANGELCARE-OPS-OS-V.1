'use client'
import {careOrbitLocation} from '@/angelcare-marketplace/navigation-care-orbit/client-controller'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import Link from '@/angelcare-marketplace/navigation-care-orbit/CareOrbitLink'
import { ArrowRight, Check, Eye, EyeOff, KeyRound, LockKeyhole, Mail, Route, ShieldCheck } from 'lucide-react'
import type { CatalogLocale } from '../../catalog-discovery/types'
import { customerAuthHref, customerReturnTo, passwordChecks, type CustomerAuthMode } from '../auth-navigation'
import { customerAccessCopy } from '../customer-access-copy'
import { CustomerAccessShell } from './CustomerAccessShell'
import { CustomerSocialAccess } from './CustomerSocialAccess'
import { establishCustomerFragmentSession } from '../customer-session-bridge'
import styles from '../customer-access.module.css'

type AuthResult = { verificationRequired?: boolean; authenticated?: boolean; updated?: boolean; challengeExpiresAt?: number; resendAvailableAt?: number; account?: { email?: string } }
class AccessRequestError extends Error {
  constructor(readonly code: string, readonly reference: string, readonly fields?: Record<string, string[]>) { super(code) }
}
function visitorReference(): string {
  const key = 'ac_marketplace_visitor'
  const current = document.cookie.split('; ').find(value => value.startsWith(`${key}=`))?.split('=')[1]
  if (current) { try { return decodeURIComponent(current) } catch { /* replace malformed cookie */ } }
  const value = crypto.randomUUID()
  document.cookie = `${key}=${value}; path=/; max-age=31536000; samesite=lax${location.protocol === 'https:' ? '; secure' : ''}`
  return value
}
async function requestAccess(url: string, body?: Record<string, unknown>, method = 'POST'): Promise<AuthResult> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 40000)
  try {
    const response = await fetch(url, { method, credentials: 'same-origin', cache: 'no-store', signal: controller.signal, headers: { 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) })
    const payload = await response.json() as { data?: AuthResult; error?: { code?: string; fieldErrors?: Record<string, string[]> }; requestId?: string }
    if (!response.ok || !payload.data) throw new AccessRequestError(payload.error?.code || 'INTERNAL_ERROR', payload.requestId || '', payload.error?.fieldErrors)
    return payload.data
  } catch (error) {
    if (error instanceof AccessRequestError) throw error
    throw new AccessRequestError(controller.signal.aborted ? 'TIMEOUT' : 'NETWORK_ERROR', '')
  } finally { clearTimeout(timer) }
}

export function CustomerAuthExperience({ locale, mode, returnTo, initialError }: { locale: CatalogLocale; mode: CustomerAuthMode; returnTo?: string; initialError?: boolean }) {
  const t = customerAccessCopy(locale)
  const destination = customerReturnTo(returnTo, locale)
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '', confirm: '', accountKind: 'family' })
  const [accepted, setAccepted] = useState(false)
  const [visible, setVisible] = useState(false)
  const [caps, setCaps] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(initialError ? t.invalidLead : '')
  const [reference, setReference] = useState('')
  const [fields, setFields] = useState<Record<string, string>>({})
  const [result, setResult] = useState<'signup' | 'recovery' | 'magic' | 'password' | null>(null)
  const [cooldown, setCooldown] = useState(0)
  const [otp, setOtp] = useState('')
  const [expiresAt, setExpiresAt] = useState(0)
  const [clock, setClock] = useState(0)
  const [resendAt, setResendAt] = useState(0)
  const storageKey = 'ac-customer-email-verification:' + mode
  const otpCopy = {
    fr: { label: 'Code reçu par email', action: 'Confirmer et continuer', instruction: 'Cliquez sur le lien reçu ou saisissez le code ci-dessous. Une seule méthode suffit.', expiry: 'Temps restant', expired: 'Le délai de confirmation est écoulé. Demandez un nouveau code.', invalid: 'Code invalide ou expiré. Vérifiez le code ou demandez un nouveau message.' },
    en: { label: 'Code received by email', action: 'Verify and continue', instruction: 'Click the email link or enter the code below. Either method is sufficient.', expiry: 'Time remaining', expired: 'The confirmation window has ended. Request a new code.', invalid: 'Invalid or expired code. Check your code or request a new message.' },
    ar: { label: 'الرمز المستلم عبر البريد الإلكتروني', action: 'تأكيد ومتابعة', instruction: 'انقر على الرابط أو أدخل الرمز أدناه. تكفي طريقة واحدة.', expiry: 'الوقت المتبقي', expired: 'انتهت مدة التأكيد. اطلب رمزاً جديداً.', invalid: 'الرمز غير صالح أو منتهي الصلاحية. تحقق منه أو اطلب رسالة جديدة.' }
  }[locale]
  const awaitingOtp = result === 'signup' || result === 'magic' || result === 'recovery'
  const remaining = expiresAt ? Math.max(0, Math.ceil((expiresAt - clock) / 1000)) : 0
  const [resetReady, setResetReady] = useState(mode !== 'reset')
  const [checking, setChecking] = useState(mode === 'reset')
  const busyRef = useRef(false)
  const formRef = useRef<HTMLFormElement>(null)
  const newPassword = mode === 'register' || mode === 'reset'
  const checks = passwordChecks(form.password)
  const continueJourney = destination !== `/angelcare-marketplace/${locale}/account`

  useEffect(() => {
    let active = true
    if (mode !== 'reset') {
      const fragment = new URLSearchParams(window.location.hash.slice(1))
      if (!fragment.has('access_token') && !fragment.has('token_hash') && !fragment.has('error')) return
      setChecking(true)
      void establishCustomerFragmentSession().then(() => careOrbitLocation.replace(mode === 'recover' ? customerAuthHref(locale, 'reset', destination) : destination)).catch(() => { if (active) { setError(t.invalidLead); setChecking(false) } })
      return () => { active = false }
    }
    void establishCustomerFragmentSession().then(() => requestAccess('/api/angelcare-marketplace/customer/me', undefined, 'GET')).then(data => {
      if (active) { setResetReady(Boolean(data.authenticated)); setError(data.authenticated ? '' : t.sessionMissing) }
    }).catch(() => { if (active) setError(t.sessionMissing) }).finally(() => { if (active) setChecking(false) })
    return () => { active = false }
  }, [mode, locale, destination, t.sessionMissing, t.invalidLead])
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null')
      if (saved && ['signup','magic','recovery'].includes(saved.flow) && typeof saved.email === 'string' && Number.isFinite(saved.expiresAt) && Number.isFinite(saved.resendAt) && saved.resendAt > Date.now() - 600000) {
        setForm(current => ({ ...current, email: saved.email }))
        setClock(Date.now()); setResult(saved.flow); setExpiresAt(saved.expiresAt); setResendAt(saved.resendAt || 0)
      } else sessionStorage.removeItem(storageKey)
    } catch { /* storage may be unavailable */ }
  }, [storageKey])
  useEffect(() => {
    if (!awaitingOtp) return
    const tick = () => { const now = Date.now(); setClock(now); setCooldown(Math.max(0, Math.ceil((resendAt - now) / 1000))) }
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [awaitingOtp, resendAt])
  useEffect(() => {
    if (!awaitingOtp || !form.email || result === 'recovery') return
    let active = true
    const checkSession = async () => {
      try {
        const data = await requestAccess('/api/angelcare-marketplace/customer/me', undefined, 'GET')
        if (active && data.authenticated && data.account?.email?.toLowerCase() === form.email.trim().toLowerCase()) {
          try { sessionStorage.removeItem(storageKey) } catch {}
          careOrbitLocation.replace(destination)
        }
      } catch { /* a session may not exist yet */ }
    }
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void checkSession() }, 5000)
    window.addEventListener('focus', checkSession)
    return () => { active = false; clearInterval(timer); window.removeEventListener('focus', checkSession) }
  }, [awaitingOtp, form.email, result, destination, storageKey])
  function beginChallenge(flow: 'signup' | 'magic' | 'recovery', data: AuthResult) {
    const now = Date.now(), end = data.challengeExpiresAt || 0, resend = data.resendAvailableAt || now + 60000
    setResult(flow); setOtp(''); setClock(now); setExpiresAt(end); setResendAt(resend)
    setCooldown(Math.max(0, Math.ceil((resend - now) / 1000)))
    setForm(current => ({ ...current, password: '', confirm: '' }))
    try { sessionStorage.setItem(storageKey, JSON.stringify({ flow, email: form.email.trim(), expiresAt: end, resendAt: resend })) } catch {}
  }
  async function verifyEmailCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busyRef.current || !awaitingOtp || !/^\d{6}$/.test(otp)) return
    busyRef.current = true; setBusy(true); setError(''); setReference('')
    try {
      await requestAccess('/api/angelcare-marketplace/customer/auth/email-otp', { email: form.email.trim(), token: otp, flow: result, locale, returnTo: destination })
      try { sessionStorage.removeItem(storageKey) } catch {}
      careOrbitLocation.assign(result === 'recovery' ? customerAuthHref(locale, 'reset', destination) : destination)
    } catch (reason) {
      const problem = reason instanceof AccessRequestError ? reason : new AccessRequestError('INTERNAL_ERROR', '')
      setReference(problem.reference)
      setError(problem.code === 'RATE_LIMITED' ? t.rateLimited : problem.code === 'AUTHENTICATION_REQUIRED' ? otpCopy.invalid : problem.code === 'NETWORK_ERROR' || problem.code === 'TIMEOUT' ? t.timeout : t.error)
    } finally { busyRef.current = false; setBusy(false) }
  }

  function update(key: keyof typeof form, value: string) { setForm(current => ({ ...current, [key]: value })); setFields(current => ({ ...current, [key]: '' })) }
  function validate(kind: 'primary' | 'magic' | 'resend') {
    const next: Record<string, string> = {}
    if (mode !== 'reset' || kind !== 'primary') { if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = t.invalidEmail }
    if (kind === 'primary') {
      if (mode === 'register' && !form.fullName.trim()) next.fullName = t.requiredName
      if (mode === 'register' && form.phone.trim()) { const phone = form.phone.replace(/[^+\d]/g, ''); if (phone.length < 8 || phone.length > 18) next.phone = t.invalidPhone }
      if (mode === 'login' && !form.password) next.password = t.requiredPassword
      if (newPassword && !checks.every(Boolean)) next.password = t.invalidPassword
      if (newPassword && form.password !== form.confirm) next.confirm = t.mismatch
      if (mode === 'register' && !accepted) next.accepted = t.requiredConsent
    }
    setFields(next)
    const first = Object.keys(next)[0]
    if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
    return !first
  }
  async function execute(kind: 'primary' | 'magic' | 'resend') {
    if (busyRef.current || (kind !== 'primary' && cooldown > 0) || !validate(kind)) return
    busyRef.current = true; setBusy(true); setError(''); setReference('')
    try {
      const endpoint = kind === 'magic' ? 'magic-link' : kind === 'resend' ? 'resend' : mode === 'reset' ? 'password' : mode
      const body = kind !== 'primary' || mode === 'recover' ? { email: form.email.trim(), locale, returnTo: destination } : mode === 'reset' ? { password: form.password } : { ...form, email: form.email.trim(), locale, returnTo: destination, accepted, visitorReference: visitorReference() }
      const data = await requestAccess(`/api/angelcare-marketplace/customer/auth/${endpoint}`, body, mode === 'reset' && kind === 'primary' ? 'PATCH' : 'POST')
      if (kind === 'magic') beginChallenge('magic', data)
      else if (kind === 'resend') beginChallenge('signup', data)
      else if (mode === 'recover') beginChallenge('recovery', data)
      else if (mode === 'register' && data.verificationRequired) beginChallenge('signup', data)
      else if (mode === 'reset') { setForm(current => ({ ...current, password: '', confirm: '' })); careOrbitLocation.assign(destination) }
      else careOrbitLocation.assign(destination)
    } catch (reason) {
      const problem = reason instanceof AccessRequestError ? reason : new AccessRequestError('INTERNAL_ERROR', '')
      setReference(problem.reference)
      setError(problem.code === 'TIMEOUT' || problem.code === 'NETWORK_ERROR' ? t.timeout : problem.code === 'RATE_LIMITED' ? t.rateLimited : problem.code === 'AUTHENTICATION_REQUIRED' ? mode === 'reset' ? t.sessionMissing : t.loginError : problem.code === 'PERMISSION_DENIED' || problem.code === 'CONFIGURATION_ERROR' ? t.unavailable : t.error)
      if (problem.fields) setFields(Object.fromEntries(Object.keys(problem.fields).map(key => [key, key === 'password' ? t.invalidPassword : key === 'email' ? t.invalidEmail : key === 'fullName' ? t.requiredName : t.error])))
    } finally { busyRef.current = false; setBusy(false) }
  }
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); void execute('primary') }
  function fieldError(key: string) { return fields[key] ? <span id={`error-${key}`} className={styles.fieldError}>{fields[key]}</span> : null }
  const passwordField = (confirm = false) => {
    const name = confirm ? 'confirm' : 'password'
    return <label className={styles.field}><span>{confirm ? t.confirm : newPassword ? t.newPassword : t.password}{!newPassword ? <Link className={styles.link} href={customerAuthHref(locale, 'recover', destination)}>{t.forgot}</Link> : null}</span>
      <div className={styles.passwordWrap}><input disabled={busy} name={name} value={form[name]} onChange={event => update(name, event.target.value)} onKeyUp={event => setCaps(event.getModifierState('CapsLock'))} type={visible ? 'text' : 'password'} autoComplete={newPassword ? 'new-password' : 'current-password'} required maxLength={128} aria-invalid={Boolean(fields[name])} aria-describedby={fields[name] ? `error-${name}` : newPassword && !confirm ? 'password-rules' : undefined}/><button type="button" className={styles.eye} onClick={() => setVisible(current => !current)} aria-label={visible ? t.hide : t.show} aria-pressed={visible}>{visible ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div>{fieldError(name)}{caps && !confirm ? <small role="status">{t.caps}</small> : null}</label>
  }
  return <CustomerAccessShell locale={locale} mode={mode} returnTo={destination}><div className={styles.content}>
    <span className={styles.eyebrow}>{t.access}</span><h2 aria-live="polite">{result === 'password' ? t.fresh : result ? t.inbox : t[mode]}</h2><p className={styles.lead}>{result ? result === 'password' ? t.freshLead : result === 'signup' ? t.signupSent : t.sent : t[`${mode}Lead`]}</p>
    {!result && (mode === 'login' || mode === 'register') ? <nav className={styles.tabs} aria-label={t.access}><Link href={customerAuthHref(locale, 'login', destination)} aria-current={mode === 'login' ? 'page' : undefined}>{t.tabLogin}</Link><Link href={customerAuthHref(locale, 'register', destination)} aria-current={mode === 'register' ? 'page' : undefined}>{t.tabRegister}</Link></nav> : null}
    {continueJourney ? <div className={styles.continuation}><Route size={19}/><div><strong>{t.continuation}</strong><p>{t.continueLead}</p></div></div> : null}
    {error ? <div className={styles.message} role="alert" tabIndex={-1}>{error}{reference ? <small>{t.reference}: {reference}</small> : null}</div> : null}
    {!result && (mode === 'login' || mode === 'register') ? <CustomerSocialAccess locale={locale} intent={mode} returnTo={destination} disabled={busy || checking}/> : null}
    {result ? <div className={styles.result}><div className={styles.resultIcon}>{result === 'password' ? <ShieldCheck size={32}/> : <Mail size={32}/>}</div>{result !== 'password' ? <p><strong dir="ltr">{form.email}</strong></p> : null}
      {awaitingOtp ? <form className={styles.form} onSubmit={verifyEmailCode}>
        <p className={styles.smallLead}>{otpCopy.instruction}</p>
        {expiresAt > 0 ? <p role="status" className={styles.smallLead}>{remaining > 0 ? otpCopy.expiry + ' · ' + String(Math.floor(remaining / 60)).padStart(2,'0') + ':' + String(remaining % 60).padStart(2,'0') : otpCopy.expired}</p> : null}
        <label className={styles.field}><span>{otpCopy.label}</span><input dir="ltr" name="email-otp" autoComplete="one-time-code" inputMode="numeric" maxLength={6} value={otp} onChange={event => setOtp(event.target.value.replace(/[^0-9]/g,'').slice(0,6))} disabled={busy} required pattern="[0-9]{6}"/></label>
        <button className={styles.submit} type="submit" disabled={busy || otp.length !== 6}>{busy ? t.checking : otpCopy.action}<ArrowRight size={16}/></button>
      </form> : null}
      {result === 'signup' ? <button className={styles.secondary} disabled={busy || cooldown > 0} onClick={() => void execute('resend')}>{busy ? t.sending : t.resend}{cooldown > 0 ? ` · ${cooldown}s` : ''}</button> : null}
      {result !== 'password' && result !== 'signup' ? <button className={styles.secondary} disabled={busy || cooldown > 0} onClick={() => void execute(result === 'magic' ? 'magic' : 'primary')}>{busy ? t.sending : mode === 'recover' ? t.submitRecover : t.magic}{cooldown > 0 ? ` · ${cooldown}s` : ''}</button> : null}
      <Link className={styles.submit} href={customerAuthHref(locale, 'login', destination)}>{t.tabLogin}<ArrowRight size={16}/></Link>{result !== 'password' ? <button className={styles.secondary} onClick={() => { try { sessionStorage.removeItem(storageKey) } catch {}; setResult(null); setError(''); setOtp(''); setExpiresAt(0); setCooldown(0); setResendAt(0) }}>{t.editEmail}</button> : null}
    </div> : <form ref={formRef} className={styles.form} onSubmit={submit} noValidate aria-busy={busy || checking}>
      {mode === 'register' ? <><label className={styles.field}><span>{t.name}</span><input disabled={busy} name="fullName" autoComplete="name" value={form.fullName} onChange={event => update('fullName', event.target.value)} required maxLength={180} aria-invalid={Boolean(fields.fullName)} aria-describedby={fields.fullName ? 'error-fullName' : undefined}/>{fieldError('fullName')}</label><div className={styles.pair}><label className={styles.field}><span>{t.phone}</span><input disabled={busy} name="phone" type="tel" autoComplete="tel" value={form.phone} onChange={event => update('phone', event.target.value)} maxLength={30} aria-invalid={Boolean(fields.phone)} aria-describedby={fields.phone ? 'error-phone' : undefined}/>{fieldError('phone')}</label><label className={styles.field}><span>{t.kind}</span><select disabled={busy} name="accountKind" value={form.accountKind} onChange={event => update('accountKind', event.target.value)}><option value="family">{t.family}</option><option value="organization">{t.organization}</option></select></label></div><p className={styles.smallLead}>{t.phoneNote}</p></> : null}
      {mode !== 'reset' ? <label className={styles.field}><span>{t.email}</span><input disabled={busy} name="email" type="email" autoComplete="email" inputMode="email" dir="ltr" value={form.email} onChange={event => update('email', event.target.value)} placeholder="vous@exemple.com" required maxLength={320} aria-invalid={Boolean(fields.email)} aria-describedby={fields.email ? 'error-email' : undefined}/>{fieldError('email')}</label> : null}
      {mode !== 'recover' ? passwordField() : null}
      {newPassword ? <><div className={styles.rules} id="password-rules" aria-label={t.rules}>{(['length', 'upper', 'lower', 'number'] as const).map((key, index) => <span key={key} data-pass={checks[index]}>{checks[index] ? <Check size={10}/> : null}{t[key]}</span>)}</div>{passwordField(true)}</> : null}
      {mode === 'register' ? <div><label className={styles.consent}><input name="accepted" type="checkbox" checked={accepted} onChange={event => { setAccepted(event.target.checked); setFields(current => ({ ...current, accepted: '' })) }} required aria-invalid={Boolean(fields.accepted)}/><span>{t.consent}</span></label>{fieldError('accepted')}<p className={styles.smallLead}>{t.consentNote}</p></div> : null}
      <button className={styles.submit} type="submit" disabled={busy || checking || !resetReady}>{busy || checking ? <><span className={styles.spinner}/>{checking ? t.checking : mode === 'recover' ? t.sending : t.saving}</> : <>{t[mode === 'login' ? 'submitLogin' : mode === 'register' ? 'submitRegister' : mode === 'recover' ? 'submitRecover' : 'submitReset']}<ArrowRight size={16}/></>}</button>
      {mode === 'reset' && !resetReady && !checking ? <Link className={styles.secondary} href={customerAuthHref(locale, 'recover', destination)}>{t.submitRecover}</Link> : null}
      {mode === 'login' ? <><div className={styles.separator}>{t.or}</div><button type="button" className={styles.secondary} disabled={busy || cooldown > 0} onClick={() => void execute('magic')}><Mail size={16}/>{t.magic}</button><p className={styles.smallLead}>{t.magicLead}</p></> : null}
      {mode === 'recover' || mode === 'reset' ? <Link className={styles.secondary} href={customerAuthHref(locale, 'login', destination)}><KeyRound size={15}/>{t.tabLogin}</Link> : null}
    </form>}
    <div className={styles.footnote}><LockKeyhole size={12}/>{t.secure} · {t.private}</div>
  </div></CustomerAccessShell>
}
