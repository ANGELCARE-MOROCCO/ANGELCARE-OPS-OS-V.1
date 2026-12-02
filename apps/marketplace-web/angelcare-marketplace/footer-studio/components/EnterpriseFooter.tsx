import type { FooterLocale } from '../types'
import { getPublicStorefrontNavigation } from '../../public-experience-authority/storefront-navigation'
import { CorporatePublicFooter } from './CorporatePublicFooter'
import { utcCopyrightYear } from '../corporate-footer'

// Public authority is deliberately code-owned. The legacy Footer Studio
// retains its records and preview renderer, but cannot override this footer.
export async function EnterpriseFooter({locale,marketplace=true}:{locale:FooterLocale;marketplace?:boolean}){
  void marketplace
  return <CorporatePublicFooter locale={locale} worlds={getPublicStorefrontNavigation(locale)} initialYear={utcCopyrightYear()}/>
}
