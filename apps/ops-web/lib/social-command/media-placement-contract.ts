export const MEDIA_FORMATS = ["post", "story", "reel", "carousel"] as const
export type MediaPlacementFormat = typeof MEDIA_FORMATS[number]
export const MEDIA_FORMAT_LABELS: Record<MediaPlacementFormat, string> = {
  post: "Posts", story: "Stories", reel: "Reels", carousel: "Carousels",
}
export type MediaCampaignTarget = { campaignId: string; formats: MediaPlacementFormat[] }
export type MediaCampaignPlacement = { targets: MediaCampaignTarget[]; primaryCampaignId: string }
export const isMediaUuid = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)

export function parseMediaCampaignPlacement(input: Record<string, unknown>): MediaCampaignPlacement {
  if (!Array.isArray(input.targets) || !input.targets.length || input.targets.length > 80) throw new Error("MEDIA_ASSIGN_SELECT_CAMPAIGNS")
  const byCampaign = new Map<string, Set<MediaPlacementFormat>>()
  for (const row of input.targets) {
    if (!row || !isMediaUuid(row.campaignId) || !Array.isArray(row.formats) || row.formats.some((f: unknown) => !MEDIA_FORMATS.includes(f as MediaPlacementFormat)))
      throw new Error("MEDIA_ASSIGN_INVALID_TARGET")
    const id = row.campaignId.toLowerCase()
    const formats = byCampaign.get(id) || new Set<MediaPlacementFormat>()
    for (const format of row.formats as MediaPlacementFormat[]) formats.add(format)
    byCampaign.set(id, formats)
  }
  const targets = [...byCampaign].map(([campaignId, formats]) => ({ campaignId, formats: [...formats] }))
  const primaryCampaignId = typeof input.primaryCampaignId === "string" ? input.primaryCampaignId.toLowerCase() : targets[0].campaignId
  if (!byCampaign.has(primaryCampaignId)) throw new Error("MEDIA_ASSIGN_INVALID_PRIMARY")
  return { targets, primaryCampaignId }
}
export const canonicalCollectionName = (title: string, format?: MediaPlacementFormat) =>
  `${title} - ${format ? MEDIA_FORMAT_LABELS[format] : "General"}`

export function effectiveMediaCampaignIds(asset: { campaign_id: string | null; collections?: { campaign_id: string | null; status: string }[] }) {
  return [...new Set([asset.campaign_id, ...(asset.collections || []).filter(c => c.status === "active").map(c => c.campaign_id)].filter((v): v is string => Boolean(v)))]
}
export function collectionMatchesFormat(name: string, format: MediaPlacementFormat) {
  const suffix = name.trim().split(/\s+[-–—/]\s+/).at(-1)?.trim().toLowerCase()
  return suffix === MEDIA_FORMAT_LABELS[format].toLowerCase() || suffix === format
}
