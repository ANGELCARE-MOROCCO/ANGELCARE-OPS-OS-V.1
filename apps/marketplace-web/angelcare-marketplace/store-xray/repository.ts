import {publicRouteR18} from './unified-policy-r18'
import { createHash } from 'node:crypto'
import { countryForHeaders, requestIp as trustedRequestIp } from '../visitor-country/lookup'
import { createServiceClient } from '@/lib/supabase/server'
import type { MarketplaceRequestContext } from '../domain/types'
import { MarketplaceError } from '../server/errors'
import { getCustomerContext } from '../customer-commerce/customer-auth'
import { trackingAllowedOnPath } from '@/components/compliance/consent-policy'
import type {
  XrayAlert,
  XrayDeviceContext,
  XrayFeedItem,
  XrayFunnelStage,
  XrayIntent,
  XrayNetworkContext,
  XrayRouteInsight,
  XraySession,
  XraySummary,
  XrayTimelineEvent,
  XrayTrafficContext,
  XrayTransition,
  XrayVisitorProfile,
  XrayHistoricalFilters,
  XrayHistoricalSummary,
  XrayHealthR13,
} from './types'

type Row = Record<string, unknown>
type DbError = { code?: string; message?: string } | null

const text = (value: unknown) => (typeof value === 'string' ? value : '')
const num = (value: unknown) => (Number.isFinite(Number(value)) ? Number(value) : 0)
const object = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
const array = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
const missing = (error: DbError) => error?.code === '42P01' || error?.code === 'PGRST205'

const countryNames: Record<string, string> = {
  MA: 'Maroc', FR: 'France', ES: 'Espagne', BE: 'Belgique', PT: 'Portugal',
  IT: 'Italie', DE: 'Allemagne', GB: 'Royaume-Uni', NL: 'Pays-Bas', CH: 'Suisse',
  US: 'États-Unis', CA: 'Canada', QA: 'Qatar', AE: 'Émirats arabes unis', SA: 'Arabie saoudite',
  DZ: 'Algérie', TN: 'Tunisie', EG: 'Égypte', SN: 'Sénégal', CI: 'Côte d’Ivoire',
}

function fail(operation: string, error: DbError): never {
  throw new MarketplaceError(
    missing(error) ? 'CONFIGURATION_ERROR' : 'INTERNAL_ERROR',
    missing(error)
      ? 'Live Experience telemetry authority is unavailable.'
      : `Impossible de ${operation}.`,
    { cause: error || undefined, retryable: true },
  )
}

function header(request: Request, names: string[]) {
  for (const name of names) {
    const value = request.headers.get(name)
    if (value) return value.trim()
  }
  return ''
}

function requestIp(request: Request) {
  return trustedRequestIp(request.headers) || ''
}

function parseCoordinate(value: string, axis: 'latitude' | 'longitude') {
  const input = value.trim()
  if (!input || !/^[+-]?(?:\d{1,3})(?:\.\d{1,12})?$/.test(input)) return null
  const parsed = Number(input)
  if (!Number.isFinite(parsed) || Math.abs(parsed) > (axis === 'latitude' ? 90 : 180)) return null
  return parsed
}

async function requestNetwork(request: Request): Promise<XrayNetworkContext> {
  const ip = requestIp(request)
  const { code: countryCode } = await countryForHeaders(request.headers)
  const cityRaw = header(request, ['x-vercel-ip-city', 'x-city', 'x-geo-city', 'cf-ipcity'])
  const regionRaw = header(request, ['x-vercel-ip-country-region', 'x-region', 'x-geo-region', 'cf-region'])
  const rawLatitude = parseCoordinate(header(request, ['x-vercel-ip-latitude', 'x-geo-latitude', 'cf-iplatitude']), 'latitude')
  const rawLongitude = parseCoordinate(header(request, ['x-vercel-ip-longitude', 'x-geo-longitude', 'cf-iplongitude']), 'longitude')
  const validPair = rawLatitude !== null && rawLongitude !== null && !(rawLatitude === 0 && rawLongitude === 0)
  const latitude = validPair ? rawLatitude : null
  const longitude = validPair ? rawLongitude : null
  const timezone = header(request, ['x-vercel-ip-timezone', 'x-geo-timezone', 'cf-timezone']) || null
  const asn = header(request, ['x-asn', 'x-geo-asn', 'cf-asn']) || null
  const networkOrganization = header(request, ['x-network-organization', 'x-geo-organization', 'cf-organization']) || null
  const edge = header(request, ['cf-ray', 'x-request-id']) || null
  const hash = ip ? createHash('sha256').update(`angelcare:xray:${ip}`).digest('hex') : null
  const decode = (value: string) => {
    try { return decodeURIComponent(value.replace(/\+/g, ' ')) } catch { return value }
  }
  return {
    ip: ip || null,
    ipHash: hash,
    countryCode,
    country: countryCode ? countryNames[countryCode] || countryCode : null,
    region: regionRaw ? decode(regionRaw) : null,
    city: cityRaw ? decode(cityRaw) : null,
    latitude,
    longitude,
    timezone,
    asn,
    networkOrganization,
    edge,
    forwarded: Boolean(request.headers.get('x-forwarded-for')),
  }
}

function clientDevice(input: Record<string, unknown>, userAgent: string): XrayDeviceContext {
  const viewport = object(input.viewport)
  const screen = object(input.screen)
  const uaData = object(input.uaData)
  const brands = array(uaData.brands)
    .map((x) => object(x))
    .filter((x) => text(x.brand) && !/not.?a.?brand/i.test(text(x.brand)))
  const primaryBrand = brands[0] || {}
  const browserFromUa = /edg\//i.test(userAgent) ? 'Edge'
    : /opr\//i.test(userAgent) ? 'Opera'
      : /firefox\//i.test(userAgent) ? 'Firefox'
        : /chrome\//i.test(userAgent) ? 'Chrome'
          : /safari\//i.test(userAgent) ? 'Safari' : 'Unknown'
  const versionMatch = userAgent.match(/(?:Edg|OPR|Firefox|Chrome|Version)\/([0-9.]+)/i)
  const os = /iphone|ipad|ios/i.test(userAgent) ? 'iOS'
    : /android/i.test(userAgent) ? 'Android'
      : /windows/i.test(userAgent) ? 'Windows'
        : /mac os|macintosh/i.test(userAgent) ? 'macOS'
          : /linux/i.test(userAgent) ? 'Linux' : text(input.platform) || 'Unknown'
  return {
    class: text(input.deviceClass) || 'unknown',
    platform: text(uaData.platform) || text(input.platform) || 'Unknown',
    browser: text(primaryBrand.brand) || browserFromUa,
    browserVersion: text(primaryBrand.version) || versionMatch?.[1] || '',
    os,
    model: text(uaData.model) || '',
    language: text(input.language) || '',
    timezone: text(input.timezone) || '',
    screen: `${num(screen.width)}×${num(screen.height)}`,
    viewport: `${num(viewport.width)}×${num(viewport.height)}`,
    dpr: num(input.dpr) || 1,
    touch: Boolean(input.touch),
    connection: text(input.connection) || 'unknown',
    memoryGb: input.memoryGb == null ? null : num(input.memoryGb),
    cores: input.cores == null ? null : num(input.cores),
  }
}

