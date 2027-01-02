import { signCompact } from "@/lib/social-command/crypto"
import { cleanString } from "@/lib/social-command/db"
import type { SocialMediaAsset } from "@/lib/social-command/types"

function baseUrl() {
  return String(process.env.SOCIAL_COMMAND_MEDIA_GATEWAY_PUBLIC_URL || "").trim().replace(/\/+$/, "")
}

function adminToken() {
  return String(process.env.SOCIAL_COMMAND_MEDIA_GATEWAY_ADMIN_TOKEN || "").trim()
}

export function mediaGatewayConfigured() {
  return Boolean(baseUrl() && adminToken() && process.env.SOCIAL_COMMAND_MEDIA_SIGNING_SECRET)
}

export function createUploadSession(input: {
  assetId: string
  filename: string
  mimeType: string
  maxBytes: number
  actorUserId: string
}) {
  const root = baseUrl()
  if (!root) throw new Error("SOCIAL_COMMAND_MEDIA_GATEWAY_PUBLIC_URL is not configured")
  const expiresAt = Date.now() + 30 * 60 * 1000
  const token = signCompact({
    kind: "upload",
    assetId: input.assetId,
    filename: cleanString(input.filename, 180),
    mimeType: cleanString(input.mimeType, 120),
    maxBytes: input.maxBytes,
    actorUserId: input.actorUserId,
    exp: expiresAt,
  })
  return {
    uploadUrl: `${root}/upload/${encodeURIComponent(input.assetId)}?token=${encodeURIComponent(token)}`,
    expiresAt: new Date(expiresAt).toISOString(),
  }
}

export function createDeliveryUrl(asset: Pick<SocialMediaAsset, "id" | "safe_filename">, ttlMs = 48 * 60 * 60 * 1000) {
  const root = baseUrl()
  if (!root) throw new Error("SOCIAL_COMMAND_MEDIA_GATEWAY_PUBLIC_URL is not configured")
  const expiresAt = Date.now() + ttlMs
  const token = signCompact({ kind: "delivery", assetId: asset.id, exp: expiresAt })
  return `${root}/media/${encodeURIComponent(asset.id)}/${encodeURIComponent(asset.safe_filename)}?token=${encodeURIComponent(token)}`
}

async function gateway(pathname: string, init?: RequestInit) {
  const root = baseUrl()
  const token = adminToken()
  if (!root || !token) throw new Error("Social Command media gateway is not configured")
  const headers = new Headers(init?.headers || {})
  headers.set("x-social-media-admin-token", token)
  const response = await fetch(`${root}${pathname}`, { ...init, headers, redirect:"error", cache: "no-store" })
  const text = await response.text().catch(() => "")
  let payload: any = null
  try { payload = text ? JSON.parse(text) : null } catch {}
  if (!response.ok || payload?.ok === false) {
    const error = new Error(typeof payload?.code === "string" ? payload.code : `MEDIA_GATEWAY_HTTP_${response.status}`)
    Object.assign(error,{httpStatus:response.status})
    throw error
  }
  return payload?.data ?? payload
}

export async function fetchGatewayAsset(assetId: string) {
  return gateway(`/admin/assets/${encodeURIComponent(assetId)}`, {signal:AbortSignal.timeout(15000)})
}

// The gateway metadata is necessary but not sufficient: require the signed
// native delivery endpoint to return the first byte and the expected total size.
export async function verifyGatewayMedia(assetId: string, gateway: Record<string, any>) {
  if (!gateway || typeof gateway !== "object") throw new Error("MEDIA_GATEWAY_METADATA_MISSING")
  const storage_key = cleanString(gateway.storageKey || gateway.storage_key, 1000)
  const safe_filename = cleanString(gateway.safeFilename || gateway.safe_filename || gateway.filename, 180)
  const mime_type = cleanString(gateway.mimeType || gateway.mime_type, 120)
  const size_bytes = Number(gateway.sizeBytes || gateway.size_bytes || 0)
  const sha256_hash = cleanString(gateway.sha256 || gateway.sha256_hash, 128).toLowerCase()
  const reportedId = gateway.assetId || gateway.asset_id || gateway.id
  if (reportedId && String(reportedId) !== assetId) throw new Error("MEDIA_GATEWAY_ASSET_MISMATCH")
  if (!storage_key || !safe_filename || /[\\/]/.test(safe_filename) || safe_filename === "." || safe_filename === ".." ||
      !/^(image|video)\/[a-z0-9.+-]+$/i.test(mime_type) || !Number.isSafeInteger(size_bytes) || size_bytes <= 0 || !/^[a-f0-9]{64}$/.test(sha256_hash))
    throw new Error("MEDIA_GATEWAY_METADATA_INVALID")
  const response = await fetch(createDeliveryUrl({ id: assetId, safe_filename }, 60_000), {
    headers: { Range: "bytes=0-0" }, redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(15_000),
  })
  const range = response.headers.get("content-range")
  const actualMime = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase()
  if (response.status !== 206 || range !== `bytes 0-0/${size_bytes}` || actualMime !== mime_type.toLowerCase() || !response.body) {
    await response.body?.cancel().catch(() => {})
    throw new Error("MEDIA_GATEWAY_BINARY_NOT_VERIFIED")
  }
  const reader = response.body.getReader()
  try {
    const first = await reader.read()
    if (first.done || first.value.byteLength !== 1) throw new Error("MEDIA_GATEWAY_BINARY_NOT_VERIFIED")
  } finally {
    await reader.cancel().catch(() => {})
  }
  const metadata = gateway.metadata && typeof gateway.metadata === "object" && !Array.isArray(gateway.metadata) ? gateway.metadata : {}
  return { storage_key, safe_filename, mime_type, size_bytes, sha256_hash, metadata }
}

