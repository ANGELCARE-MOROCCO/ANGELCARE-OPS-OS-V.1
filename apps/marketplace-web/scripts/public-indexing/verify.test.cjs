const assert = require("node:assert/strict"),
  { test } = require("node:test"),
  fs = require("node:fs"),
  path = require("node:path"),
  Module = require("node:module"),
  ts = require("typescript");
const app = path.resolve(__dirname, "../..");
function load(relative, stubs = {}) {
  const file = path.join(app, relative),
    m = new Module(file, module);
  m.filename = file;
  m.paths = module.paths;
  m.require = (name) => {
    if (Object.hasOwn(stubs, name)) return stubs[name];
    if (name === "server-only") return {};
    if (name.startsWith("./") || name.startsWith("../"))
      return load(
        path.relative(app, path.resolve(path.dirname(file), name)) + ".ts",
        stubs,
      );
    return require(name);
  };
  const r = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    fileName: file,
    reportDiagnostics: true,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  assert.equal(
    (r.diagnostics || []).filter(
      (d) => d.category === ts.DiagnosticCategory.Error,
    ).length,
    0,
  );
  m._compile(r.outputText, file);
  return m.exports;
}
const p = load("angelcare-marketplace/public-indexing/policy.ts");
test("canonical authority consolidates both entry points and rejects private, forged and encoded paths", () => {
  assert.equal(
    p.canonicalUrl("https://angelcarehub.com/kidflix/en"),
    p.ORIGIN + "/kidflix/en",
  );
  for (const v of [
    "https://localhost:3000/kidflix/en",
    "https://evil.test/kidflix/en",
    "https://user@my.angelcarehub.com/kidflix/en",
    "http://my.angelcarehub.com/kidflix/en",
    "/kidflix/en?q=x",
    "/kidflix/en#x",
    "/kidflix/en/%252fadmin",
    "/angelcare-marketplace/fr/account/orders",
    "/angelcare-marketplace/fr/sanila/demo-access",
    "/jobkix/en/candidate/profile",
    "/angelcare-marketplace/fr/family/request",
  ])
    assert.equal(p.canonicalUrl(v), null, v);
});
test("native metadata needs no editorial approval; explicit noindex is preserved", () => {
  const v = p.canonicalMetadata("/kidflix/en", {
    title: "Hello",
    alternates: { languages: { en: "/kidflix/en", fr: "/kidflix/fr" } },
  });
  assert.equal(v.alternates.canonical, p.ORIGIN + "/kidflix/en");
  assert.equal(v.alternates.languages.fr, p.ORIGIN + "/kidflix/fr");
  const excluded = { robots: { index: false, follow: true } };
  assert.equal(p.canonicalMetadata("/kidflix/en", excluded), excluded);
});
test("XML is escaped, deduplicated and constrained; lastmod is the real content date", () => {
  const e = p.entry("/kidflix/en/experience/kf-425", "2026-12-13T00:00:00Z", {
      en: "/kidflix/en/experience/kf-425",
      fr: "/kidflix/fr/experience/kf-425",
    }),
    x = p.urlset([e, e]);
  assert.equal((x.match(/<url>/g) || []).length, 1);
  assert.match(x, /2026-12-13T00:00:00.000Z/);
  assert.match(x, /hreflang="fr"/);
  assert.equal(p.modified("bad"), undefined);
  assert.equal(p.xml('a&b<"'), "a&amp;b&lt;&quot;");
  assert.throws(
    () =>
      p.indexXml(
        Array.from({ length: 50001 }, () => ({
          world: "kidflix",
          key: "static",
        })),
      ),
    /PROTOCOL_LIMIT/,
  );
});
test("million-row inventory is completely partitioned; master points directly to leaves", () => {
  const parts = p.partitions("kidflix", "experiences-en", 1000001);
  assert.equal(parts.length, 2001);
  assert.equal(parts.at(-1).sourceRows, 1);
  const x = p.indexXml(parts);
  assert.match(x, /experiences-en-2000.xml/);
  assert.doesNotMatch(x, /localhost|api\/|sitemap.xml/);
});
function runtime(fail = false) {
  let calls = 0;
  const r = load("angelcare-marketplace/public-indexing/runtime.ts", {
    "./sources": {
      sourceManifest: async (w) => {
        calls++;
        if (fail) throw Error("database unavailable");
        return {
          parts: [{ world: "kidflix", key: "static", sourceRows: 1 }],
          generatedAt: "now",
        };
      },
      sourceEntries: async () => [p.entry("/kidflix/en")],
      resourceLanguages: async () => ({}),
    },
    "next/cache": { unstable_cache: (f) => f },
  });
  return { r, calls: () => calls };
}
test("sitemap handlers use canonical origin without feature flags and reject unknown sections", async () => {
  const { r } = runtime();
  assert.match(
    await (await r.sitemapIndex("kidflix")).text(),
    /https:\/\/my.angelcarehub.com\/sitemaps\/kidflix\/static.xml/,
  );
  assert.equal((await r.sitemapPart("kidflix", "static.xml")).status, 200);
  assert.equal((await r.sitemapPart("kidflix", "missing-0.xml")).status, 404);
  assert.equal((await r.sitemapPart("evil", "static.xml")).status, 404);
});
test("cold source failures retry and return 503 rather than successful empty XML", async () => {
  const { r, calls } = runtime(true),
    v = await r.sitemapIndex();
  assert.equal(v.status, 503);
  assert.equal(v.headers.get("Cache-Control"), "no-store");
  assert.equal(calls(), 2);
  assert.equal((await r.indexingStatus()).status, 503);
});
function sources(fixture = {}) {
  const calls = [],
    db = { from: (t) => q(t), rpc: (t, a, options) => q(t, a, options) };
  function q(table, args, options) {
    const ops = [];
    const query = new Proxy(
      {},
      {
        get(_, key) {
          if (key === "then")
            return (resolve) => {
              calls.push({ table, args, ops, options });
              resolve(
                fixture.reply?.(table, args, ops, options) || {
                  data: [],
                  count: 0,
                  error: null,
                },
              );
            };
          return (...a) => {
            ops.push([key, ...a]);
            return query;
          };
        },
      },
    );
    return query;
  }
  const mod = load("angelcare-marketplace/public-indexing/sources.ts", {
    "@/lib/supabase/server": { createServiceClient: async () => db },
    "../kidflix/catalogue": { WORLDS: [{ key: "printables" }] },
    "../sanila-public/content": {
      SANILA_PUBLIC_PAGES: [{ slug: "accueil" }, { slug: "product" }],
      sanilaHref: (s) =>
        "/angelcare-marketplace/fr/sanila" + (s === "accueil" ? "" : "/" + s),
    },
    "../sanila-world/repository": {
      getSanilaWorldState: async () =>
        fixture.state || { pages: {}, publishedAt: null },
    },
    "../sanila-world/world-engine": {
      SANILA_LOCKED_ROUTES: new Set(["connexion"]),
    },
    "../jobkix/sitemap": { safeSitemapPath: (x) => x, sitemapPage: (x) => x },
  });
  return { mod, calls };
}
test("Sanila exposes published custom pages and native fallbacks, while respecting noindex and withdrawals", async () => {
  const { mod } = sources({
      state: {
        publishedAt: "2026-12-13T00:00:00Z",
        pages: {
          product: { publishedData: {}, seo: { noindex: true } },
          custom: { slug: "custom", isCustom: true, publishedData: {} },
          draft: { slug: "draft", isCustom: true },
          paused: {
            slug: "paused",
            isCustom: true,
            publishedData: {},
            pausedAt: "now",
          },
        },
      },
    }),
    urls = (await mod.sanilaEntries()).map((e) => e.loc);
  assert.ok(urls.some((u) => u.endsWith("/custom")));
  assert.ok(urls.some((u) => u.endsWith("/sanila")));
  assert.ok(!urls.some((u) => /product|draft|paused/.test(u)));
});
test("KidFlix uses active public editions, scope joins and bounded pages beyond the old catalogue ceiling", async () => {
  const { mod, calls } = sources({
    reply: (t) =>
      t === "ac_dce_records"
        ? {
            data: { id: "home", tenant_id: null, territory_id: "MA" },
            error: null,
          }
        : t === "ac_dce_editions"
          ? {
              data: [
                {
                  record_id: "r1",
                  record: { key: "kf-425" },
                  release: {
                    record_id: "r1",
                    editionLocale: "en",
                    published_at: "2026-12-13T00:00:00Z",
                  },
                },
              ],
              error: null,
            }
          : null,
  });
  const v = await mod.sourceEntries("kidflix", "experiences-en-2001");
  assert.equal(v[0].loc, p.ORIGIN + "/kidflix/en/experience/kf-425");
  const q = calls.find((c) => c.table === "ac_dce_editions");
  assert.deepEqual(
    q.ops.find((o) => o[0] === "range"),
    ["range", 1000500, 1000999],
  );
  for (const f of ["tenant_id", "record.tenant_id", "release.tenant_id"])
    assert.ok(q.ops.some((o) => o[0] === "is" && o[1] === f && o[2] === null));
  assert.ok(
    q.ops.some(
      (o) => o[0] === "eq" && o[1] === "release.state" && o[2] === "published",
    ),
  );
});