function safeMetadata(value: unknown) {
  const metadata = object(value)
  const serialized = JSON.stringify(metadata)
  if (serialized.length > 20000) throw new MarketplaceError('VALIDATION_ERROR', 'Telemetry metadata too large.')
  return metadata
}

export async function recordXrayBatch(input: Record<string, unknown>, request: Request) {
  const sessionKey = text(input.sessionKey).slice(0, 160)
  const visitorKey = text(input.visitorKey).slice(0, 160)
  const events = array(input.events).map((item) => object(item))
  if (events.length > 50) throw new MarketplaceError('VALIDATION_ERROR', 'Maximum 50 events per batch.')
  if (!sessionKey || !visitorKey || !events.length) throw new MarketplaceError('VALIDATION_ERROR', 'Telemetry batch is incomplete.')
  const db = await createServiceClient()
  const since = new Date(Date.now() - 60_000).toISOString()
  const { count, error: countError } = await db
    .from('angelcare_marketplace_live_experience_interactions')
    .select('id', { count: 'exact', head: true })
    .eq('session_key', sessionKey)
    .like('event_type', 'xray_%')
    .gte('created_at', since)
  if (countError && !missing(countError)) fail('contrôler le débit X-Ray', countError)
  if ((count || 0) >= 600) throw new MarketplaceError('RATE_LIMITED', 'Telemetry rate limit reached.')

  const network = await requestNetwork(request)
  const userAgent = text(request.headers.get('user-agent')).slice(0, 500)
  const customer = await getCustomerContext().catch(() => null)
  const now = new Date().toISOString()
  const rows = events.flatMap((event,batchIndex) => {
    const pathname=text(event.pathname).split('?')[0].slice(0,500)||'/'
    const route=publicRouteR18(pathname)
    if(!route||route.world==='kidflix')return []
    const eventId = text(event.id).slice(0, 160)
    if (!eventId) return []
    // Deterministic UUID: a retry of the same session/event has the same primary key.
    const hex = createHash('sha256').update(JSON.stringify([sessionKey,eventId])).digest('hex').slice(0,32)
    const id = hex.slice(0,8)+'-'+hex.slice(8,12)+'-'+hex.slice(12,16)+'-'+hex.slice(16,20)+'-'+hex.slice(20,32)
    const kind = text(event.kind).replace(/[^a-z0-9_]/gi, '_').toLowerCase().slice(0, 48) || 'event'
    let payload: Record<string,unknown>
    try { payload = safeMetadata(event.metadata) } catch (error) {
      if (error instanceof MarketplaceError && error.code==='VALIDATION_ERROR') return []
      throw error
    }
    const device = clientDevice(object(payload.device), userAgent)
    return [{
      id,
      campaign_id: null,
      event_type: `xray_${kind}`,
      session_key: sessionKey,
      customer_account_id: customer?.account.id || null,
      pathname,
      locale: ['fr', 'en', 'ar'].includes(text(event.locale)) ? text(event.locale) : 'fr',
      device_class: device.class.slice(0, 30),
      metadata: {
        ...payload,
        xray: true,
        world:route.world,category:route.category,hostname:new URL(request.url).hostname,
        visitorKey,
        eventId: text(event.id).slice(0, 160),
        clientAt: text(event.at).slice(0, 80),
        batchIndex,
        network,
        device,
      },
      ip_hash: network.ipHash,
      user_agent: userAgent,
      created_at: now,
    }]
  })
  if (!rows.length) return { recorded: 0, acknowledged: events.length, rejected:events.length }
  const { error } = await db.from('angelcare_marketplace_live_experience_interactions').upsert(rows, {onConflict:'id',ignoreDuplicates:true})
  if (error) fail('enregistrer la télémétrie X-Ray', error)
  return { recorded: rows.length, acknowledged: events.length, rejected:events.length-rows.length }
}

function eventIntent(pathname: string, metadata: Record<string, unknown>): XrayIntent {
  const explicit = text(metadata.intent)
  if (explicit) return explicit as XrayIntent
  const businessEvent = text(metadata.businessEvent).toLowerCase()
  if (/order|paid|purchase/.test(businessEvent)) return 'order'
  if (/checkout/.test(businessEvent)) return 'checkout'
  if (/cart|basket/.test(businessEvent)) return 'cart'
  if (/booking|slot|availability/.test(businessEvent)) return 'booking'
  if (/demo/.test(businessEvent)) return 'demo'
  if (/quote/.test(businessEvent)) return 'quote'
  if (/contact|inquiry/.test(businessEvent)) return 'contact'
  const value = `${pathname} ${text(metadata.href)} ${text(metadata.label)} ${text(metadata.apiPath)}`.toLowerCase()
  if (/checkout|paiement/.test(value)) return 'checkout'
  if (/panier|cart|basket/.test(value)) return 'cart'
  if (/booking|réserv|reserve|rendez|slot|calendar/.test(value)) return 'booking'
  if (/sanila.*demo|demonstration|démo|demo/.test(value)) return 'demo'
  if (/quote|devis/.test(value)) return 'quote'
  if (/contact/.test(value)) return 'contact'
  if (/search|recherch/.test(value)) return 'search'
  if (/academy|course|formation/.test(value)) return 'course'
  if (/service/.test(value)) return 'service'
  if (/product|produit|catalog/.test(value)) return 'product'
  return 'browse'
}

