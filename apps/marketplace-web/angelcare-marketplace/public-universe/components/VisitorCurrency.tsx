'use client'

import { useEffect, useState } from 'react'
import { ArrowLeftRight } from 'lucide-react'
import styles from '../public.module.css'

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
 * The existing Moroccan marketplace's fallback display currency is MAD. */
export function VisitorCurrency({ locale }: { locale: Locale }) {
  const [currency, setCurrency] = useState('MAD')

  useEffect(() => {
    const controller = new AbortController()
    const resolve = async () => {
      try {
        const countryResponse = await fetch('/api/angelcare-marketplace/public/country', {
          cache: 'no-store', signal: controller.signal,
        })
        if (!countryResponse.ok) return
        const detected = (await countryResponse.json()) as { code?: string }
        const code = typeof detected.code === 'string' && /^[A-Z]{2}$/.test(detected.code)
          ? detected.code : 'MA'
        const currencyResponse = await fetch(
          '/api/angelcare-marketplace/public/currency?country=' + encodeURIComponent(code),
          { cache: 'no-store', signal: controller.signal },
        )
        if (!currencyResponse.ok) return
        const resolved = (await currencyResponse.json()) as CurrencyResponse
        if (typeof resolved.currency === 'string' && /^[A-Z]{3}$/.test(resolved.currency)) {
          setCurrency(resolved.currency)
        }
      } catch {
        // Existing marketplace country/currency remains usable when policy is unavailable.
      }
    }
    void resolve()
    return () => controller.abort()
  }, [])

  return (
    <span className={styles.marketCurrency} role="status" aria-live="polite"
      title={captions[locale] + ': ' + currency + '. ' + displayNotes[locale]}>
      <ArrowLeftRight size={14} aria-hidden="true" />
      <strong dir="ltr">{currency}</strong>
      <small>{captions[locale]}</small>
    </span>
  )
}
