/** AngelCare-native network country authority.
 * These headers must be supplied/normalized by the deployment's trusted ingress.
 * No IP database, external lookup, tracking identity or database access.
 * Country is an approximate display/analytics attribute, not an authorization input.
 */
export const COUNTRY_HEADER_NAMES = [
  'cf-ipcountry', 'x-vercel-ip-country', 'x-country-code', 'x-geo-country',
] as const

export function nativeCountryCode(headers: Headers): string | null {
  for (const name of COUNTRY_HEADER_NAMES) {
    const code = headers.get(name)?.trim().toUpperCase()
    if (code && /^[A-Z]{2}$/.test(code) && code !== 'XX' && code !== 'ZZ') return code
  }
  return null
}

export async function countryForHeaders(headers: Headers) {
  const code = nativeCountryCode(headers)
  return { code, source: code ? 'native-network' as const : 'unresolved' as const }
}
