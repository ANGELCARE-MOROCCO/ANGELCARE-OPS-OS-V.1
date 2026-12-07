'use client'
import { useState, type FormEvent } from 'react'
import { Mail } from 'lucide-react'
import {careOrbitLocation} from '@/angelcare-marketplace/navigation-care-orbit/client-controller'
import type { CatalogLocale } from '../../catalog-discovery/types'
import { customerAccessCopy } from '../customer-access-copy'
import styles from '../customer-access.module.css'

export function CustomerConfirmationResend({ locale, returnTo }: { locale: CatalogLocale; returnTo: string }) {
  const t = customerAccessCopy(locale)
  const c = {fr:{code:'Code reçu par email',verify:'Confirmer et continuer',invalid:'Code invalide ou expiré. Réessayez ou demandez un nouveau message.'},en:{code:'Code received by email',verify:'Verify and continue',invalid:'Invalid or expired code. Try again or request a new message.'},ar:{code:'الرمز المستلم عبر البريد الإلكتروني',verify:'تأكيد ومتابعة',invalid:'الرمز غير صالح أو منتهي الصلاحية. حاول مجدداً أو اطلب رسالة جديدة.'}}[locale]
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[email,setEmail]=useState(''),[token,setToken]=useState(''),[sent,setSent]=useState(false)
  async function execute(kind:'resend'|'email-otp'){
    if(busy||!/^\S+@\S+\.\S+$/.test(email.trim()))return
    if(kind==='email-otp'&&!/^\d{6}$/.test(token))return
    setBusy(true);setMessage('')
    try{
      const response=await fetch('/api/angelcare-marketplace/customer/auth/'+kind,{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'content-type':'application/json'},body:JSON.stringify({email:email.trim(),locale,returnTo,...(kind==='email-otp'?{token,flow:'signup'}:{})}),signal:AbortSignal.timeout(40000)})
      if(response.status===429){setMessage(t.rateLimited);return}
      if(!response.ok){setMessage(kind==='email-otp'?c.invalid:t.error);return}
      if(kind==='email-otp')careOrbitLocation.replace(returnTo)
      else {setSent(true);setMessage(t.sent)}
    }catch{setMessage(t.timeout)}finally{setBusy(false)}
  }
  function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();void execute('email-otp')}
  return <form onSubmit={submit} className={styles.form} aria-busy={busy}>
    <label className={styles.field}><span>{t.email}</span><input name="email" type="email" autoComplete="email" dir="ltr" required maxLength={320} value={email} disabled={busy} onChange={event=>{setEmail(event.target.value);setSent(false)}}/></label>
    <label className={styles.field}><span>{c.code}</span><input name="email-otp" dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={token} disabled={busy} onChange={event=>setToken(event.target.value.replace(/[^0-9]/g,'').slice(0,6))}/></label>
    <button className={styles.submit} disabled={busy||token.length!==6}>{busy?t.checking:c.verify}</button>
    <button type="button" className={styles.secondary} disabled={busy||sent||!email.trim()} onClick={()=>void execute('resend')}><Mail size={15}/>{t.resend}</button>
    {message?<p className={styles.smallLead} role="status">{message}</p>:null}
  </form>
}
