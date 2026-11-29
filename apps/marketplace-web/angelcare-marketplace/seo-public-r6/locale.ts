/** Public document language is resolved from the requested route at the proxy.
 * The forwarding header is never accepted unmodified from an external caller. */
export type MarketplaceDocumentLocale = 'fr' | 'en' | 'ar'

export const MARKETPLACE_LOCALE_HEADER = 'x-angelcare-marketplace-locale'

export function marketplaceLocaleFromPath(pathname: string): MarketplaceDocumentLocale | null {
  const match = /^\/angelcare-marketplace\/(fr|en|ar)(?:\/|$)/.exec(pathname)
  return match ? match[1] as MarketplaceDocumentLocale : null
}

export function trustedMarketplaceLocale(header: string | null): MarketplaceDocumentLocale | null {
  return header === 'fr' || header === 'en' || header === 'ar' ? header : null
}
