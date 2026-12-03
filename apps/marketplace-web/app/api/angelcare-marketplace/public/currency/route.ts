import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** Read-only public projection of the existing One World Currency country policy.
 * Never publishes FX rates, margin policy or operational identifiers. */
export async function GET(request: NextRequest) {
  const country = (request.nextUrl.searchParams.get('country') || 'MA').trim().toUpperCase()
  if (!/^[A-Z]{2}$/.test(country)) {
    return NextResponse.json({ currency: null }, {
      status: 400, headers: { 'Cache-Control': 'no-store' },
    })
  }
  try {
    const db = await createServiceClient()
    const { data, error } = await db.from('ac_owc_countries')
      .select('currency').eq('code', country).eq('enabled', true).maybeSingle()
    if (error) throw error
    const value = typeof data?.currency === 'string' ? data.currency.toUpperCase() : ''
    return NextResponse.json({
      currency: /^[A-Z]{3}$/.test(value) ? value : country === 'MA' ? 'MAD' : null,
    }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ currency: country === 'MA' ? 'MAD' : null }, {
      headers: { 'Cache-Control': 'no-store' },
    })
  }
}