function eventLabel(kind: string, pathname: string, metadata: Record<string, unknown>) {
  const explicit = text(metadata.label)
  if (explicit) return explicit.slice(0, 180)
  const businessEvent = text(metadata.businessEvent)
  const map: Record<string, string> = {
    page_view: `Ouverture ${pathname}`,
    session_start: `Entrée ${pathname}`,
    heartbeat: `Actif sur ${pathname}`,
    click: `Interaction sur ${pathname}`,
    rage_click: `Rage click détecté`,
    dead_click: `Clic sans navigation détecté`,
    form_start: `Formulaire commencé`,
    form_step: `Étape formulaire ${text(metadata.step) || 'progressée'}`,
    form_invalid: `Validation formulaire bloquée`,
    form_submit: `Formulaire envoyé`,
    scroll: `Lecture ${num(metadata.depth)}%`,
    search: `Recherche ${text(metadata.query)}`,
    search_result: `Résultats recherche ${text(metadata.query)}`,
    api_call: `API ${text(metadata.method)} ${text(metadata.apiPath)}`,
    business_event: businessEvent ? `Business · ${businessEvent}` : 'Événement business',
    resource_error: `Ressource frontend en échec`,
    performance: `Performance mesurée`,
    web_vital: `Web Vital ${text(metadata.metric)}`,
    error: `Erreur navigateur`,
    online: 'Connexion rétablie',
    offline: 'Connexion perdue',
    exit: `Sortie ${pathname}`,
  }
  return map[kind] || kind
}

function defaultDevice(): XrayDeviceContext {
  return { class: 'unknown', platform: 'Unknown', browser: 'Unknown', browserVersion: '', os: 'Unknown', model: '', language: '', timezone: '', screen: '0×0', viewport: '0×0', dpr: 1, touch: false, connection: 'unknown', memoryGb: null, cores: null }
}
function defaultNetwork(): XrayNetworkContext {
  return { ip: null, ipHash: null, countryCode: null, country: null, region: null, city: null, latitude: null, longitude: null, timezone: null, asn: null, networkOrganization: null, edge: null, forwarded: false }
}
function defaultTraffic(): XrayTrafficContext {
  return { source: 'Direct', medium: '', campaign: '', content: '', term: '', referrer: '', referrerDomain: '', landingPage: '', clickIds: {} }
}

function trafficFrom(value: unknown): XrayTrafficContext {
  const raw = object(value)
  return {
    ...defaultTraffic(),
    source: text(raw.source) || 'Direct',
    medium: text(raw.medium),
    campaign: text(raw.campaign),
    content: text(raw.content),
    term: text(raw.term),
    referrer: text(raw.referrer),
    referrerDomain: text(raw.referrerDomain),
    landingPage: text(raw.landingPage),
    clickIds: Object.fromEntries(Object.entries(object(raw.clickIds)).map(([key, val]) => [key, text(val)]).filter(([, val]) => Boolean(val))),
  }
}

function tally(values: string[]) {
  const map = new Map<string, number>()
  for (const value of values.filter(Boolean)) map.set(value, (map.get(value) || 0) + 1)
  return [...map.entries()].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count)
}

function safeNumberFromResult(metadata: Record<string, unknown>) {
  const result = object(metadata.safeResult)
  for (const key of ['amount', 'total', 'totalAmount', 'grandTotal', 'orderTotal', 'price']) {
    const value = num(result[key])
    if (value > 0 && value < 10_000_000) return value
  }
  return 0
}

function safeCurrencyFromResult(metadata: Record<string, unknown>) {
  const result = object(metadata.safeResult)
  const value = text(result.currency).toUpperCase()
  return /^[A-Z]{3}$/.test(value) ? value : ''
}

function scoreSession(input: {
  intent: string
  pageViews: number
  clicks: number
  maxScroll: number
  durationSeconds: number
  formsStarted: number
  formsSubmitted: number
  searches: number
  errors: number
  apiFailures: number
  resourceErrors: number
  rageClicks: number
  deadClicks: number
  formInvalid: number
  businessEvents: string[]
  maxInpMs: number
  lcpMs: number
}) {
  const intentBase: Record<string, number> = { browse: 10, search: 22, product: 32, service: 38, course: 38, contact: 52, cart: 60, booking: 70, quote: 72, demo: 75, checkout: 82, order: 100 }
  const intentReasons: string[] = []
  let intent = intentBase[input.intent] || 10
  if (input.businessEvents.some((x) => /order\.paid|checkout\.completed|booking\.confirmed/.test(x))) { intent = 100; intentReasons.push('conversion confirmée') }
  if (input.businessEvents.some((x) => /checkout\.started/.test(x))) { intent = Math.max(intent, 85); intentReasons.push('checkout démarré') }
  if (input.businessEvents.some((x) => /booking\.started|slot\.selected/.test(x))) { intent = Math.max(intent, 78); intentReasons.push('réservation engagée') }
  if (input.pageViews >= 5) { intent += 4; intentReasons.push('navigation profonde') }
  if (input.durationSeconds >= 180) { intent += 4; intentReasons.push('session engagée') }

  const engagementReasons: string[] = []
  let engagement = Math.min(25, input.pageViews * 5) + Math.min(20, input.clicks * 2) + Math.min(20, input.maxScroll / 5) + Math.min(20, input.durationSeconds / 30) + Math.min(15, input.searches * 5 + input.formsStarted * 5)
  if (input.maxScroll >= 75) engagementReasons.push('lecture profonde')
  if (input.clicks >= 5) engagementReasons.push('interactions multiples')
  if (input.searches > 0) engagementReasons.push('recherche active')

  const technicalReasons: string[] = []
  let technical = 100 - input.errors * 20 - input.apiFailures * 16 - input.resourceErrors * 12
  if (input.maxInpMs > 500) { technical -= 12; technicalReasons.push('INP dégradé') }
  if (input.lcpMs > 4000) { technical -= 15; technicalReasons.push('LCP lent') }
  if (!technicalReasons.length && technical >= 90) technicalReasons.push('expérience technique saine')

  const frictionReasons: string[] = []
  let friction = input.errors * 18 + input.apiFailures * 15 + input.resourceErrors * 10 + input.rageClicks * 12 + input.deadClicks * 8 + input.formInvalid * 5
  if (input.rageClicks) frictionReasons.push('rage clicks')
  if (input.deadClicks) frictionReasons.push('clics sans effet')
  if (input.apiFailures) frictionReasons.push('échecs API')
  if (input.formInvalid) frictionReasons.push('validation formulaire')

  return {
    intent: { value: Math.max(0, Math.min(100, Math.round(intent))), reasons: intentReasons.slice(0, 5) },
    engagement: { value: Math.max(0, Math.min(100, Math.round(engagement))), reasons: engagementReasons.slice(0, 5) },
    technical: { value: Math.max(0, Math.min(100, Math.round(technical))), reasons: technicalReasons.slice(0, 5) },
    friction: { value: Math.max(0, Math.min(100, Math.round(friction))), reasons: frictionReasons.slice(0, 5) },
  }
}

