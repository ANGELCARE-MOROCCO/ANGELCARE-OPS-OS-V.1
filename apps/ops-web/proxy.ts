import { consumeAngelCareGlobalBurstToken } from '@/lib/runtime/governor/burst'
import { NextResponse, type NextRequest } from 'next/server'
import { CARELINK_STAFF_ORIGIN, careLinkStaffPathKind, isCareLinkStaffHost } from '@/lib/carelink/staff-origin'

function hasCookie(request: NextRequest, names: string[]) {
  return names.some((name) => Boolean(request.cookies.get(name)?.value))
}

function hasCareLinkMobileSession(request: NextRequest) {
  return hasCookie(request, [
    'carelink_mobile_session',
    'carelink_mobile_token',
    'carelink_agent_session',
    'carelink_agent_token',
    'carelink_session',
    'carelink_token',
    'sb-access-token',
    'supabase-auth-token',
  ])
}

function hasCareLinkOpsSession(request: NextRequest) {
  return hasCookie(request, [
    'opsos_session',
    'opsos_token',
    'angelcare_session',
    'angelcare_token',
    'app_session',
    'app_token',
    'angelcare_ops_session',
    'sb-access-token',
    'supabase-auth-token',
  ])
}

function isCareLinkOpsAuthorizedActor(request: NextRequest) {
  return hasCareLinkOpsSession(request)
}

function isCareLinkOpsProtectedPath(pathname: string) {
  return (
    pathname.startsWith('/carelink-ops') ||
    pathname.startsWith('/carelink/ops') ||
    pathname.startsWith('/api/carelink/ops') ||
    pathname.startsWith('/api/carelink/admin')
  )
}

function isCareLinkMobilePublicPath(pathname: string) {
  return (
    pathname === '/carelink/login' ||
    pathname.startsWith('/carelink/login/') ||
    pathname === '/carelink/mobile-login' ||
    pathname.startsWith('/carelink/mobile-login/') ||
    pathname === '/api/carelink/login' ||
    pathname.startsWith('/api/carelink/login/') ||
    pathname === '/api/carelink/mobile-login' ||
    pathname.startsWith('/api/carelink/mobile-login/') ||
    pathname === '/api/carelink/auth' ||
    pathname.startsWith('/api/carelink/auth/')
  )
}

function isCareLinkMobileProtectedPath(pathname: string) {
  return (
    pathname.startsWith('/carelink') &&
    !pathname.startsWith('/carelink-ops') &&
    !pathname.startsWith('/carelink/ops') &&
    !isCareLinkMobilePublicPath(pathname)
  )
}

function redirectWithNext(request: NextRequest, pathname: string) {
  const url = new URL(pathname, request.url)
  url.searchParams.set('next', request.nextUrl.pathname + request.nextUrl.search)
  return NextResponse.redirect(url)
}

function buildCareLinkMobileLoginRequiredResponse(request: NextRequest) {
  return redirectWithNext(request, '/carelink/login')
}

export function proxy(request: NextRequest) {
  if (isCareLinkStaffHost(request.headers, request.nextUrl.hostname)) {
    const kind = careLinkStaffPathKind(request.nextUrl.pathname, request.nextUrl.searchParams.get('url') || '')
    if (kind === 'deny') return new NextResponse('CareLink — accès non disponible', { status: 404, headers: { 'Cache-Control': 'no-store' } })
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) && request.headers.get('origin') !== CARELINK_STAFF_ORIGIN) {
      return new NextResponse('CareLink — origine non autorisée', { status: 403, headers: { 'Cache-Control': 'no-store' } })
    }
    if (kind === 'root') return NextResponse.redirect(CARELINK_STAFF_ORIGIN + '/carelink/login', 303)
    if (kind === 'asset' || kind === 'trust') return NextResponse.next()
    const rate = consumeAngelCareGlobalBurstToken(request.nextUrl.pathname, request.method)
    if (!rate.allowed) return NextResponse.json({ ok: false, code: 'ANGELCARE_GLOBAL_BURST_SATURATED' }, { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': String(Math.max(1, Math.ceil(rate.retryAfterMs / 1000))) } })
    // Actual CareLink page/API guards resolve the signed-in agent and current access.
    // Avoid cookie-presence redirect loops (the canonical cookie is angelcare_ops_session).
    const response = NextResponse.next()
    response.headers.set('Cache-Control', 'private, no-store')
    response.headers.set('X-Robots-Tag', 'noindex, nofollow')
    response.headers.set('Referrer-Policy', 'same-origin')
    return response
  }
  // Preserve the former proxy behavior on all other origins.
  const path = request.nextUrl.pathname
  if (!['/carelink', '/carelink-ops', '/api/carelink', '/api/connect'].some(root => path === root || path.startsWith(root + '/'))) return NextResponse.next()

  const angelcareBurst =
    consumeAngelCareGlobalBurstToken(
      request.nextUrl.pathname,
      request.method,
    )

  if (!angelcareBurst.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Request burst capacity is temporarily saturated.',
        code: 'ANGELCARE_GLOBAL_BURST_SATURATED',
        retryAfterMs: angelcareBurst.retryAfterMs,
      },
      {
        status: 429,
        headers: {
          'cache-control': 'no-store',
          'retry-after': String(
            Math.max(
              1,
              Math.ceil(angelcareBurst.retryAfterMs / 1_000),
            ),
          ),
          'x-angelcare-burst-shield': 'active',
        },
      },
    )
  }

  const pathname = request.nextUrl.pathname

  if (isCareLinkOpsProtectedPath(pathname)) {
    if (!isCareLinkOpsAuthorizedActor(request)) {
      return redirectWithNext(request, '/login')
    }

    return NextResponse.next()
  }

  if (isCareLinkMobilePublicPath(pathname)) {
    if (
      (pathname === '/carelink/login' ||
        pathname.startsWith('/carelink/login/') ||
        pathname === '/carelink/mobile-login' ||
        pathname.startsWith('/carelink/mobile-login/')) &&
      hasCareLinkMobileSession(request)
    ) {
      return NextResponse.redirect(new URL('/carelink', request.url))
    }

    return NextResponse.next()
  }

  if (isCareLinkMobileProtectedPath(pathname)) {
    if (!hasCareLinkMobileSession(request)) {
      return buildCareLinkMobileLoginRequiredResponse(request)
    }

    return NextResponse.next()
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    '/:path*',
  ],
}

