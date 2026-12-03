'use client'

import { useEffect, useState } from 'react'
import { ArrowLeftRight } from 'lucide-react'
import styles from '../public.module.css'
import {useVisitorCountryCode} from '../../visitor-country/VisitorCountry'

type Locale = 'fr' | 'en' | 'ar'
type CurrencyResponse = { currency?: string | null }

const displayNotes: Record<Locale, string> = {
  fr: 'Affichage uniquement ; la devise de paiement est déterminée lors du règlement.',
  en: 'Display only; payment currency remains governed by checkout.',
  ar: 'للعرض فقط؛ تُحدد عملة الدفع عند إتمام الطلب.',
}

const captions: Record<Locale, string> = {
  fr: 'Devise du marché',
  en: 'Market currency',
  ar: 'عملة السوق',
}

/** Read-only companion to VisitorCountry. Shows the approved country currency
 * from One World Currency; never implies that checkout amounts were converted.
 * Country resolution is shared; no visitor currency is asserted while unresolved. */
export function VisitorCurrency({ locale }: { locale: Locale }) {
  const code = useVisitorCountryCode()
  const [resolved, setResolved] = useState<{code:string;currency:string}|null>(null)
  const currency = resolved?.code === code ? resolved?.currency || '—' : '—'

  useEffect(() => {
    if (!code) return
    const controller = new AbortController()
    const resolve = async () => {
      try {
        const currencyResponse = await fetch(
          '/api/angelcare-marketplace/public/currency?country=' + encodeURIComponent(code),
          { cache: 'no-store', signal: controller.signal },
        )
        if (!currencyResponse.ok) return
        const resolved = (await currencyResponse.json()) as CurrencyResponse
        if (typeof resolved.currency === 'string' && /^[A-Z]{3}$/.test(resolved.currency)) {
          if(!controller.signal.aborted) setResolved({code,currency:resolved.currency})
        }
      } catch {
        // Existing marketplace country/currency remains usable when policy is unavailable.
      }
    }
    void resolve()
    return () => controller.abort()
  }, [code])

  return (
    <span className={styles.marketCurrency} data-visitor-currency={currency} role="status" aria-live="polite"
      title={captions[locale] + ': ' + currency + '. ' + displayNotes[locale]}>
      <ArrowLeftRight size={14} aria-hidden="true" />
      <strong dir="ltr">{currency}</strong>
      <small>{captions[locale]}</small>
    </span>
  )
}