function rowsToSessions(rows: Row[], now = Date.now()): XraySession[] {
  const groups = new Map<string, Row[]>()
  for (const row of rows) {
    const key = text(row.session_key)
    if (!key) continue
    const existing = groups.get(key) || []
    existing.push(row)
    groups.set(key, existing)
  }
  const sessions: XraySession[] = []
  for (const [sessionKey, values] of groups.entries()) {
    const ordered = [...values].sort((a,b)=>Date.parse(text(a.created_at))-Date.parse(text(b.created_at)) || num(object(a.metadata).batchIndex)-num(object(b.metadata).batchIndex) || text(a.id).localeCompare(text(b.id)))
    const first = ordered[0]
    const latest = ordered[ordered.length - 1]
    if (!first || !latest) continue
    const latestMeta = object(latest.metadata)
    const firstMeta = object(first.metadata)
    const network = { ...defaultNetwork(), ...object(latestMeta.network) } as XrayNetworkContext
    const device = { ...defaultDevice(), ...object(latestMeta.device) } as XrayDeviceContext
    const traffic = trafficFrom(firstMeta.traffic)
    const firstTouch = Object.keys(object(firstMeta.firstTouch)).length ? trafficFrom(firstMeta.firstTouch) : null
    const lastTouch = Object.keys(object(latestMeta.lastTouch)).length ? trafficFrom(latestMeta.lastTouch) : null
    const pageRows = ordered.filter((row) => ['xray_page_view', 'xray_session_start'].includes(text(row.event_type)))
    const pages = pageRows.map((row) => text(row.pathname)).filter(Boolean)
    const created = new Date(text(first.created_at)).getTime()
    const last = new Date(text(latest.created_at)).getTime()
    const kinds = ordered.map((row) => text(row.event_type).replace(/^xray_/, ''))
    const maxScroll = Math.max(0, ...ordered.map((row) => num(object(row.metadata).depth)))
    const businessEvents = ordered.map((row) => text(object(row.metadata).businessEvent)).filter(Boolean)
    const apiRows = ordered.filter((row) => text(row.event_type) === 'xray_api_call')
    const apiDurations = apiRows.map((row) => num(object(row.metadata).durationMs)).filter((x) => x >= 0)
    const webVitalRows = ordered.filter((row) => text(row.event_type) === 'xray_web_vital')
    const maxInpMs = Math.max(0, ...ordered.map((row) => num(object(row.metadata).inpMs)), ...webVitalRows.filter((row) => text(object(row.metadata).metric).toUpperCase() === 'INP').map((row) => num(object(row.metadata).value)))
    const longTaskMs = Math.max(0, ...ordered.map((row) => num(object(row.metadata).longTaskMs)), webVitalRows.filter((row) => text(object(row.metadata).metric).toUpperCase() === 'LONGTASK').reduce((sum, row) => sum + num(object(row.metadata).value), 0))
    const perfRows = ordered.filter((row) => text(row.event_type) === 'xray_performance')
    const lcpMs = Math.max(0, ...perfRows.map((row) => num(object(row.metadata).lcpMs)), ...ordered.map((row) => num(object(row.metadata).lcpMs)))
    const revenueEvents = ordered.filter((row) => /order\.paid|checkout\.completed/.test(text(object(row.metadata).businessEvent)))
    const revenue = revenueEvents.reduce((sum, row) => sum + safeNumberFromResult(object(row.metadata)), 0)
    const currency = revenueEvents.map((row) => safeCurrencyFromResult(object(row.metadata))).find(Boolean) || null
    const pathway: XrayTimelineEvent[] = ordered.slice(-120).reverse().map((row) => {
      const metadata = object(row.metadata)
      const kind = text(row.event_type).replace(/^xray_/, '')
      const pathname = text(row.pathname)
      return {
        id: text(row.id), kind, at: text(row.created_at), pathname,
        title: text(metadata.title), label: eventLabel(kind, pathname, metadata),
        intent: eventIntent(pathname, metadata), metadata,
      }
    })
    const intent = eventIntent(text(latest.pathname), latestMeta)
    const stats = {
      intent,
      pageViews: pageRows.length,
      clicks: kinds.filter((x) => x === 'click').length,
      maxScroll,
      durationSeconds: Math.max(0, Math.round((last - created) / 1000)),
      formsStarted: kinds.filter((x) => x === 'form_start').length,
      formsSubmitted: kinds.filter((x) => x === 'form_submit').length,
      searches: kinds.filter((x) => x === 'search' || x === 'search_result').length,
      errors: kinds.filter((x) => x === 'error').length,
      apiFailures: apiRows.filter((row) => num(object(row.metadata).status) >= 400 || object(row.metadata).ok === false).length,
      resourceErrors: kinds.filter((x) => x === 'resource_error').length,
      rageClicks: kinds.filter((x) => x === 'rage_click').length,
      deadClicks: kinds.filter((x) => x === 'dead_click').length,
      formInvalid: kinds.filter((x) => x === 'form_invalid').length,
      businessEvents,
      maxInpMs,
      lcpMs,
    }
    sessions.push({
      sessionKey,
      visitorKey: text(latestMeta.visitorKey),
      customerAccountId: text(latest.customer_account_id) || null,
      known: Boolean(latest.customer_account_id),
      firstSeen: text(first.created_at), lastSeen: text(latest.created_at),
      active: now - last <= 90_000 && text(latest.event_type) !== 'xray_exit',
      durationSeconds: stats.durationSeconds,
      currentPage: text(latest.pathname),
      previousPage: pages.length > 1 ? pages[pages.length - 2] || null : null,
      landingPage: traffic.landingPage || pages[0] || text(first.pathname),
      pageViews: pageRows.length,
      uniquePages: new Set(pages).size,
      events: ordered.length,
      maxScroll,
      errors: stats.errors,
      apiFailures: stats.apiFailures,
      resourceErrors: stats.resourceErrors,
      rageClicks: stats.rageClicks,
      deadClicks: stats.deadClicks,
      formsStarted: stats.formsStarted,
      formSteps: kinds.filter((x) => x === 'form_step').length,
      formInvalid: stats.formInvalid,
      formsSubmitted: stats.formsSubmitted,
      clicks: stats.clicks,
      searches: stats.searches,
      businessEvents: businessEvents.length,
      orders: businessEvents.filter((x) => /order\.created|order\.paid/.test(x)).length,
      bookingsConfirmed: businessEvents.filter((x) => /booking\.confirmed/.test(x)).length,
      checkoutsCompleted: businessEvents.filter((x) => /checkout\.completed/.test(x)).length,
      demoSubmissions: businessEvents.filter((x) => /demo\.submitted/.test(x)).length,
      revenue,
      currency,
      avgApiMs: apiDurations.length ? Math.round(apiDurations.reduce((a, b) => a + b, 0) / apiDurations.length) : 0,
      maxInpMs: Math.round(maxInpMs),
      longTaskMs: Math.round(longTaskMs),
      intent,
      scores: scoreSession(stats),
      network,
      device,
      traffic,
      firstTouch,
      lastTouch,
      pathway,
    })
  }
  return sessions.sort((a, b) => new Date(b.lastSeen).getTime() - new Date(a.lastSeen).getTime())
}

