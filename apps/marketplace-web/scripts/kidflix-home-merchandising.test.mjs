import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { copy, HOME_RAIL_LIMIT, LEGACY_HOME_ORDER, MAGAZINE_HOME_ORDER, ART_PLACEMENTS, cataloguePages, magazineOrder, shelfRows, hasPublishedHero, upgradeHomeText } from "../angelcare-marketplace/kidflix/home-merchandising/model.ts";

const resource = (suffix, patch = {}) => ({ id: suffix, releaseId: "published-" + suffix, key: "angelcare-fc2022-" + suffix, family: "visual-cards", title: suffix, summary: "", image: "/published-cover.webp", imageAlt: "", audience: "child", ageMin: 2, ageMax: 8, duration: 5, difficulty: "confident", subject: "", skills: [], formats: [], publishedAt: "2026-12-03", intent: ["learn"], collection: [], ...patch });
const loaded = new Map();
function pureModule(relative) {
  const url = new URL("../angelcare-marketplace/kidflix/" + relative, import.meta.url);
  if (loaded.has(url.href)) return loaded.get(url.href).exports;
  const module = { exports: {} }; loaded.set(url.href, module);
  const source = readFileSync(url, "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
  new Function("exports", "module", "require", js)(module.exports, module, name => {
    // The production cache module's server-only marker has no behavior in this server-side test.
    if (relative === "format-projection-server.ts" && name === "server-only") return {};
    assert.ok(name.startsWith("."), "Pure native model test does not load application services");
    const dependency = new URL(name + ".ts", url);
    const prefix = new URL("../angelcare-marketplace/kidflix/", import.meta.url).href;
    return pureModule(dependency.href.slice(prefix.length));
  });
  return module.exports;
}

test("all public copy has non-empty English, French and Arabic editions", () => {
  for (const [key, tri] of Object.entries(copy)) {
    assert.equal(tri.length, 3, key);
    assert.ok(tri.every(value => value.trim()), key);
    assert.match(tri[2], /[\u0600-\u06ff]/u, key);
  }
});

test("animal shelf resolves real source keys in approved order and preserves native records", () => {
  const asia = resource("zoology-03"), africa = resource("geography-13"), europe = resource("geography-14");
  const rows = [asia, resource("general-knowledge-04"), africa, europe, asia];
  const result = shelfRows(rows, "animals");
  assert.deepEqual(result.map(r => r.key), [africa.key, asia.key, europe.key]);
  assert.equal(result[0], africa);
  assert.equal(rows.length, 5);
});

test("language-specific alphabet identities are supported without manufacturing translations", () => {
  for (const suffix of ["language-01", "language-02", "language-03"]) {
    const r = resource(suffix);
    assert.equal(shelfRows([r], "basics")[0], r);
  }
});

test("blank taxonomy and an empty catalogue never produce fake experience cards", () => {
  assert.deepEqual(shelfRows([], "animals"), []);
  assert.deepEqual(shelfRows([resource("unknown")], "world"), []);
  assert.deepEqual(shelfRows([resource("geography-13", { family: "documents" })], "animals"), []);
});

test("published editorial placements and real subjects can add future resources", () => {
  const assigned = resource("future", { collection: ["home:animals"] });
  const classified = resource("classified", { subject: "Zoologie" });
  assert.deepEqual(shelfRows([assigned, classified], "animals"), [assigned, classified]);
});

test("every rail caps at 20 distinct records, including large future collections", () => {
  const rows = Array.from({ length: 35 }, (_, i) => resource("future-" + i, { collection: ["home:animals"] }));
  for (const key of ["animals", "more", "also"]) {
    const picked = shelfRows([...rows, rows[0]], key);
    assert.equal(picked.length, HOME_RAIL_LIMIT);
    assert.equal(new Set(picked.map(row => row.key)).size, HOME_RAIL_LIMIT);
  }
  assert.equal(shelfRows(rows, "also")[0], rows[20]);
});

test("old factory order upgrades atomically; an operator's explicit visibility and ordering survives", () => {
  assert.deepEqual(magazineOrder(LEGACY_HOME_ORDER), [...MAGAZINE_HOME_ORDER]);
  assert.deepEqual(magazineOrder(["today", "worlds", "today"]), ["today", "worlds"]);
  assert.deepEqual(magazineOrder([]), []);
});

test("factory hero text matches the approved public/editor presentation while custom text survives", () => {
  assert.equal(upgradeHomeText("headline", "Grandes découvertes. Petits esprits heureux.", "fr"), copy.headline[1]);
  assert.equal(upgradeHomeText("eyebrow", "A little curiosity. Endless possibilities.", "en"), copy.eyebrow[0]);
  assert.equal(upgradeHomeText("headline", "Notre titre publié", "fr"), "Notre titre publié");
});

test("home loading requests remaining public pages rather than the six-per-family sample", () => {
  assert.deepEqual(cataloguePages(34), [2]);
  assert.deepEqual(cataloguePages(24), []);
  assert.deepEqual(cataloguePages(0), []);
  assert.deepEqual(cataloguePages(NaN), []);
  assert.equal(cataloguePages(1000000).length, 15);
});

test("operator-published hero assets keep their authority over the factory photo", () => {
  const edition = { gallery: [{ id: "default", desktop: "/kidflix/home-merchandising-r1/hero.webp", mobile: "/kidflix/home-merchandising-r1/hero.webp", focal: { x: 50, y: 50 }, mobileFocal: { x: 70, y: 50 } }], mediaBindings: {} };
  assert.equal(hasPublishedHero(edition), false);
  assert.equal(hasPublishedHero({ ...edition, mediaBindings: { "scene:default:desktop": "native-asset" } }), true);
  assert.equal(hasPublishedHero({ ...edition, mediaBindings: { hero: "native-asset" } }), true);
  assert.equal(hasPublishedHero({ ...edition, gallery: [{ ...edition.gallery[0], focal: { x: 40, y: 50 } }] }), true);
  assert.equal(hasPublishedHero({ gallery: [{ id: "custom", desktop: "https://example.com/operator.webp" }], mediaBindings: {} }), true);
});

test("Home Studio retains every new chapter and uses the same factory hero as the public template", () => {
  const content = readFileSync(new URL("../angelcare-marketplace/kidflix/home-reference/content.ts", import.meta.url), "utf8");
  const imagery = readFileSync(new URL("../angelcare-marketplace/kidflix/home-imagery.ts", import.meta.url), "utf8");
  assert.match(content, /HOME_SECTIONS = MAGAZINE_HOME_ORDER/);
  assert.match(content, /return e\.gallery\.length \? e\.gallery : defaultHomeGallery\(\)/);
  assert.match(imagery, /id: "home-merchandising-hero-r1"/);
  assert.match(imagery, /LEGACY_REFERENCE_HOME_SCENES/);
});

test("actual public/Studio normalization accepts the approved single hero in every language", () => {
  const catalogue = pureModule("catalogue.ts"), content = pureModule("home-reference/content.ts"), gallery = pureModule("gallery-contract.ts");
  for (const locale of ["en", "fr", "ar"]) {
    const normalized = catalogue.normalizeEdition(catalogue.defaultHome(locale).edition, locale);
    assert.equal(normalized.gallery.length, 1);
    assert.equal(gallery.validateGallery(normalized.gallery, 12).length, 1);
    assert.equal(normalized.hero, "/kidflix/home-merchandising-r1/hero.webp");
    assert.deepEqual(content.homeScenes(normalized), normalized.gallery);
    assert.ok(normalized.sections.every(key => content.HOME_SECTIONS.includes(key)));
    assert.throws(() => gallery.validateGallery(normalized.gallery), "Other storefronts still require three scenes");
  }
});

test("actual normalization upgrades the old factory gallery but preserves bound operator galleries", () => {
  const catalogue = pureModule("catalogue.ts"), editorial = pureModule("editorial.ts");
  const old = editorial.defaultGallery("home");
  const edition = { ...catalogue.defaultHome("fr").edition, gallery: old };
  assert.equal(catalogue.normalizeEdition(edition, "fr").gallery.length, 1);
  const preserved = catalogue.normalizeEdition({ ...edition, mediaBindings: { ["scene:" + old[0].id + ":desktop"]: "11111111-1111-4111-8111-111111111111" } }, "fr");
  assert.deepEqual(preserved.gallery, old);
});

function actualLoader(getHome, getCatalogue) {
  const source = readFileSync(new URL("../angelcare-marketplace/kidflix/server.ts", import.meta.url), "utf8");
  const tree = ts.createSourceFile("server.ts", source, ts.ScriptTarget.Latest, true);
  const node = tree.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === "loadHome");
  assert.ok(node, "Read the actual public home loader, not a copied test implementation");
  const js = ts.transpileModule(node.getText(tree).replace(/^export\s+/, ""), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
  const { createFormatProjectionCache } = pureModule("format-projection-server.ts");
  const { settledCataloguePages } = pureModule("bounded-catalogue.ts");
  return new Function("getHome", "getCatalogue", "defaultHome", "emptyCatalogue", "cataloguePages", "createFormatProjectionCache", "settledCataloguePages", js + ";return loadHome;")(
    getHome, getCatalogue, () => ({ edition: { featured: [] } }), { rows: [], total: 0 }, cataloguePages, createFormatProjectionCache, settledCataloguePages,
  );
}

test("actual home loader retrieves the second page and retains real catalogue metadata", async () => {
  const first = resource("language-02"), second = resource("geography-01"), calls = [];
  const loader = actualLoader(async () => ({ edition: { featured: [] } }), async (host, locale, filters = {}, home, projection) => {
    calls.push({ host, locale, filters, home, projection });
    return { rows: [filters.page === "2" ? second : first], total: 34, counts: { "visual-cards": 32, documents: 2 } };
  });
  const result = await loader("my.angelcarehub.com", "ar");
  assert.deepEqual(result.catalogue.rows, [first, second]);
  assert.equal(result.catalogue.total, 34);
  assert.ok(calls.every(call => call.locale === "ar" && call.host === "my.angelcarehub.com" && call.home !== true));
  assert.deepEqual(calls[1].filters, { page: "2" });
  assert.equal(calls[0].home, false);
  assert.ok(calls[0].projection.releases instanceof Map);
  assert.ok(calls[0].projection.media instanceof Map);
  assert.equal(calls[0].projection, calls[1].projection, "One projection cache across catalogue pages");
});

test("actual loader preserves available releases and signals a partial read instead of fabricating cards", async () => {
  const first = resource("language-02");
  const loader = actualLoader(async () => ({ edition: { featured: [] } }), async (_host, _locale, filters = {}) => {
    if (filters.page) throw Error("Fixture page unavailable");
    return { rows: [first], total: 34 };
  });
  const result = await loader("my.angelcarehub.com", "fr");
  assert.deepEqual(result.catalogue.rows, [first]);
  assert.equal(result.catalogue.error, true);
});

test("home loader shares projection with featured pages but isolates concurrent page requests", async () => {
  const calls = [];
  const loader = actualLoader(async () => ({ edition: { featured: ["featured-key"] } }), async (host, locale, filters = {}, home, projection) => {
    calls.push({ host, locale, filters, home, projection });
    return { rows: [resource(locale + (filters.keys ? "-featured" : "-" + (filters.page || "1")))], total: 34 };
  });
  const [en, fr] = await Promise.all([loader("my.angelcarehub.com", "en"), loader("my.angelcarehub.com", "fr")]);
  for (const locale of ["en", "fr"]) {
    const group = calls.filter(c => c.locale === locale);
    assert.equal(group.length, 3);
    assert.ok(group.every(c => c.projection === group[0].projection && c.home === false));
    assert.ok(group.some(c => c.filters.keys === "featured-key"));
  }
  assert.notEqual(calls.find(c => c.locale === "en").projection, calls.find(c => c.locale === "fr").projection);
  assert.equal(en.catalogue.rows.length, 3);
  assert.equal(fr.catalogue.rows.length, 3);
});

test("new hardcoded photographic placements have stable distinct imagery identities", () => {
  assert.equal(ART_PLACEMENTS.length, 6);
  assert.equal(new Set(ART_PLACEMENTS.map(slot => slot.slot)).size, 6);
  assert.ok(ART_PLACEMENTS.every(slot => slot.section && slot.label));
});
