import "server-only";
import { createServiceClient } from "@/lib/supabase/server";
import { WORLDS as FAMILIES } from "../kidflix/catalogue";
import { SANILA_PUBLIC_PAGES, sanilaHref } from "../sanila-public/content";
import { getSanilaWorldState } from "../sanila-world/repository";
import { SANILA_LOCKED_ROUTES } from "../sanila-world/world-engine";
import {
  TITLES,
  MIXED,
  cmsSlug,
  itemLocales,
  safeSlug,
} from "../localization-intelligence/publisher/policy";
import { safeSitemapPath, sitemapPage } from "../jobkix/sitemap";
import {
  ORIGIN,
  LOCALES,
  PAGE_SIZE,
  entry,
  partitions,
  type Entry,
  type Part,
  type World,
} from "./policy";
type Row = Record<string, any>;
type Db = Awaited<ReturnType<typeof createServiceClient>>;
const rows = (v: unknown): Row[] => (Array.isArray(v) ? v : []);
const object = (v: unknown): Row =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Row) : {};
const scope = (q: any, f: string, v: unknown) =>
  v == null ? q.is(f, null) : q.eq(f, v);
const add = (v: Array<Entry | null>) => v.filter((e): e is Entry => !!e);
async function result(q: any): Promise<Row[]> {
  const r = await q;
  if (r.error) throw Error("INDEXING_QUERY_FAILED:" + r.error.code);
  return rows(r.data);
}
async function count(q: any): Promise<number> {
  const r = await q;
  if (r.error || !Number.isSafeInteger(r.count))
    throw Error("INDEXING_COUNT_FAILED:" + (r.error?.code || "NO_COUNT"));
  return r.count;
}
function localized(
  path: (l: string) => string,
  languages: readonly string[],
  date?: unknown,
) {
  return add(
    languages.map((l) =>
      entry(
        path(l),
        date,
        Object.fromEntries(languages.map((x) => [x, path(x)])),
      ),
    ),
  );
}
async function territory(db: Db) {
  const r = await db
    .from("angelcare_marketplace_territories")
    .select("id")
    .eq("territory_code", "MA-MASTER")
    .maybeSingle();
  if (r.error) throw Error("INDEXING_TERRITORY_UNAVAILABLE");
  return r.data?.id || null;
}
function cmsQuery(db: Db, t: string | null, modern: boolean, head = false) {
  let q = db
    .from("angelcare_marketplace_cms_pages")
    .select(head ? "id" : "*", { count: "exact", head })
    .eq(modern ? "publication_state" : "status", "published");
  const f = modern ? "published_territory_id" : "territory_id";
  return t ? q.or(f + ".is.null," + f + ".eq." + t) : q.is(f, null);
}
async function cmsMode(db: Db, t: string | null) {
  const r = await cmsQuery(db, t, true, true);
  if (r.error && ["42703", "PGRST204"].includes(r.error.code))
    return { modern: false, total: await count(cmsQuery(db, t, false, true)) };
  if (r.error || !Number.isSafeInteger(r.count))
    throw Error("INDEXING_CMS_UNAVAILABLE");
  return { modern: true, total: r.count! };
}
async function cmsEntries(db: Db, page: number) {
  const t = await territory(db),
    mode = await cmsMode(db, t),
    batch = await result(
      cmsQuery(db, t, mode.modern)
        .order("id")
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1),
    ),
    ids = batch.map((p) => p.published_revision_id).filter(Boolean),
    revisions = new Map<string, Row>();
  for (let n = 0; n < ids.length; n += 100)
    for (const r of await result(
      db
        .from("angelcare_marketplace_cms_revisions")
        .select("id,page_id,page_snapshot,created_at")
        .in("id", ids.slice(n, n + 100)),
    ))
      revisions.set(r.id, r);
  const out: Entry[] = [],
    staticUrls = new Set(angelcareStatic().map((e) => e.loc));
  for (const p of batch) {
    let revision = revisions.get(p.published_revision_id);
    if (!revision && mode.modern && p.published_version != null)
      revision = (
        await result(
          db
            .from("angelcare_marketplace_cms_revisions")
            .select("id,page_id,page_snapshot,created_at")
            .eq("page_id", p.id)
            .eq("revision_number", p.published_version)
            .limit(1),
        )
      )[0];
    if (mode.modern && (!revision || revision.page_id !== p.id))
      throw Error("INDEXING_CMS_PUBLISHED_REVISION_MISSING");
    const snapshot = object(revision?.page_snapshot),
      v = { ...p, ...snapshot },
      l = String(snapshot.locale || p.published_locale || p.locale || "fr"),
      s = String(snapshot.slug || p.published_slug || p.slug || "");
    if (
      !(LOCALES as readonly string[]).includes(l) ||
      !cmsSlug(s) ||
      s.startsWith("sanila") ||
      v.sensitive === true
    )
      continue;
    const own = entry(
      "/angelcare-marketplace/" +
        l +
        (s === "accueil"
          ? ""
          : "/" + s.split("/").map(encodeURIComponent).join("/")),
      revision?.created_at || p.published_at,
    );
    if (
      !own ||
      staticUrls.has(own.loc) ||
      (v.canonical_url && entry(String(v.canonical_url))?.loc !== own.loc)
    )
      continue;
    out.push(own);
  }
  return out;
}
/** Reuse the native global distribution authority, independent of crawler geography. */
function offers(db: Db, countOnly = false) {
  // POST preserves JSON null RPC arguments. HEAD serializes them into URL parameters.
  return db
    .rpc(
      "ac_owc_discovery_r5",
      {
        p_country: null,
        p_territory_code: null,
        p_territory_id: null,
        p_native_all: true,
      },
      { count: "exact", head: false },
    )
    .select(
      countOnly
        ? "id"
        : "id,slug,name_fr,name_en,name_ar,description_fr,description_en,description_ar,short_description_fr,short_description_en,short_description_ar,published_at",
    )
    .eq("status", "published");
}
async function offerEntries(db: Db, page: number) {
  return (
    await result(
      offers(db)
        .order("id")
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1),
    )
  ).flatMap((p) =>
    typeof p.slug === "string" && safeSlug(p.slug) && !p.slug.includes("/")
      ? localized(
          (l) =>
            "/angelcare-marketplace/" +
            l +
            "/marketplace/item/" +
            encodeURIComponent(p.slug),
          itemLocales(p),
          p.published_at,
        )
      : [],
  );
}
async function categoryEntries(db: Db, page: number) {
  return add(
    (
      await result(
        db
          .from("angelcare_marketplace_catalog_categories")
          .select("id,slug,locale,updated_at")
          .eq("status", "published")
          .eq("visible", true)
          .order("id")
          .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1),
      )
    ).map((p) =>
      (LOCALES as readonly string[]).includes(p.locale) &&
      typeof p.slug === "string" &&
      safeSlug(p.slug) &&
      !p.slug.includes("/")
        ? entry(
            "/angelcare-marketplace/" +
              p.locale +
              "/marketplace/category/" +
              encodeURIComponent(p.slug),
            p.updated_at,
          )
        : null,
    ),
  );
}
async function kidflixRoot(db: Db) {
  const r = await db
    .from("ac_dce_records")
    .select("id,tenant_id,territory_id")
    .eq("kind", "setting")
    .eq("key", "kidflix-homepage")
    .neq("lifecycle", "archived")
    .eq("data->>liveHost", new URL(ORIGIN).host)
    .maybeSingle();
  if (r.error || !r.data)
    throw Error("INDEXING_KIDFLIX_PUBLIC_SCOPE_UNAVAILABLE");
  return r.data;
}
/** Exact active-edition/release/scope predicates from ac_kidflix_experience, with no UI pagination ceiling. */
function experiences(db: Db, root: Row, l: string, head = false) {
  let q = db
    .from("ac_dce_editions")
    .select(
      "record_id,locale,record:ac_dce_records!ac_dce_editions_record_id_fkey!inner(id,key,kind,lifecycle,tenant_id,territory_id),release:ac_dce_releases!ac_dce_editions_active_release_id_fkey!inner(id,record_id,state,published_at,tenant_id,territory_id,editionLocale:manifest->>editionLocale,visibility:manifest->definition->>visibility)",
      { count: "exact", head },
    )
    .eq("locale", l)
    .in("record.kind", ["experience", "bundle"])
    .neq("record.lifecycle", "archived")
    .eq("release.state", "published")
    .eq("release.manifest->>editionLocale", l)
    .or(
      "manifest->definition->>visibility.is.null,manifest->definition->>visibility.eq.free",
      { referencedTable: "release" },
    );
  for (const prefix of ["", "record.", "release."])
    for (const f of ["tenant_id", "territory_id"])
      q = scope(q, prefix + f, root[f]);
  return q;
}
async function kidflixAvailability(db: Db) {
  const root = await kidflixRoot(db),
    locales = await Promise.all(
      LOCALES.map(async (l) => {
        const r = await db.rpc("ac_kidflix_home", {
          p_host: new URL(ORIGIN).host,
          p_locale: l,
        });
        if (r.error) throw Error("INDEXING_KIDFLIX_HOME_UNAVAILABLE");
        return { locale: l, configured: r.data?.configured === true };
      }),
    );
  return {
    root,
    locales: locales.filter((v) => v.configured).map((v) => v.locale),
  };
}
async function experienceEntries(db: Db, l: string, page: number) {
  const root = await kidflixRoot(db);
  return add(
    (
      await result(
        experiences(db, root, l)
          .order("record_id")
          .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1),
      )
    ).map((e) => {
      const r = object(e.record),
        z = object(e.release);
      if (z.record_id !== e.record_id || z.editionLocale !== l)
        throw Error("INDEXING_KIDFLIX_RELEASE_MISMATCH");
      return typeof r.key === "string" &&
        /^[a-z0-9][a-z0-9._-]{1,119}$/.test(r.key)
        ? entry(
            "/kidflix/" + l + "/experience/" + encodeURIComponent(r.key),
            z.published_at,
          )
        : null;
    }),
  );
}
export async function resourceLanguages(key: string) {
  const db = await createServiceClient(),
    v = await kidflixAvailability(db);
  const pairs = await Promise.all(
    v.locales.map(async (l) => {
      const found = await result(
        experiences(db, v.root, l).eq("record.key", key).limit(1),
      );
      return found.length
        ? [
            l,
            ORIGIN + "/kidflix/" + l + "/experience/" + encodeURIComponent(key),
          ]
        : null;
    }),
  );
  return Object.fromEntries(pairs.filter((p): p is string[] => !!p));
}
export async function sanilaEntries() {
  const state = await getSanilaWorldState(),
    out = new Map<string, Entry>();
  for (const p of SANILA_PUBLIC_PAGES) {
    const saved = state.pages[p.slug];
    if (
      !SANILA_LOCKED_ROUTES.has(p.slug) &&
      saved?.publishedData &&
      !saved.deletedAt &&
      !saved.pausedAt &&
      saved.seo?.noindex
    )
      continue;
    const e = entry(
      sanilaHref(p.slug),
      saved?.publishedData && !saved.deletedAt && !saved.pausedAt
        ? state.publishedAt
        : undefined,
    );
    if (e) out.set(e.loc, e);
  }
  for (const p of Object.values(state.pages)) {
    if (
      !p.isCustom ||
      !p.publishedData ||
      p.deletedAt ||
      p.pausedAt ||
      p.seo?.noindex ||
      SANILA_LOCKED_ROUTES.has(p.slug)
    )
      continue;
    const e = entry(sanilaHref(p.slug), state.publishedAt);
    if (e) out.set(e.loc, e);
  }
  return [...out.values()];
}
const CHILDREN = [
  "trust/quality",
  "trust/providers",
  "trust/standards",
  "trust/safety",
  "legal/terms",
  "legal/privacy",
  "legal/cookies",
  "contact",
  "professionals",
];
const BUSINESS = [
  "academy/programs",
  "establishments/diagnostic",
  "establishments/academy",
  "establishments/partner-os",
  "establishments/quality-check-360",
  "establishments/schools",
  "establishments/creches",
  "hospitality/family-concierge",
  "hospitality/guest-childcare",
  "hospitality/seasonal-programs",
  "hospitality/kids-club",
  "health-partners/mother-baby-care",
  "health-partners/maternity",
  "health-partners/workshops",
  "corporates/family-benefits",
  "corporates/emergency-support",
  "corporates/family-days",
];
export function angelcareStatic() {
  return [
    ...Object.keys(TITLES).flatMap((s) =>
      localized(
        (l) => "/angelcare-marketplace/" + l + (s ? "/" + s : ""),
        MIXED.has(s) ? ["fr"] : LOCALES,
      ),
    ),
    ...CHILDREN.flatMap((s) =>
      localized((l) => "/angelcare-marketplace/" + l + "/" + s, LOCALES),
    ),
    ...BUSINESS.flatMap((s) =>
      localized((l) => "/angelcare-marketplace/" + l + "/" + s, ["fr"]),
    ),
  ];
}
async function kidflixStatic(db: Db) {
  return (await kidflixAvailability(db)).locales.flatMap((l) =>
    add([
      entry("/kidflix/" + l),
      entry("/kidflix/" + l + "/explore"),
      ...FAMILIES.map((f) => entry("/kidflix/" + l + "/explore/" + f.key)),
    ]),
  );
}
export async function jobkixPage(db: Db, page: number) {
  const r = await db.rpc("jobkix_sitemap_page", { p_page: page });
  if (r.error) throw Error("INDEXING_JOBKIX_UNAVAILABLE");
  return sitemapPage(r.data);
}
function editorialQuery(db: Db, w: World, head = false) {
  return db
    .from("ac_seo_power_changes")
    .select(
      "id,published_at,project:ac_seo_power_projects!inner(world,origin,enabled),page:ac_seo_power_pages!ac_seo_power_changes_page_id_fkey!inner(path,kind,published_change_id,indexable,http_status)",
      { count: "exact", head },
    )
    .eq("project.world", w)
    .eq("project.enabled", true)
    .eq("page.kind", "landing")
    .eq("page.indexable", true)
    .eq("page.http_status", 200)
    .eq("state", "published")
    .not("verified_at", "is", null);
}
async function editorialCount(db: Db, w: World) {
  const r = await editorialQuery(db, w, true);
  if (r.error && ["42P01", "PGRST205"].includes(r.error.code)) return 0;
  if (r.error || !Number.isSafeInteger(r.count))
    throw Error("INDEXING_EDITORIAL_UNAVAILABLE");
  return r.count!;
}
async function editorialEntries(db: Db, w: World, page: number) {
  return add(
    (
      await result(
        editorialQuery(db, w)
          .order("id")
          .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1),
      )
    ).map((v) =>
      v.page.published_change_id === v.id && v.project.origin === ORIGIN
        ? entry(v.page.path, v.published_at)
        : null,
    ),
  );
}
export async function sourceManifest(
  world?: World,
): Promise<{ parts: Part[]; generatedAt: string }> {
  const db = await createServiceClient();
  async function one(w: World): Promise<Part[]> {
    if (w === "angelcare") {
      const [cms, n, c, e] = await Promise.all([
        territory(db).then((t) => cmsMode(db, t)),
        count(offers(db, true).limit(1)),
        count(
          db
            .from("angelcare_marketplace_catalog_categories")
            .select("id", { count: "exact", head: true })
            .eq("status", "published")
            .eq("visible", true),
        ),
        editorialCount(db, w),
      ]);
      return [
        { world: w, key: "static", sourceRows: angelcareStatic().length },
        ...partitions(w, "cms", cms.total),
        ...partitions(w, "offers", n),
        ...partitions(w, "categories", c),
        ...partitions(w, "editorial", e),
      ];
    }
    if (w === "kidflix") {
      const [v, e] = await Promise.all([
          kidflixAvailability(db),
          editorialCount(db, w),
        ]),
        counts = await Promise.all(
          v.locales.map(async (l) => ({
            locale: l,
            total: await count(experiences(db, v.root, l, true)),
          })),
        );
      return [
        {
          world: w,
          key: "static",
          sourceRows: counts.length * (FAMILIES.length + 2),
        },
        ...counts.flatMap((k) =>
          partitions(w, "experiences-" + k.locale, k.total),
        ),
        ...partitions(w, "editorial", e),
      ];
    }
    if (w === "sanila")
      return [
        { world: w, key: "static", sourceRows: (await sanilaEntries()).length },
      ];
    const [jobs, e] = await Promise.all([
      jobkixPage(db, 1),
      editorialCount(db, w),
    ]);
    return [
      ...partitions(w, "editorial", e),
      ...Array.from({ length: Math.ceil(jobs.total / 1000) }, (_, i) => ({
        world: w,
        key: "jobs-" + (i + 1),
        sourceRows: Math.min(1000, jobs.total - i * 1000),
      })),
    ];
  }
  return {
    parts: (
      await Promise.all(
        (world
          ? [world]
          : (["angelcare", "kidflix", "sanila", "jobkix"] as World[])
        ).map(one),
      )
    ).flat(),
    generatedAt: new Date().toISOString(),
  };
}
export async function sourceEntries(w: World, key: string): Promise<Entry[]> {
  const db = await createServiceClient();
  if (key === "static") {
    if (w === "angelcare") return angelcareStatic();
    if (w === "kidflix") return kidflixStatic(db);
    if (w === "sanila") return sanilaEntries();
  }
  const m =
    /^(cms|offers|categories|editorial|experiences-(?:fr|en|ar)|jobs)-(0|[1-9][0-9]*)$/.exec(
      key,
    );
  if (!m || !Number.isSafeInteger(Number(m[2])))
    throw Error("INDEXING_PART_NOT_FOUND");
  const n = Number(m[2]);
  if (m[1] === "editorial" && w !== "sanila") return editorialEntries(db, w, n);
  if (w === "angelcare") {
    if (m[1] === "cms") return cmsEntries(db, n);
    if (m[1] === "offers") return offerEntries(db, n);
    if (m[1] === "categories") return categoryEntries(db, n);
  }
  if (w === "kidflix" && m[1].startsWith("experiences-"))
    return experienceEntries(db, m[1].slice(12), n);
  if (w === "jobkix" && m[1] === "jobs" && n > 0)
    return add(
      (await jobkixPage(db, n)).items.map((r) =>
        safeSitemapPath(r.path) ? entry(String(r.path), r.modified) : null,
      ),
    );
  throw Error("INDEXING_PART_NOT_FOUND");
}