test("CMS sitemap uses published routing fields when an older immutable snapshot omits locale and slug", async () => {
  const { mod } = sources({
    reply: (table, args, ops) => {
      if (table === "angelcare_marketplace_territories")
        return { data: { id: "MA" }, error: null };
      if (table === "angelcare_marketplace_cms_pages") {
        if (ops.some((o) => o[0] === "select" && o[2]?.head))
          return { count: 1, data: [], error: null };
        return {
          count: 1,
          error: null,
          data: [
            {
              id: "page",
              locale: "en",
              slug: "unpublished-draft",
              published_locale: "fr",
              published_slug: "learning-at-home-guide",
              published_revision_id: "revision",
              sensitive: false,
            },
          ],
        };
      }
      if (table === "angelcare_marketplace_cms_revisions")
        return {
          error: null,
          data: [
            {
              id: "revision",
              page_id: "page",
              page_snapshot: { title: "Published guide" },
              created_at: "2026-12-01T00:00:00Z",
            },
          ],
        };
    },
  });
  const urls = await mod.sourceEntries("angelcare", "cms-0");
  assert.equal(urls.length, 1);
  assert.equal(
    urls[0].loc,
    p.ORIGIN + "/angelcare-marketplace/fr/learning-at-home-guide",
  );
  assert.equal(urls[0].lastmod, "2026-12-01T00:00:00.000Z");
});

