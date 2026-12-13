import {recordUnifiedR18} from '@/angelcare-marketplace/store-xray/unified-repository-r18'
import { NextResponse } from 'next/server'
import { MarketplaceError } from '@/angelcare-marketplace/server/errors'
import { recordXrayBatch, recordXrayPageSignalR13, recordXrayPageSignalR16 } from '@/angelcare-marketplace/store-xray/repository'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

function sameOrigin(request:Request) {
  const site=request.headers.get('sec-fetch-site')
  if(site==='same-origin') return true
  if(site) return false
  const origin=request.headers.get('origin')
  return Boolean(origin && origin===new URL(request.url).origin)
}

export async function POST(request: Request) {
  try {
    if (request.headers.get('dnt')==='1' || request.headers.get('sec-gpc')==='1') return NextResponse.json({recorded:0},{status:403})
    const length=Number(request.headers.get('content-length')||0)
    if (length>65536) return NextResponse.json({recorded:0},{status:413})
    const raw=await request.text()
    if (new TextEncoder().encode(raw).length>65536) return NextResponse.json({recorded:0},{status:413})
    let body:unknown
    try { body=JSON.parse(raw) } catch { return NextResponse.json({recorded:0},{status:400}) }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return NextResponse.json({ recorded: 0 }, { status: 400 })
    const payload = body as Record<string, unknown>
    if (payload.mode === 'unified-r18') {
      if(!sameOrigin(request))return NextResponse.json({recorded:0},{status:403})
      return NextResponse.json(await recordUnifiedR18(payload,request),{headers:{'cache-control':'no-store'}})
    }
    if (payload.mode === 'page-signal-r16') {
      if (Object.keys(payload).length!==2 || !sameOrigin(request) ||
          typeof payload.receipt!=='string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(payload.receipt))
        return NextResponse.json({recorded:0},{status:400})
      const result=await recordXrayPageSignalR16(request,payload.receipt)
      return NextResponse.json(result,{headers:{'cache-control':'no-store'}})
    }
    if (payload.mode === 'page-signal-r13') {
      if (Object.keys(payload).length !== 1 || !sameOrigin(request))
        return NextResponse.json({recorded:0}, {status:403})
      if (request.headers.get('dnt') === '1' || request.headers.get('sec-gpc') === '1')
        return NextResponse.json({recorded:0}, {headers:{'cache-control':'no-store'}})
      const result = await recordXrayPageSignalR13(request)
      return NextResponse.json(result,{headers:{'cache-control':'no-store'}})
    }
    if (!sameOrigin(request)) return NextResponse.json({recorded:0},{status:403})
    const result = await recordXrayBatch(payload, request)
    return NextResponse.json(result, { headers: { 'cache-control': 'no-store' } })
  } catch (error) {
    const message = error instanceof MarketplaceError && error.status<500 ? error.message : 'Telemetry temporarily unavailable.'
    return NextResponse.json({ recorded: 0, error: message }, { status: error instanceof MarketplaceError ? error.status : 503, headers: { 'cache-control': 'no-store', ...(error instanceof MarketplaceError && error.status===429 ? {'retry-after':'60'} : {}) } })
  }
}
