import type { Metadata } from "next";
export const ORIGIN = "https://my.angelcarehub.com";
export const HOSTS = ["angelcarehub.com", "my.angelcarehub.com"] as const;
export const WORLDS = ["angelcare", "kidflix", "sanila", "jobkix"] as const;
export type World = (typeof WORLDS)[number];
export const LOCALES = ["fr", "en", "ar"] as const;
export const PAGE_SIZE = 500;
export const CACHE_SECONDS = 300;
export const CACHE_TAG = "angelcare-public-indexing-r1";
export type Entry = {
  loc: string;
  lastmod?: string;
  languages?: Record<string, string>;
};
export type Part = { world: World; key: string; sourceRows: number };
export const xml = (v: string) =>
  v.replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&apos;",
      })[c]!,
  );
export function publicPath(value: string) {
  if (
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[?#\\\s\u0000-\u001f]/.test(value)
  )
    return false;
  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return false;
  }
  if (
    /%[0-9a-f]{2}/i.test(decoded) ||
    /[?#\\\u0000-\u0020]/.test(decoded) ||
    decoded.includes("//") ||
    decoded.split("/").some((p) => p === "." || p === "..")
  )
    return false;
  if (
    !/^\/(angelcare-marketplace|kidflix)\/(fr|en|ar)(\/|$)/.test(decoded) &&
    !/^\/jobkix\/(fr|en|ar|es|hi|tl|id)(\/|$)/.test(decoded)
  )
    return false;
  return !/\/(api|admin|auth|login|logout|signin|signup|sign-in|sign-up|register|reset|reset-password|callback|account|my-angelcare|my|saved|family|provider|customer|trainer|partner|connexion|candidate|hirer|dashboard|workspace|applications|messages|profile|basket|checkout|quote-basket|quotation|subscription|enrollment|booking|preview|payment|payments|demo-access|configure)(\/|$)/i.test(
    decoded,
  );
}
export function canonicalUrl(value: string): string | null {
  try {
    const u = new URL(value, ORIGIN);
    if (
      u.protocol !== "https:" ||
      !(HOSTS as readonly string[]).includes(u.hostname) ||
      u.port ||
      u.username ||
      u.password ||
      u.search ||
      u.hash ||
      !publicPath(u.pathname)
    )
      return null;
    return ORIGIN + u.pathname.replace(/\/$/, "");
  } catch {
    return null;
  }
}
export function modified(v: unknown) {
  return typeof v === "string" && Number.isFinite(Date.parse(v))
    ? new Date(v).toISOString()
    : undefined;
}
export function entry(
  path: string,
  date?: unknown,
  languages?: Record<string, string>,
): Entry | null {
  const loc = canonicalUrl(path);
  if (!loc) return null;
  const alts = Object.fromEntries(
    Object.entries(languages || {}).flatMap(([l, u]) => {
      const target = canonicalUrl(u);
      return /^(fr|en|ar|es|hi|tl|id|x-default)$/.test(l) && target
        ? [[l, target]]
        : [];
    }),
  );
  return {
    loc,
    lastmod: modified(date),
    ...(Object.keys(alts).length > 1 ? { languages: alts } : {}),
  };
}
export function canonicalMetadata(path: string, base: Metadata): Metadata {
  const own = canonicalUrl(path);
  if (
    !own ||
    (typeof base.robots !== "string" && base.robots?.index === false) ||
    (typeof base.robots === "string" && /noindex/i.test(base.robots))
  )
    return base;
  const c = base.alternates?.canonical,
    raw =
      typeof c === "string"
        ? c
        : c instanceof URL
          ? c.href
          : c?.url?.toString(),
    canonical = (raw && canonicalUrl(raw)) || own;
  const languages = base.alternates?.languages
    ? Object.fromEntries(
        Object.entries(base.alternates.languages).flatMap(([l, u]) => {
          if (typeof u !== "string" && !(u instanceof URL)) return [];
          const v = canonicalUrl(u.toString());
          return v ? [[l, v]] : [];
        }),
      )
    : undefined;
  return {
    ...base,
    alternates: {
      ...base.alternates,
      ...(languages ? { languages } : {}),
      canonical,
    },
    ...(base.openGraph
      ? { openGraph: { ...base.openGraph, url: canonical } }
      : {}),
  };
}
function checked(body: string, count: number) {
  if (
    count > 50000 ||
    new TextEncoder().encode(body).byteLength > 50 * 1024 * 1024
  )
    throw Error("SITEMAP_PROTOCOL_LIMIT");
  return body;
}
export function urlset(values: Entry[]) {
  const unique = [...new Map(values.map((e) => [e.loc, e])).values()].sort(
    (a, b) => a.loc.localeCompare(b.loc),
  );
  return checked(
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">' +
      unique
        .map((e) => {
          if (canonicalUrl(e.loc) !== e.loc)
            throw Error("SITEMAP_NON_CANONICAL_URL");
          return (
            "<url><loc>" +
            xml(e.loc) +
            "</loc>" +
            (e.lastmod ? "<lastmod>" + xml(e.lastmod) + "</lastmod>" : "") +
            Object.entries(e.languages || {})
              .map(
                ([l, u]) =>
                  '<xhtml:link rel="alternate" hreflang="' +
                  xml(l) +
                  '" href="' +
                  xml(u) +
                  '"/>',
              )
              .join("") +
            "</url>"
          );
        })
        .join("") +
      "</urlset>",
    unique.length,
  );
}
export function indexXml(parts: Part[]) {
  return checked(
    '<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      parts
        .map(
          (p) =>
            "<sitemap><loc>" +
            ORIGIN +
            "/sitemaps/" +
            p.world +
            "/" +
            p.key +
            ".xml</loc></sitemap>",
        )
        .join("") +
      "</sitemapindex>",
    parts.length,
  );
}
export function partitions(
  world: World,
  source: string,
  count: number,
): Part[] {
  if (!Number.isSafeInteger(count) || count < 0)
    throw Error("SITEMAP_INVALID_COUNT");
  return Array.from({ length: Math.ceil(count / PAGE_SIZE) }, (_, n) => ({
    world,
    key: source + "-" + n,
    sourceRows: Math.min(PAGE_SIZE, count - n * PAGE_SIZE),
  }));
}