// Production incident: HEAD on ac_owc_discovery_r5 returned HTTP 400 without a count;
// POST with JSON null arguments returned an exact count of 402 and one row.
test("Marketplace offer count uses POST with native null arguments and a bounded exact-count request", async () => {
  const { mod, calls } = sources({
    reply: (table, args, ops, options) => {
      if (table !== "ac_owc_discovery_r5") return null;
      if (options?.head !== false) return { data: null, count: null, error: null };
      return { data: [{ id: "offer" }], count: 402, error: null };
    },
  });
  const manifest = await mod.sourceManifest("angelcare");
  assert.deepEqual(manifest.parts.filter((v) => v.key.startsWith("offers-")), [
    { world: "angelcare", key: "offers-0", sourceRows: 402 },
  ]);
  const call = calls.find((v) => v.table === "ac_owc_discovery_r5");
  assert.deepEqual(call.args, { p_country: null, p_territory_code: null, p_territory_id: null, p_native_all: true });
  assert.deepEqual(call.options, { count: "exact", head: false });
  assert.deepEqual(call.ops, [["select", "id"], ["eq", "status", "published"], ["limit", 1]]);
  await mod.sourceEntries("angelcare", "offers-0");
  const leaf = calls.filter((v) => v.table === "ac_owc_discovery_r5").at(-1);
  assert.deepEqual(leaf.ops.find((v) => v[0] === "range"), ["range", 0, 499]);
  assert.ok(!leaf.ops.some((v) => v[0] === "limit"));
});
test("Marketplace count missing even over POST fails closed rather than silently omitting published offers", async () => {
  const { mod } = sources({ reply: (table) => table === "ac_owc_discovery_r5" ? { count: null, data: null, error: null } : null });
  await assert.rejects(mod.sourceManifest("angelcare"), /INDEXING_COUNT_FAILED:NO_COUNT/);
});
