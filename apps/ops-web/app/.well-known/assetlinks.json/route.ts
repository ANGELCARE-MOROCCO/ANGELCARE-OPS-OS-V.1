import { NextResponse } from 'next/server'
import { CARELINK_STAFF_PACKAGE, isCareLinkStaffHost } from '@/lib/carelink/staff-origin'
export const dynamic = 'force-dynamic'
export function GET(request: Request) {
  if (!isCareLinkStaffHost(request.headers, new URL(request.url).hostname)) return new NextResponse(null, {status: 404})
  const fingerprint = (process.env.CARELINK_ANDROID_CERT_SHA256 || '').trim().toUpperCase()
  if (!/^(?:[0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(fingerprint)) return new NextResponse('CareLink signing trust is not configured', {status: 503, headers: {'Cache-Control':'no-store'}})
  return NextResponse.json([{relation:['delegate_permission/common.handle_all_urls'],target:{namespace:'android_app',package_name:CARELINK_STAFF_PACKAGE,sha256_cert_fingerprints:[fingerprint]}}], {headers:{'Cache-Control':'public, max-age=300','X-Content-Type-Options':'nosniff'}})
}

