import { NextResponse, NextRequest, type NextFetchEvent } from 'next/server'
import { isXrayOriginDocumentR14, recordXrayOriginR14 } from '@/angelcare-marketplace/store-xray/origin-r14'
import { refreshCustomerSession } from '@/angelcare-marketplace/customer-commerce/customer-session-proxy'
import { refreshJobkixSession } from '@/angelcare-marketplace/jobkix/session-proxy'
import { withoutJobkixPresentation } from '@/angelcare-marketplace/jobkix/presentation-context'
import { MARKETPLACE_LOCALE_HEADER, marketplaceLocaleFromPath } from '@/angelcare-marketplace/seo-public-r6/locale'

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

export async function proxy(request: NextRequest, event?: NextFetchEvent) {
  const pathname = request.nextUrl.pathname
  if(event&&isXrayOriginDocumentR14(request,pathname))event.waitUntil(recordXrayOriginR14(request).catch(error=>console.warn('[X-Ray R14] Origin collection failed',error instanceof Error?error.message:'unavailable')))
  const marketplaceLocale = marketplaceLocaleFromPath(pathname)
  const untrustedLocaleHint = request.headers.has(MARKETPLACE_LOCALE_HEADER)
  const untrustedJobkixHints = request.headers.has('x-jobkix-path') || request.headers.has('x-jobkix-locale')
  // Derive the locale strictly from the routed path; remove caller-supplied headers.
  // Preserve the original request/cookies/body for routes with no SEO header work.
  const forwardedHeaders = (marketplaceLocale || untrustedLocaleHint || untrustedJobkixHints)
    ? withoutJobkixPresentation(request.headers)
    : null
  if (forwardedHeaders) {
    forwardedHeaders.delete(MARKETPLACE_LOCALE_HEADER)
    if (marketplaceLocale) forwardedHeaders.set(MARKETPLACE_LOCALE_HEADER, marketplaceLocale)
  }
  const forwardedRequest = forwardedHeaders ? new NextRequest(request, { headers: forwardedHeaders }) : request
  if (/^\/jobkix(?:\/|$)/.test(pathname) || /^\/api\/jobkix(?:\/|$)/.test(pathname)) return refreshJobkixSession(forwardedRequest)
  const forward = () => forwardedHeaders ? NextResponse.next({ request: { headers: forwardedHeaders } }) : NextResponse.next()
  if (/^\/angelcare-marketplace\/(fr|en|ar)\/(account|auth|family)(?:\/|$)/.test(pathname) || pathname.startsWith('/angelcare-marketplace/family/')) return refreshCustomerSession(forwardedRequest)

  // Hint sanitation also covers public documents. Legacy session prechecks
  // retain the exact route-prefix perimeter of their original matchers.
  if (!/^\/(?:carelink(?:-ops)?|api\/carelink|api\/connect)(?:\/|$)/.test(pathname)) return forward()

  if (isCareLinkOpsProtectedPath(pathname)) {
    if (!isCareLinkOpsAuthorizedActor(request)) {
      return redirectWithNext(request, '/login')
    }

    return forward()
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

    return forward()
  }

  if (isCareLinkMobileProtectedPath(pathname)) {
    if (!hasCareLinkMobileSession(request)) {
      return buildCareLinkMobileLoginRequiredResponse(request)
    }

    return forward()
  }

  return forward()
}

export const config = {
  matcher: [
    // Root documents outside JOBKIX must never inherit caller-supplied hints.
    '/((?!_next/static/|_next/image$).*)',
    '/jobkix/:path*',
    '/api/jobkix/:path*',
    '/angelcare-marketplace/:locale/account/:path*',
    '/angelcare-marketplace/:locale/auth/:path*',
    '/angelcare-marketplace/:locale/family/:path*',
    '/angelcare-marketplace/family/:path*',
    '/carelink/:path*',
    '/carelink-ops/:path*',
    '/api/carelink/:path*',
    '/api/connect/:path*',
  ],
}
