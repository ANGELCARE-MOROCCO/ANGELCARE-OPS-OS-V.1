import { NextResponse } from 'next/server'
import { MarketplaceError } from '@/angelcare-marketplace/server/errors'
import { recordXrayBatch, recordXrayPageSignalR13 } from '@/angelcare-marketplace/store-xray/repository'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    if (!body || typeof body !== 'object' || Array.isArray(body)) return NextResponse.json({ recorded: 0 }, { status: 400 })
    const payload = body as Record<string, unknown>
    if (payload.mode === 'page-signal-r13') {
      if (Object.keys(payload).length !== 1 || request.headers.get('sec-fetch-site') !== 'same-origin')
        return NextResponse.json({recorded:0}, {status:403})
      if (request.headers.get('dnt') === '1' || request.headers.get('sec-gpc') === '1')
        return NextResponse.json({recorded:0}, {headers:{'cache-control':'no-store'}})
      const result = await recordXrayPageSignalR13(request)
      return NextResponse.json(result,{headers:{'cache-control':'no-store'}})
    }
    const result = await recordXrayBatch(payload, request)
    return NextResponse.json(result, { headers: { 'cache-control': 'no-store' } })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Telemetry rejected.'
    return NextResponse.json({ recorded: 0, error: message }, { status: error instanceof MarketplaceError ? error.status : 400, headers: { 'cache-control': 'no-store' } })
  }
}