function buildVisitorProfiles(sessions: XraySession[]) {
  const groups = new Map<string, XraySession[]>()
  for (const session of sessions) {
    if (!session.visitorKey) continue
    const current = groups.get(session.visitorKey) || []
    current.push(session)
    groups.set(session.visitorKey, current)
  }
  return [...groups.entries()].map(([visitorKey, values]): XrayVisitorProfile => {
    const ordered = [...values].sort((a, b) => new Date(a.firstSeen).getTime() - new Date(b.firstSeen).getTime())
    const last = ordered[ordered.length - 1]
    return {
      visitorKey,
      customerAccountId: values.map((x) => x.customerAccountId).find(Boolean) || null,
      known: values.some((x) => x.known),
      firstSeen: ordered[0]?.firstSeen || '',
      lastSeen: last?.lastSeen || '',
      sessions: values.length,
      activeNow: values.some((x) => x.active),
      pageViews: values.reduce((sum, x) => sum + x.pageViews, 0),
      clicks: values.reduce((sum, x) => sum + x.clicks, 0),
      searches: values.reduce((sum, x) => sum + x.searches, 0),
      businessEvents: values.reduce((sum, x) => sum + x.businessEvents, 0),
      conversions: values.reduce((sum, x) => sum + x.orders + x.bookingsConfirmed + x.demoSubmissions, 0),
      revenue: values.reduce((sum, x) => sum + x.revenue, 0),
      currency: values.map((x) => x.currency).find(Boolean) || null,
      countries: tally(values.map((x) => x.network.countryCode || '??')),
      devices: tally(values.map((x) => x.device.class)),
      sources: tally(values.map((x) => x.traffic.source)),
      intents: tally(values.map((x) => x.intent)),
      recentSessions: [...values].sort((a, b) => new Date(b.lastSeen).getTime() - new Date(a.lastSeen).getTime()).slice(0, 20),
    }
  }).sort((a, b) => new Date(b.lastSeen).getTime() - new Date(a.lastSeen).getTime())
}

function buildRouteInsights(sessions: XraySession[]): XrayRouteInsight[] {
  const map = new Map<string, XraySession[]>()
  for (const session of sessions) {
    const routes = new Set([...session.pathway].filter((event) => ['page_view', 'session_start'].includes(event.kind)).map((event) => event.pathname))
    for (const route of routes) {
      if (!route) continue
      const values = map.get(route) || []
      values.push(session)
      map.set(route, values)
    }
  }
  return [...map.entries()].map(([route, values]) => {
    const events = values.flatMap((x) => x.pathway.filter((event) => event.pathname === route))
    const lcp = events.map((event) => num(event.metadata.lcpMs || object(event.metadata.navigation).lcpMs)).filter((x) => x > 0)
    return {
      route,
      sessions: values.length,
      active: values.filter((x) => x.active && x.currentPage === route).length,
      pageViews: events.filter((x) => ['page_view', 'session_start'].includes(x.kind)).length,
      clicks: events.filter((x) => x.kind === 'click').length,
      avgDurationSeconds: values.length ? Math.round(values.reduce((sum, x) => sum + x.durationSeconds, 0) / values.length) : 0,
      avgScroll: values.length ? Math.round(values.reduce((sum, x) => sum + x.maxScroll, 0) / values.length) : 0,
      errors: events.filter((x) => ['error', 'resource_error'].includes(x.kind)).length,
      apiFailures: events.filter((x) => x.kind === 'api_call' && (num(x.metadata.status) >= 400 || x.metadata.ok === false)).length,
      avgLcpMs: lcp.length ? Math.round(lcp.reduce((a, b) => a + b, 0) / lcp.length) : 0,
      exits: values.filter((x) => x.currentPage === route && !x.active).length,
      conversions: values.filter((x) => x.orders + x.bookingsConfirmed + x.demoSubmissions > 0).length,
    }
  }).sort((a, b) => b.sessions - a.sessions).slice(0, 120)
}

function buildTransitions(sessions: XraySession[]): XrayTransition[] {
  const map = new Map<string, number>()
  for (const session of sessions) {
    const routes = [...session.pathway].reverse().filter((event) => ['page_view', 'session_start'].includes(event.kind)).map((event) => event.pathname)
    for (let index = 0; index < routes.length - 1; index += 1) {
      const from = routes[index] || ''
      const to = routes[index + 1] || ''
      if (!from || !to || from === to) continue
      const key = `${from}\u0000${to}`
      map.set(key, (map.get(key) || 0) + 1)
    }
  }
  return [...map.entries()].map(([key, count]) => {
    const [from = '', to = ''] = key.split('\u0000')
    return { from, to, count }
  }).sort((a, b) => b.count - a.count).slice(0, 80)
}

function funnel(labelStages: Array<[string, string, (session: XraySession) => boolean]>, sessions: XraySession[]): XrayFunnelStage[] {
  const base = Math.max(1, sessions.length)
  return labelStages.map(([key, label, predicate]) => {
    const count = sessions.filter(predicate).length
    return { key, label, sessions: count, rate: Math.round((count / base) * 1000) / 10 }
  })
}

function hasBusiness(session: XraySession, pattern: RegExp) {
  return session.pathway.some((event) => pattern.test(text(event.metadata.businessEvent)))
}

