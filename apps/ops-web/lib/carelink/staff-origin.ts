export const CARELINK_STAFF_HOST = 'carelink.angelcarehub.com'
export const CARELINK_STAFF_ORIGIN = 'https://' + CARELINK_STAFF_HOST
export const CARELINK_STAFF_PACKAGE = 'com.angelcare.carelink.staff'

export function isCareLinkStaffHost(headers: Pick<Headers, 'get'>, hostname = '') {
  // A trusted ingress must preserve Host. A forwarded match can only add restrictions.
  return [headers.get('host'), headers.get('x-forwarded-host'), hostname]
    .some(value => String(value || '').toLowerCase().replace(/:443$/, '') === CARELINK_STAFF_HOST)
}

const pages = new Set(['login','missions','schedule','calendar','messages','notifications','alerts','history','payments','readiness','profile','safety','support','offline','logout'])
const api = new Set(['actions','alerts','availability','calendar','dashboard','documents','health','history','login','me','messages','missions','mobile-login','mobile','notifications','payments','presence','profile','readiness','schedule','sos','support'])
const actions = new Set(['accept','arrive','arrived','brief-acknowledge','check-in','checklist','complete-checklist','complete','confirm-readiness','decline','delay','en-route','incident','presence-proof','program-activity','report-correction','report','request-replacement','route-execution','start','transition'])
const connect = new Set(['actions','attachments','call-log','calls','conversations','livekit-token','me','messages','notifications','rooms','staff'])
const brand = new Set(['/brand/angelcare-official.webp','/brand/angelcare-official-inverse.webp','/brand/angelcare-login-white.png','/sounds/incoming.mp3','/sounds/notify.mp3','/favicon.ico','/carelink-icon.svg'])
const safeId = (value: string) => /^[a-zA-Z0-9_-]{1,128}$/.test(value)

export function careLinkStaffPathKind(path: string, imageUrl = '') {
  if (path === '/') return 'root'
  if (path === '/.well-known/assetlinks.json') return 'trust'
  if (path === '/_next/image') return brand.has(imageUrl) ? 'asset' : 'deny'
  if (path.startsWith('/_next/static/') && !/(?:\.\.|%2e|%2f|%5c|\\|\/\/)/i.test(path)) return 'asset'
  if (brand.has(path)) return 'asset'
  if (/[.%\\]|\/\//.test(path)) return 'deny'
  const p = path.replace(/\/$/, '').split('/').slice(1)
  if (p[0] === 'carelink') {
    if (p.length === 1 || (p.length === 2 && pages.has(p[1]))) return 'page'
    if (p.length === 3 && p[1] === 'missions' && safeId(p[2])) return 'page'
    return 'deny'
  }
  if (p[0] !== 'api') return 'deny'
  if (p[1] === 'connect') return p.length === 3 && connect.has(p[2]) ? 'api' : 'deny'
  if (p[1] !== 'carelink') return 'deny'
  const [head, id, action] = p.slice(2)
  if (p.length === 3 && api.has(head)) return 'api'
  if (p.length === 4 && head === 'missions' && safeId(id)) return 'api'
  if (p.length === 5 && head === 'missions' && safeId(id) && actions.has(action)) return 'api'
  if (p.length === 5 && ['alerts','notifications','messages'].includes(head) && safeId(id) && action === (head === 'messages' ? 'read' : 'acknowledge')) return 'api'
  if (p.length === 4 && ['documents/submit','messages/threads','payments/disputes','policies/acknowledge','profile/corrections','profile/documents','readiness/review-request'].includes(head+'/'+id)) return 'api'
  return 'deny'
}

