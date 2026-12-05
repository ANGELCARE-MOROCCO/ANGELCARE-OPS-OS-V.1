'use client'

import {useMarketCurrency} from '../../one-world-currency/Runtime'
import { ArrowLeftRight } from 'lucide-react'
import styles from '../public.module.css'


type Locale = 'fr' | 'en' | 'ar'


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
  const market=useMarketCurrency()
  const currency=market.currency||'—'

  return (
    <span className={styles.marketCurrency} data-visitor-currency={currency} role="status" aria-live="polite"
      title={captions[locale] + ': ' + currency + '. ' + displayNotes[locale]}>
      <ArrowLeftRight size={14} aria-hidden="true" />
      <strong dir="ltr">{currency}</strong>
      <small>{captions[locale]}</small>
    </span>
  )
}