export async function deleteGatewayAsset(assetId: string) {
  return gateway(`/admin/assets/${encodeURIComponent(assetId)}`, { method: "DELETE" })
}

export async function fetchGatewayHealth() {
  const root = baseUrl()
  if (!root) return { configured: false, healthy: false, publicUrl: null, error: "Media gateway URL not configured" }
  try {
    const response = await fetch(`${root}/health`, { cache: "no-store" })
    const payload = await response.json().catch(() => ({}))
    return {
      configured: true,
      healthy: response.ok && payload?.ok !== false && payload?.data?.healthy !== false,
      degraded: payload?.data?.healthy === false || Boolean(payload?.data?.warnings?.length),
      publicUrl: root,
      rootLabel: payload?.data?.rootLabel || null,
      freeBytes: payload?.data?.freeBytes ?? null,
      totalBytes: payload?.data?.totalBytes ?? null,
      usedBytes: payload?.data?.usedBytes ?? null,
      freeRatio: payload?.data?.freeRatio ?? null,
      minFreeBytes: payload?.data?.minFreeBytes ?? null,
      warnings: Array.isArray(payload?.data?.warnings) ? payload.data.warnings.map(String) : [],
      temporaryFiles: payload?.data?.temporaryFiles ?? null,
      error: response.ok ? null : String(payload?.error || `HTTP ${response.status}`),
    }
  } catch (error) {
    return { configured: true, healthy: false, publicUrl: root, error: error instanceof Error ? error.message : String(error) }
  }
}


// The new gateway endpoint hashes the original in its own asset directory and
// repairs only the missing receipt for an identity-bound original.
export async function fetchVerifiedGatewayAsset(asset: SocialMediaAsset) {
  return gateway(`/admin/assets/${encodeURIComponent(asset.id)}/verify`, {
    method:"POST",headers:{"content-type":"application/json"},signal:AbortSignal.timeout(30000),
    body:JSON.stringify({expectedStorageKey:asset.storage_key,expectedFilename:asset.safe_filename,
      expectedSha256:asset.sha256_hash,expectedBytes:Number(asset.size_bytes),expectedMime:asset.mime_type,
      allowIncomplete:asset.status!=="ready"})
  })
}
export type PreparedMedia = SocialMediaAsset & { publicationDeliveryUrl?: string }
export async function prepareGatewayMedia(asset: SocialMediaAsset, format:string):Promise<PreparedMedia> {
  const result=await gateway(`/admin/assets/${encodeURIComponent(asset.id)}/prepare`,{
    method:"POST",headers:{"content-type":"application/json"},signal:AbortSignal.timeout(180000),
    body:JSON.stringify({expectedStorageKey:asset.storage_key,expectedFilename:asset.safe_filename,
      expectedSha256:asset.sha256_hash,expectedBytes:Number(asset.size_bytes),expectedMime:asset.mime_type,format})
  })
  if(result?.assetId!==asset.id||result.sourceSha256!==asset.sha256_hash?.toLowerCase()||!/^([a-f0-9]{64})$/.test(result.sha256||"")||!Number.isSafeInteger(result.sizeBytes)||result.sizeBytes<=0)throw new Error("MEDIA_PREPARATION_INVALID_RECEIPT")
  if(!result.variant)return {...asset,publicationDeliveryUrl:createDeliveryUrl(asset)}
  if(!/^[a-f0-9]{64}\.(jpg|mp4)$/.test(result.variant)||!/^image\/jpeg$|^video\/mp4$/.test(result.mimeType))throw new Error("MEDIA_PREPARATION_INVALID_VARIANT")
  const token=signCompact({kind:"delivery",assetId:asset.id,variant:result.variant,exp:Date.now()+48*60*60*1000})
  const url=`${baseUrl()}/media/${encodeURIComponent(asset.id)}/${result.variant}?token=${encodeURIComponent(token)}`
  const probe=await fetch(url,{method:"HEAD",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)})
  if(!probe.ok||Number(probe.headers.get("content-length"))!==result.sizeBytes||probe.headers.get("content-type")?.split(";")[0]!==result.mimeType)throw new Error("MEDIA_PREPARATION_DELIVERY_FAILED")
  return {...asset,mime_type:result.mimeType,publicationDeliveryUrl:url}
}
export function publicationDeliveryUrl(asset:PreparedMedia){return asset.publicationDeliveryUrl||createDeliveryUrl(asset)}