function buildAlerts(sessions: XraySession[], routeInsights: XrayRouteInsight[]): XrayAlert[] {
  const alerts: XrayAlert[] = []
  const apiFailures = sessions.reduce((sum, s) => sum + s.apiFailures, 0)
  const errors = sessions.reduce((sum, s) => sum + s.errors + s.resourceErrors, 0)
  const rage = sessions.reduce((sum, s) => sum + s.rageClicks, 0)
  const checkouts = sessions.filter((s) => s.intent === 'checkout' || hasBusiness(s, /checkout\./)).length
  const checkoutCompleted = sessions.filter((s) => s.checkoutsCompleted > 0 || hasBusiness(s, /checkout\.completed/)).length
  if (apiFailures >= 3) alerts.push({ id: 'api-failures', level: apiFailures >= 10 ? 'critical' : 'warning', title: 'Échecs API observés', detail: `${apiFailures} appels API ont échoué dans la fenêtre.`, metric: 'apiFailures', value: apiFailures, workspaceHref: '/angelcare-marketplace/admin/operations/incidents' })
  if (errors >= 3) alerts.push({ id: 'client-errors', level: errors >= 10 ? 'critical' : 'warning', title: 'Friction technique frontend', detail: `${errors} erreurs navigateur ou ressources en échec.`, metric: 'errors', value: errors })
  if (rage >= 3) alerts.push({ id: 'rage-clicks', level: 'warning', title: 'Rage clicks', detail: `${rage} séquences de clics répétés détectées.`, metric: 'rageClicks', value: rage })
  if (checkouts >= 3 && checkoutCompleted === 0) alerts.push({ id: 'checkout-abandon', level: 'critical', title: 'Checkout sans conversion observée', detail: `${checkouts} sessions ont atteint le checkout sans confirmation détectée.`, metric: 'checkout', value: checkouts, workspaceHref: '/angelcare-marketplace/admin/orders' })
  const slow = routeInsights.filter((x) => x.avgLcpMs > 4000).slice(0, 3)
  for (const item of slow) alerts.push({ id: `slow-${item.route}`, level: 'warning', title: 'Route lente', detail: `${item.route} · LCP moyen ${item.avgLcpMs} ms.`, metric: 'lcp', value: item.avgLcpMs })
  if (!alerts.length) alerts.push({ id: 'healthy', level: 'success', title: 'Store X-Ray sain', detail: 'Aucun signal critique détecté dans la fenêtre.', metric: 'health', value: 1 })
  return alerts.slice(0, 12)
}

export async function getStoreXraySnapshot(_context: MarketplaceRequestContext, requestedMinutes = 30, country = ''): Promise<XraySummary> {
  const minutes = Math.max(5, Math.min(1440, Math.round(requestedMinutes || 30)))
  const db = await createServiceClient()
  const asOf = new Date().toISOString()
  const since = new Date(Date.parse(asOf) - minutes * 60_000).toISOString()
  // Fast overview only. Complete retained records are available through the R14 cursor ledger.
  const limit = 1000
  const rows: Row[] = []
  const healthResult = await db.rpc('angelcare_xray_health_r14', {p_minutes: minutes})
  const health = !healthResult.error && healthResult.data && typeof healthResult.data === 'object' ? healthResult.data as unknown as XrayHealthR13 : null
  const coverageError = health ? undefined : 'Diagnostic R14 indisponible : vérifier migration, RPC et connexion PostgreSQL.'
  let total: number | null = health?.eventsWindow ?? null
  // PostgREST may cap each response. Read stable pages and label partial samples.
  // Fair sampling prevents one high-frequency browser from consuming every dossier slot.
  const fair = await db.rpc('angelcare_xray_snapshot_fair_r17', {p_since:since,p_as_of:asOf,p_country:country})
  if (!fair.error && Array.isArray(fair.data)) rows.push(...fair.data as Row[])
  else if (fair.error && !['PGRST202','42883'].includes(fair.error.code || '')) fail('charger l’aperçu X-Ray R16',fair.error)
  if (country && (fair.error || !Array.isArray(fair.data))) throw new MarketplaceError('CONFIGURATION_ERROR','R17 country query unavailable.')
  while ((fair.error || !Array.isArray(fair.data)) && rows.length < limit) {
    const offset = rows.length
    const {data, error, count} = await db
      .from('angelcare_marketplace_live_experience_interactions')
      .select('id,event_type,session_key,customer_account_id,pathname,locale,device_class,metadata,ip_hash,user_agent,created_at', offset === 0 && !health ? {count:'exact'} : undefined)
      .like('event_type','xray_%').gte('created_at',since).lte('created_at',asOf)
      .order('created_at',{ascending:false}).order('id',{ascending:false})
      .range(offset, Math.min(limit, offset + 1000) - 1)
    if (error) fail('charger Live Store X-Ray', error)
    if (offset === 0 && !health) total = count
    const page = (data || []) as Row[]
    rows.push(...page)
    if (!page.length || (total !== null && rows.length >= total)) break
  }
  rows.sort((a,b)=>text(b.created_at).localeCompare(text(a.created_at)) || text(b.id).localeCompare(text(a.id)))
  const sessions = rowsToSessions(rows)
  const active = sessions.filter((s) => s.active)
  const visitorProfiles = buildVisitorProfiles(sessions)
  const routeInsights = buildRouteInsights(sessions)
  const transitions = buildTransitions(sessions)
  const feed: XrayFeedItem[] = rows.slice(0, 180).map((row) => {
    const metadata = object(row.metadata)
    const network = object(metadata.network)
    const kind = text(row.event_type).replace(/^xray_/, '')
    const pathname = text(row.pathname)
    return {
      id: text(row.id), at: text(row.created_at), sessionKey: text(row.session_key),
      countryCode: text(network.countryCode) || null, city: text(network.city) || null,
      deviceClass: text(row.device_class) || 'unknown', kind, pathname,
      label: eventLabel(kind, pathname, metadata), intent: eventIntent(pathname, metadata),
    }
  })
  const hasIntent = (session: XraySession, target: string) => session.intent === target || session.pathway.some((event) => event.intent === target)
  const lcpValues = sessions.flatMap((s) => s.pathway.map((event) => num(event.metadata.lcpMs || object(event.metadata.navigation).lcpMs))).filter((x) => x > 0)
  const inpValues = sessions.map((s) => s.maxInpMs).filter((x) => x > 0)
  const apiValues = sessions.map((s) => s.avgApiMs).filter((x) => x > 0)
  const businessCurrencies = sessions.map((s) => s.currency).filter((x): x is string => Boolean(x))
  const commerceFunnel = funnel([
    ['view', 'Produit / service consulté', (s) => ['product', 'service', 'course'].some((target) => hasIntent(s, target))],
    ['cart', 'Panier / intention', (s) => hasIntent(s, 'cart') || hasBusiness(s, /cart\.|basket\./)],
    ['checkout', 'Checkout démarré', (s) => hasIntent(s, 'checkout') || hasBusiness(s, /checkout\.started/)],
    ['converted', 'Conversion confirmée', (s) => s.orders > 0 || s.checkoutsCompleted > 0],
  ], sessions)
  const bookingFunnel = funnel([
    ['service', 'Service consulté', (s) => hasIntent(s, 'service')],
    ['booking', 'Réservation engagée', (s) => hasIntent(s, 'booking') || hasBusiness(s, /booking\.started|availability|slot/)],
    ['slot', 'Créneau / disponibilité', (s) => hasBusiness(s, /slot\.selected|availability\.selected|booking\.slot/)],
    ['confirmed', 'Réservation confirmée', (s) => s.bookingsConfirmed > 0 || hasBusiness(s, /booking\.confirmed/)],
  ], sessions)
  const sanilaFunnel = funnel([
    ['demo', 'Page démonstration', (s) => s.pathway.some((event) => /sanila.*demonstration|sanila.*demo/i.test(event.pathname))],
    ['form', 'Formulaire démarré', (s) => s.pathway.some((event) => event.kind === 'form_start' && /sanila/i.test(event.pathname))],
    ['steps', 'Progression formulaire', (s) => s.pathway.some((event) => event.kind === 'form_step' && /sanila/i.test(event.pathname))],
    ['submitted', 'Demande envoyée', (s) => s.demoSubmissions > 0 || hasBusiness(s, /demo\.submitted/)],
  ], sessions)
  const alerts = buildAlerts(sessions, routeInsights)
  return {
    generatedAt: asOf, windowMinutes: minutes, truncated: total === null || total > rows.length || sessions.length > 300,
    health, coverageError, observedEvents: rows.length,
    activeNow: active.length, sessions: sessions.length,
    known: sessions.filter((s) => s.known).length,
    anonymous: sessions.filter((s) => !s.known).length,
    countries: (!country && health?.countries?.length) ? health.countries.map(x=>({code:x.code,count:x.sessions})).filter(x=>x.count>0) : tally(sessions.map((s) => s.network.countryCode || '??')).map(({ key, count }) => ({ code: key, count })),
    devices: tally(active.map((s) => s.device.class)),
    sources: tally(sessions.map((s) => s.traffic.source)),
    campaigns: tally(sessions.map((s) => s.traffic.campaign).filter(Boolean)),
    intents: tally(sessions.map((s) => s.intent)),
    carts: sessions.filter((s) => hasIntent(s, 'cart')).length,
    checkouts: sessions.filter((s) => hasIntent(s, 'checkout')).length,
    bookings: sessions.filter((s) => hasIntent(s, 'booking')).length,
    demos: sessions.filter((s) => hasIntent(s, 'demo')).length,
    orders: sessions.reduce((sum, s) => sum + s.orders, 0),
    searches: sessions.reduce((sum, s) => sum + s.searches, 0),
    errors: sessions.reduce((sum, s) => sum + s.errors, 0),
    apiFailures: sessions.reduce((sum, s) => sum + s.apiFailures, 0),
    resourceErrors: sessions.reduce((sum, s) => sum + s.resourceErrors, 0),
    rageClicks: sessions.reduce((sum, s) => sum + s.rageClicks, 0),
    deadClicks: sessions.reduce((sum, s) => sum + s.deadClicks, 0),
    revenue: Math.round(sessions.reduce((sum, s) => sum + s.revenue, 0) * 100) / 100,
    currency: businessCurrencies[0] || null,
    avgDurationSeconds: sessions.length ? Math.round(sessions.reduce((sum, s) => sum + s.durationSeconds, 0) / sessions.length) : 0,
    avgPageViews: sessions.length ? Math.round((sessions.reduce((sum, s) => sum + s.pageViews, 0) / sessions.length) * 10) / 10 : 0,
    avgLcpMs: lcpValues.length ? Math.round(lcpValues.reduce((a, b) => a + b, 0) / lcpValues.length) : 0,
    avgInpMs: inpValues.length ? Math.round(inpValues.reduce((a, b) => a + b, 0) / inpValues.length) : 0,
    avgApiMs: apiValues.length ? Math.round(apiValues.reduce((a, b) => a + b, 0) / apiValues.length) : 0,
    visitorProfiles: visitorProfiles.slice(0, 250), routeInsights, transitions, alerts,
    commerceFunnel, bookingFunnel, sanilaFunnel,
    sessionsLive: sessions.slice(0, 300), feed,
  }
}

