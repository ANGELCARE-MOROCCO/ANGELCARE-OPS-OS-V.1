import "server-only"
import { AsyncLocalStorage } from "node:async_hooks"
import { createHash, timingSafeEqual } from "node:crypto"
type Principal = { id: string, scope: string, issuedAt: number }
const scopeContext = new AsyncLocalStorage<Principal>()
export const emcPrincipal = () => scopeContext.getStore()
export async function withEmcAuthority(request: Request, scope: string, callback: () => Promise<Response>): Promise<Response> {
  const token = request.headers.get("authorization") || ""
  const expected = process.env.EMC_SERVICE_TOKEN_SHA256 || ""
  const actor = process.env.EMC_SERVICE_ACTOR_ID || ""
  const expiry = Date.parse(process.env.EMC_SERVICE_EXPIRES_AT || "")
  const issued = Date.parse(process.env.EMC_SERVICE_ISSUED_AT || "")
  const scopes = (process.env.EMC_SERVICE_SCOPES || "").split(",").map(x => x.trim())
  const deny = (status: number, error: string) => Response.json({ok:false,error},{status,headers:{"Cache-Control":"no-store"}})
  if (!/^[a-f0-9]{64}$/.test(expected) || !/^[a-f0-9-]{36}$/i.test(actor) ||
      !Number.isFinite(expiry) || !Number.isFinite(issued) || issued > Date.now() || expiry <= Date.now() ||
      expiry-issued > 90*86400000) return deny(503,"EMC_SERVICE_NOT_CONFIGURED")
  if (!/^Bearer emc_[a-f0-9]{64}$/.test(token)) return deny(401,"EMC_CREDENTIAL_REQUIRED")
  const digest=createHash("sha256").update(token.slice(7)).digest()
  if (!timingSafeEqual(digest,Buffer.from(expected,"hex"))) return deny(401,"EMC_CREDENTIAL_INVALID")
  if (!scopes.includes(scope)) return deny(403,"EMC_SCOPE_DENIED")
  try { return await scopeContext.run({ id:actor, scope, issuedAt:issued },callback) }
  catch { return deny(503,"EMC_NATIVE_OPERATION_FAILED") }
}
