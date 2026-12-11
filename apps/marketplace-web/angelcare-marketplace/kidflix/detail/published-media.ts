import {safeMediaUrl} from "../media-url";
/** Resolve only native references explicitly committed to an immutable public edition. */
export const MEDIA_REFERENCE_FIELDS = new Set([
  "assetId", "contentAssetId", "nativeAssetId", "narrationAssetId", "captionAssetId",
  "backAssetId", "coverAssetId", "posterAssetId",
]);
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export const publishedMediaUuid = (value: unknown): value is string =>
  typeof value === "string" && UUID.test(value);

export function publishedMediaIds(manifest: Record<string, any>): string[] {
  const ids = new Set<string>();
  const visit = (value: unknown, key: string, depth: number): void => {
    if (depth > 32 || ids.size > 1000) throw Error("PUBLIC_MEDIA_LIMIT");
    if (typeof value === "string" && MEDIA_REFERENCE_FIELDS.has(key)) {
      if (publishedMediaUuid(value)) ids.add(value);
    } else if (Array.isArray(value)) {
      if (value.length > 2000) throw Error("PUBLIC_MEDIA_LIMIT");
      for (const item of value) {
        if (key === "outputs" && item && typeof item === "object" && (item as any).enabled === false) continue;
        visit(item, "", depth + 1);
      }
    } else if (value && typeof value === "object") {
      for (const [name, nested] of Object.entries(value)) visit(nested, name, depth + 1);
    }
  };
  visit(manifest.definition, "", 0);
  // Do not widen access using arbitrary historic bindings: only references
  // explicitly used by the immutable, public definition are eligible.
  if (ids.size > 1000) throw Error("PUBLIC_MEDIA_LIMIT");
  return [...ids];
}

/** Canonical native source formats and public file-download allowlist. */
export type SourceKind="image"|"pdf"|"audio"|"video";
export function sourceKind(mime:unknown):SourceKind|null {
  if(mime==="application/pdf")return "pdf";
  if(typeof mime!=="string")return null;
  if(["image/png","image/jpeg","image/webp","image/avif"].includes(mime))return "image";
  if(mime.startsWith("audio/"))return "audio";
  if(mime.startsWith("video/"))return "video";
  return null;
}
export function downloadMimeAllowed(mime:unknown):mime is "application/pdf"|"image/png" {
  return mime==="application/pdf"||mime==="image/png";
}
/** Primary source roles only: never infer content from covers, posters, narration,
 * exports, unrelated assets or filename extensions. */
export function sourceCollectionKey(family:unknown):"cards"|"frames"|"units" {
  return family==="visual-cards"?"cards":family==="presentations"?"frames":"units";
}
export function primarySourceId(row:Record<string,any>):string {
  for(const value of [row.assetId,row.contentAssetId,row.nativeAssetId])
    if(typeof value==="string"&&value.trim())return value.trim();
  return "";
}
export function primarySourceRows(family:unknown,d:Record<string,any>):Record<string,any>[] {
  const collection=d[sourceCollectionKey(family)];
  const rows=Array.isArray(collection)?collection.filter(row=>row&&typeof row==="object"&&!Array.isArray(row)):[];
  if(rows.length)return rows;
  const direct=primarySourceId(d);
  return direct?[{assetId:direct}]:[];
}
export function htmlDeliverySelected(d:Record<string,any>):boolean {
  const explicit=d.delivery?.kind;
  return explicit==="html"||(explicit!=="native"&&typeof d.interactivePackage?.id==="string"&&!!d.interactivePackage.id.trim());
}
export function publishedMediaMimeAllowed(manifest: Record<string, any>, id: string, mime: string): boolean {
  const d = manifest.definition || {};
  if (d.coverAssetId === id && !mime.startsWith("image/")) return false;
  const primary=primarySourceRows(manifest.family,d).some(row=>primarySourceId(row)===id);
  // A separately declared, stale output MIME does not invalidate an independently
  // authorized playable primary source. Output authorization still requires exact
  // MIME equality in readyOutputs; do not make that invalid output downloadable.
  if (Array.isArray(d.units)) for (const unit of d.units) {
    if (unit?.assetId !== id) continue;
    const expected: Record<string, string> = { pdf:"application/pdf", image:"image/", audio:"audio/", video:"video/" };
    const type = expected[unit.kind];
    // A stale declared unit kind must not hide a supported, explicitly published
    // source. Its verified vault MIME determines playback; other types still fail closed.
    if (type && !(type.endsWith("/") ? mime.startsWith(type) : mime === type) && !sourceKind(mime)) return false;
  }
  if (Array.isArray(d.outputs)) for (const output of d.outputs) {
    if (output?.assetId === id && output.enabled !== false && output.mime && output.mime !== mime && !(primary && sourceKind(mime))) return false;
  }
  return true;
}

/** Same cover route for search cards, Documents and every category storefront. */
export function publishedCoverHref(
  key: unknown, release: unknown, locale: unknown, cover: unknown,
): string {
  if (!publishedMediaUuid(release) || !publishedMediaUuid(cover) ||
      typeof key !== "string" || !/^[a-z0-9][a-z0-9._-]{1,119}$/.test(key) ||
      !["en", "fr", "ar"].includes(String(locale))) return "";
  return "/api/kidflix/cover?" + new URLSearchParams({
    locale: String(locale), key, release, // URLSearchParams encodes every parameter.
  }).toString();
}

/** R8: display format is independent of download permission and category. */
export function displayFormat(mime:unknown):string {
 return ({"application/pdf":"PDF","image/png":"PNG","image/jpeg":"JPEG","image/webp":"WEBP","image/avif":"AVIF","audio/mpeg":"MP3","video/mp4":"MP4"} as Record<string,string>)[String(mime)]||"";
}
/** Output-only documents may have no primary unit: retain their existing verified
 * PDF/PNG recognition without turning an output into a playable source. */
function formatOutputs(d:Record<string,any>):Record<string,any>[] {
 const outputs=Array.isArray(d.outputs)?d.outputs.filter(o=>o&&typeof o==="object"):[]; 
 return outputs.filter(o=>o.enabled!==false&&downloadMimeAllowed(o.mime)&&publishedMediaUuid(o.assetId)&&typeof o.id==="string"&&!!o.id&&typeof o.label==="string"&&!!o.label&&(!o.scope||["whole","page","set"].includes(o.scope))&&outputs.filter(q=>q.id===o.id).length===1);
}
export function formatSourceIds(family:unknown,d:Record<string,any>):string[]{
 const ids=primarySourceRows(family,d).map(primarySourceId).filter(publishedMediaUuid);
 return [...new Set(ids.length?ids:formatOutputs(d).map(o=>o.assetId as string))];
}
export function sourceFormats(m:Record<string,any>,d:Record<string,any>=m.definition||{}):string[]{
 if(htmlDeliverySelected(d))return typeof d.interactivePackage?.id==="string"&&d.interactivePackage.id.trim()?["HTML"]:[];
 const media=m.bindings?.media||{},formats=new Set<string>();
 const primary=primarySourceRows(m.family,d).map(primarySourceId).filter(publishedMediaUuid);
 for(const id of formatSourceIds(m.family,d)){
  const a=media[id],format=displayFormat(a?.mime);
  if(id&&format&&safeMediaUrl(a?.url)&&publishedMediaMimeAllowed({...m,definition:d},id,a.mime)&&(primary.length||formatOutputs(d).some(o=>o.assetId===id&&o.mime===a.mime)))formats.add(format);
 }
 return [...formats];
}
