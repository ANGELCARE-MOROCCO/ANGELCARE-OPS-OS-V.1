import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read = path => readFileSync(new URL('../../angelcare-marketplace/' + path, import.meta.url), 'utf8')
const shell = read('public-universe/components/GlobalPublicShell.tsx')
const copy = read('public-universe/header-brand-copy.ts')
const nav = read('public-experience-authority/storefront-navigation.ts')
const kid = read('kidflix/MarketplaceEntry.tsx')
const job = read('jobkix/MarketplaceEntry.tsx')
const currency = read('public-universe/components/VisitorCurrency.tsx')
const css = read('public-universe/public.module.css')
const checks = [
  ['shared locale-aware header', shell.includes('HEADER_LOCALE_COPY[locale]') && shell.includes('HEADER_LOCALIZED_BRAND_COPY[locale]')],
  ['both header variants use active ecosystem locale', shell.split('locale={locale}><KidFlixMarketplaceEntry locale={locale}/>').length === 3],
  ['twelve native storefronts', nav.includes('STOREFRONT_LABELS[locale]') && nav.includes("profile.route.replace(':locale', locale)") && nav.includes('items.length !== 12')],
  ['Arabic root direction', shell.includes("dir={locale==='ar'?'rtl':'ltr'}")],
  ['fixed brand order', job.includes('dir="ltr"') && job.includes('{children}<a')],
  ['KidFlix route/default', kid.includes('href={`/kidflix/${locale}`}') && kid.includes('locale = "en"')],
  ['JobKix route/default', job.includes('href={`/jobkix/${locale}`}') && job.includes("locale='en'")],
  ['official logo paths', shell.includes('/brand/angelcare-pearl-rim-colour-r1.png') && kid.includes('/kidflix/kidflix-official.png') && job.includes('/jobkix/brand/jobkix-logo-color.png')],
  ['localized brand copy', copy.includes('Grandir ensemble') && copy.includes('ننمو معًا')],
  ['localized utility and accessibility labels', ['trust','support','professionals','menu','searchLabel','account','languageNames'].every(key => shell.includes('copy.' + key))],
  ['footer mount preserved', shell.includes('<EnterpriseFooter locale={locale} marketplace={marketplace}/>')],
  ['currency detector and localized note', currency.includes('encodeURIComponent(code)') && currency.includes("useVisitorCountryCode()") && currency.includes('displayNotes[locale]')],
  ['approved contour and flat underline', css.includes('#18bce1 0 18%') && css.includes('box-shadow:none!important;filter:none!important;')],
  ['RTL margin', css.includes('margin-left:0!important;margin-right:6px!important')],
  ['atomic header with campaign below', shell.includes('data-marketplace-header-assembly="r7"') && shell.indexOf('data-marketplace-header-nav') < shell.indexOf('<LiveExperienceSlot name="above_navigation"/>') && !shell.includes('<LiveExperienceSlot name="above_navigation"/><nav')],
  ['transparent motif and atomic sticky CSS', css.includes('data:image/svg+xml,') && css.includes('.marketHeaderAssembly>.marketHeader') && css.includes('inset-block-start:auto')],
  ['no false country fallback', !currency.includes("useState('MAD')") && !currency.includes("detected.code : 'MA'")],
  ['no hardcoded account/search labels', !shell.includes('aria-label="Account"') && !shell.includes('aria-label="Recherche Marketplace"')],
]
for (const [name, passed] of checks) { assert.ok(passed, name); console.log('PASS ' + name) }
console.log('HEADER_LOCALIZATION_R6_SOURCE_CHECKS=' + checks.length + '/' + checks.length)
