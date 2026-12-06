import { publicHttpsUrl } from './supply/native-gate';
import type { Locale } from './contracts';
import { SETTINGS, AGE_COHORTS } from './taxonomy';
import { SETTING_NAMES, OCCUPATION_NAMES } from './taxonomy-copy';
import { AGE_NAMES } from './age-copy';
import { countryName } from './country-format';
import { employmentLabel } from './experience-copy';
import { t, formatMoney, formatDate } from './i18n';
import { opportunityText as o } from './opportunity-copy';

export type OfferData = Record<string, unknown>;
export const offerString = (row: OfferData, key: string): string => typeof row[key] === 'string' ? row[key] : '';
export const offerObject = (value: unknown): OfferData => value && typeof value === 'object' && !Array.isArray(value) ? value as OfferData : {};
export const offerList = (row: OfferData, key: string): string[] => Array.isArray(row[key]) ? row[key].filter((v): v is string => typeof v === 'string' && !!v.trim()) : [];
export function declaration(value: unknown): 'yes'|'no'|'unknown' {
  return value === true || value === 'yes' ? 'yes' : value === false || value === 'no' ? 'no' : 'unknown';
}
export function offerDate(value: unknown, locale: Locale): string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value)) ? formatDate(value, locale, 'UTC', true) : t(locale, 'notDeclared');
}
export function compensationText(value: unknown, locale: Locale): string {
  const pay = offerObject(value), amount = (v: unknown): number|null => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null;
  const min = amount(pay.minimum), max = amount(pay.maximum), currency = offerString(pay, 'currency');
  if (!/^[A-Z]{3}$/.test(currency) || min === null && max === null || min !== null && max !== null && max < min) return o(locale, 'noPay');
  try {
    const unit = ['hour','day','week','month','year'].includes(String(pay.unit)) ? employmentLabel(locale, String(pay.unit)) : '';
    const range = min !== null && max !== null ? min === max ? formatMoney(min,currency,locale) : `${formatMoney(min,currency,locale)} – ${formatMoney(max,currency,locale)}` : min !== null ? `${o(locale,'from')} ${formatMoney(min,currency,locale)}` : `${o(locale,'upTo')} ${formatMoney(max!,currency,locale)}`;
    return range + (unit ? ` / ${unit}` : '');
  } catch { return o(locale,'noPay'); }
}
/** Public-safe presentation only. Never infers verification, eligibility or a submitted application. */
export function opportunity(job: OfferData, locale: Locale) {
  const setting = SETTINGS.find(([id]) => id === job.settingId)?.[0];
  const occupation = offerString(job,'occupationId') as keyof typeof OCCUPATION_NAMES;
  const employer = offerString(job,'employerName') || offerString(job,'company');
  const country = offerString(job,'country');
  const identity = offerObject(job.identityReview), until = offerString(identity,'validUntil');
  const external = job.sourceOrigin === 'external';
  return {
    id: offerString(job,'id'), title: offerString(job,'title'), employer,
    initials: employer.split(/\s+/u).slice(0,2).map(v=>Array.from(v)[0]||'').join('').toUpperCase() || 'JK',
    external, applicationMode: external ? o(locale,job.externalApplyUrl?'externalApply':'originalVacancy') : o(locale,'nativeApply'),
    provenance: external ? o(locale,'curated') : o(locale,'employerPublished'),
    sourceName: offerString(job,'originalSourceName'), sourceUrl: publicHttpsUrl(offerString(job,'originalSourceUrl')) || '',
    sourceObserved: offerString(job,'sourceObservedAt'),
    setting: setting ? SETTING_NAMES[setting][locale] : '', settingId: setting || '',
    occupation: OCCUPATION_NAMES[occupation]?.[locale] || '',
    location: [offerString(job,'city'), country ? countryName(country,locale) : ''].filter(Boolean).join(', ') || t(locale,'notDeclared'),
    salary: compensationText(job.compensation,locale),
    schedule: employmentLabel(locale,offerString(job,'workSchedule')) || t(locale,'notDeclared'),
    contract: employmentLabel(locale,offerString(job,'contractType')) || t(locale,'notDeclared'),
    workplace: employmentLabel(locale,offerString(job,'workLocation')) || t(locale,'notDeclared'),
    ages: offerList(job,'ageCohorts').flatMap(v=>AGE_COHORTS.includes(v as typeof AGE_COHORTS[number]) ? [AGE_NAMES[v as keyof typeof AGE_NAMES][locale]] : []),
    identityReviewed: !external && identity.scope === 'organization_identity' && !!until && Date.parse(until) > Date.now(),
    publishedAt: offerString(job,'publishedAt'), expiresAt: offerString(job,'expiresAt'),
    liveIn: declaration(job.liveIn),
  };
}