export async function getVisitorXrayProfile(_context: MarketplaceRequestContext, visitorKey: string): Promise<XrayVisitorProfile | null> {
  const key = visitorKey.slice(0, 160)
  if (!key) return null
  const db = await createServiceClient()
  const since = new Date(Date.now() - 90 * 24 * 60 * 60_000).toISOString()
  const data: Row[] = []
  let error: DbError = null
  // PostgREST applies a per-response ceiling even when limit(5000) is requested.
  // Stable ID cursor retains all pages up to the existing bounded dossier budget.
  const asOf = new Date().toISOString()
  let cursor: Row | undefined
  while (data.length < 5000) {
    let q = db.from('angelcare_marketplace_live_experience_interactions')
      .select('id,event_type,session_key,customer_account_id,pathname,locale,device_class,metadata,ip_hash,user_agent,created_at')
      .like('event_type','xray_%').contains('metadata',{visitorKey:key})
      .gte('created_at',since).lte('created_at',asOf)
    if (cursor) q = q.or(`created_at.lt.${text(cursor.created_at)},and(created_at.eq.${text(cursor.created_at)},id.lt.${text(cursor.id)})`)
    const result = await q.order('created_at',{ascending:false}).order('id',{ascending:false}).limit(Math.min(1000,5000-data.length))
    if (result.error) { error=result.error; break }
    const page = (result.data || []) as Row[]
    if (!page.length) break
    data.push(...page)
    cursor=page[page.length-1]
  }
  if (error) {
    if (missing(error)) return null
    fail('charger Visitor 360', error)
  }
  const sessions = rowsToSessions((data || []) as Row[])
  return buildVisitorProfiles(sessions)[0] || null
}

/** Protected detailed dossier, independent of the overview's event budget. */
export async function getXraySessionR17(_context: MarketplaceRequestContext, key:string, minutes:number): Promise<XraySession|null> {
  const db=await createServiceClient()
  const {data,error}=await db.rpc('angelcare_xray_session_detail_r17',{p_session:key.slice(0,160),p_minutes:Math.max(5,Math.min(1440,Math.round(minutes||30)))})
  if(error) fail('charger le dossier X-Ray R17',error)
  return rowsToSessions(Array.isArray(data)?data as Row[]:[])[0] || null
}


/** R6 historical intelligence. This RPC runs aggregate queries in PostgreSQL and never
 * downloads an unbounded stream of individual telemetry events to the admin browser.
 * No stored history is synthesized; the production retention boundary remains unknown
 * until an explicit database audit is carried out. */
export async function getXrayHistoricalR6(
  _context: MarketplaceRequestContext,
  filters: XrayHistoricalFilters,
): Promise<XrayHistoricalSummary> {
  const fromMs = Date.parse(filters.from)
  const toMs = Date.parse(filters.to)
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) ||
      fromMs >= toMs || toMs > Date.now() + 60_000 ||
      toMs - fromMs > 367 * 86_400_000) {
    throw new MarketplaceError('VALIDATION_ERROR', 'Invalid historical time range (maximum 367 days).')
  }
  if (!['hour', 'day', 'week', 'month'].includes(filters.granularity)) {
    throw new MarketplaceError('VALIDATION_ERROR', 'Unsupported historical granularity.')
  }
  try { new Intl.DateTimeFormat('en-US', { timeZone: filters.timezone }).format(0) }
  catch { throw new MarketplaceError('VALIDATION_ERROR', 'Unsupported analytics timezone.') }

  const field = (name: keyof XrayHistoricalFilters, max = 120) => {
    const value = String(filters[name] || '').trim()
    if (value.length > max) throw new MarketplaceError('VALIDATION_ERROR', 'Analytics filter too long.')
    return value || null
  }
  const db = await createServiceClient()
  const { data, error } = await db.rpc('angelcare_xray_historical_r6', {
    p_start: new Date(fromMs).toISOString(),
    p_end: new Date(toMs).toISOString(),
    p_granularity: filters.granularity,
    p_timezone: filters.timezone,
    p_country: field('country', 2),
    p_device: field('device', 30),
    p_route: field('route', 240),
    p_source: field('source', 80),
    p_intent: field('intent', 60),
    p_campaign: field('campaign', 80),
    p_locale: field('locale', 2),
    p_event: field('event', 50),
    p_search: field('search', 120),
  })
  if (error) {
    if (/function .*angelcare_xray_historical_r6.*does not exist|PGRST202/i.test(error.message || '')) {
      throw new MarketplaceError('CONFIGURATION_ERROR', 'Historical intelligence migration has not been applied.')
    }
    fail('charger Store X-Ray historique', error)
  }
  const raw = object(data)
  const locations = array(raw.locations).map((value) => object(value)).filter((value) =>
    Number.isFinite(Number(value.lat)) && Number.isFinite(Number(value.lng)) &&
    Math.abs(Number(value.lat)) <= 90 && Math.abs(Number(value.lng)) <= 180 &&
    !(Number(value.lat) === 0 && Number(value.lng) === 0))
  return {
    from: String(raw.from || filters.from),
    to: String(raw.to || filters.to),
    timezone: filters.timezone,
    granularity: filters.granularity,
    events: num(raw.events),
    sessions: num(raw.sessions),
    known: num(raw.known),
    errors: num(raw.errors),
    commerce: num(raw.commerce),
    firstObserved: typeof raw.firstObserved === 'string' ? raw.firstObserved : null,
    lastObserved: typeof raw.lastObserved === 'string' ? raw.lastObserved : null,
    exact: true,
    retentionVerified: false,
    geoSessions: num(raw.geoSessions),
    geoCellsTotal: num(raw.geoCellsTotal),
    countries: array(raw.countries).map((value) => {
      const v = object(value)
      return { code: text(v.code) || '??', sessions: num(v.sessions), events: num(v.events),
        commerce: num(v.commerce), errors: num(v.errors) }
    }),
    timeline: array(raw.timeline).map((value) => {
      const v = object(value)
      return { bucket: text(v.bucket), sessions: num(v.sessions), events: num(v.events),
        commerce: num(v.commerce), errors: num(v.errors) }
    }),
    locations: locations.map((v) => ({
      code: text(v.code), region: text(v.region) || null, city: text(v.city) || null,
      lat: num(v.lat), lng: num(v.lng), sessions: num(v.sessions),
      commerce: num(v.commerce), errors: num(v.errors),
    })),
    countryTimeline: array(raw.countryTimeline).map((value) => {
      const v = object(value)
      return { code: text(v.code), bucket: text(v.bucket), sessions: num(v.sessions) }
    }),
  }
}

/** Increment one coarse country/minute counter. No session, visitor, IP, route or device is stored. */
export async function recordXrayPageSignalR16(request: Request, receipt: string) {
  const country = await countryForHeaders(request.headers)
  const db = await createServiceClient()
  const {error} = await db.rpc('angelcare_xray_page_receipt_r16',{p_receipt:receipt,p_country:country.code || '??'})
  if (error) fail('enregistrer le signal de page R16',error)
  return {recorded:1}
}

export async function recordXrayPageSignalR13(request: Request) {
  const country = await countryForHeaders(request.headers)
  const db = await createServiceClient()
  const {error} = await db.rpc('angelcare_xray_page_signal_r14', {p_country: country.code || '??'})
  if (error) fail('enregistrer le signal de page agrégé', error)
  return {recorded: 1}
}

/** Permission is enforced by the snapshot API. No unbounded downloads or raw metadata. */
export async function getXrayLedgerR14(_context: MarketplaceRequestContext, input: {minutes:number;mode:string;beforeAt:string|null;beforeId:string|null;country:string;session:string;kind:string}) {
  const db = await createServiceClient()
  const {data,error} = await db.rpc('angelcare_xray_ledger_r17', {p_minutes: input.minutes===0?0:Math.max(5,Math.min(129600,Math.round(input.minutes || 30))),p_mode:input.mode==='sessions'?'sessions':'events',p_before_at:input.beforeAt,p_before_id:input.beforeId,p_country:input.country.slice(0,2),p_session:input.session.slice(0,160),p_kind:input.kind.slice(0,48)})
  if(error) fail('charger le registre X-Ray R14',error)
  return data
}

/** Exact retained record lookup, independent of the live snapshot sample. */
export async function getXrayRecord360(_context: MarketplaceRequestContext, input:{kind:'event'|'session';id:string}){
  const db=await createServiceClient()
  const table='angelcare_marketplace_live_experience_interactions'
  const fields='id,event_type,session_key,customer_account_id,pathname,locale,device_class,metadata,ip_hash,user_agent,created_at'
  let event:Row|null=null
  let sessionKey=input.id
  if(input.kind==='event'){
    const {data,error}=await db.from(table).select(fields).eq('id',input.id).like('event_type','xray_%').maybeSingle()
    if(error)fail('charger le dossier événement',error)
    if(!data)return {event:null,session:null,truncated:false}
    event=data as Row
    sessionKey=text(event.session_key)
  }
  const rows:Row[]=[]
  const pageSize=500
  if(sessionKey){
    for(let offset=0;offset<5000;offset+=pageSize){
      const {data,error}=await db.from(table).select(fields).eq('session_key',sessionKey).like('event_type','xray_%').order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+pageSize-1)
      if(error)fail('charger le dossier session',error)
      const batch=(data||[]) as Row[]
      rows.push(...batch)
      if(batch.length<pageSize)break
    }
  }
  const session=rowsToSessions(rows)[0]||null
  return {event,session,truncated:rows.length===5000}
}
