const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  ts = require("typescript"),
  crypto = require("node:crypto");
require.extensions[".ts"] = (m, f) =>
  m._compile(
    ts.transpileModule(fs.readFileSync(f, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    }).outputText,
    f,
  );
const { fixture } = require("./fixture.ts"),
  p = require("../../angelcare-marketplace/service-commerce-experience/approved-detail/projection.ts"),
  {
    formatPrice,
    visible,
    validChoices,
  } = require("../../angelcare-marketplace/service-commerce-experience/model.ts"),
  {
    nativeDetailPath,
  } = require("../../angelcare-marketplace/atomic-dossier/contract.ts");
test("published advertised formats are display-only and do not invent native variants or prices", () => {
  const v = fixture();
  assert.deepEqual(p.announcedFormats(v), ["8 h", "12 h", "24 h"]);
  assert.deepEqual(v.duration, { values: [], min: null, max: null });
  assert.equal(v.choices.length, 0);
  assert.equal(v.plans.length, 0);
  assert.equal(formatPrice(v), "À partir de 400 Dh");
  assert.deepEqual(p.announcedFormats(fixture("fr", "recurring")), [
    "2h",
    "4h",
  ]);
});
test("hero uses real notice and non-medical scope and never invents age, zone, count or caregiver", () => {
  const v = fixture(),
    facts = p.heroFacts(v);
  assert.ok(facts.some((x) => x.key === "lead_time" && x.value === "4 h"));
  assert.ok(facts.some((x) => x.key === "non_medical"));
  assert.equal(v.children, null);
  assert.equal(v.coverage.length, 0);
  assert.equal(v.providers.length, 0);
  assert.ok(!facts.some((x) => /age|children|territory/.test(x.key)));
});
test("all seven inclusions, real preparation, policies and source-derived process are retained", () => {
  const v = fixture();
  assert.equal(
    p.inclusionRows(v).filter((x) => x.key.startsWith("inclusions-")).length,
    7,
  );
  assert.equal(p.briefGroups(v).flatMap((g) => g.items).length, 8);
  assert.equal(p.processSteps(v).length, 6);
  const groups = p.policyGroups(v);
  assert.equal(groups.cancellation.length, 1);
  assert.ok(groups.cancellation[0].value.includes("50%"));
  assert.ok(groups.exclusions[0].value.includes("jours fériés"));
  assert.equal(p.practicalQuestions(v).length, 3);
  assert.equal(p.routineLabels(v).length, 6);
});
test("private capability aliases are translated for customers without changing the source data", () => {
  const v = fixture(),
    text = p
      .inclusionRows(v)
      .map((x) => x.label + " " + x.value)
      .join(" ");
  assert.ok(!text.includes("advanced-childcare"));
  assert.ok(v.included.some((x) => x.label.includes("advanced-childcare")));
});
test("recurring selection authority, unavailable variants and request routing are preserved", () => {
  const v = fixture("fr", "recurring");
  assert.ok(!validChoices(v, { caregiver_language: "English" }));
  assert.ok(validChoices(v, { caregiver_language: "French" }));
  assert.match(nativeDetailPath(v.schemaKey, "fr", v.slug), /\/booking\//);
  assert.match(
    nativeDetailPath("home-childcare-one-time", "fr", v.slug),
    /\/booking\//,
  );
});
test("empty services never invent formats or facts, and keep a review section", () => {
  const v = fixture("fr", "missing");
  assert.deepEqual(p.announcedFormats(v), []);
  assert.equal(p.briefGroups(v).length, 0);
  assert.deepEqual(p.criticalAssets(v), []);
  assert.equal(v.canBook, false);
  assert.equal(visible(v, "reviews"), true);
  assert.equal(v.rating, null);
  assert.equal(v.reviewCount, null);
});
test("all three locales use the same truthful field and media boundaries", () => {
  for (const l of ["fr", "en", "ar"]) {
    const v = fixture(l);
    assert.ok(p.heroFacts(v).every((f) => f.label && f.value));
    assert.equal(p.criticalAssets(v).length, 1);
    assert.equal(v.currency, "Dh");
    assert.equal(p.policyGroups(v).scope.length, 2);
  }
});
test("native handlers and selection/booking/shared-shell contracts are preserved", () => {
  const manifest = require("./preserved-contract.json"),
    app = path.resolve(__dirname, "../.."),
    s = fs.readFileSync(
      path.join(
        app,
        "angelcare-marketplace/service-commerce-experience/ServiceCommerceExperience.tsx",
      ),
      "utf8",
    ),
    hash = (x) => crypto.createHash("sha256").update(x).digest("hex");
  assert.equal(
    hash(s.slice(s.indexOf(" function change("), s.indexOf(" const labels:"))),
    manifest.handlersSha256,
  );
  for (const [file, expected] of Object.entries(manifest.files)) {
    let source=fs.readFileSync(path.join(app,file),"utf8");
    // Retain the original pre-currency hash check, plus exact approved integration blobs.
    if(file.endsWith("/GlobalPublicShell.tsx")){
      const originalProvider='<MarketCurrencyProvider enabled={!preview}>';
      const seededProvider='<MarketCurrencyProvider enabled={!preview} seed={currencySeed}>';
      assert.ok(source.includes(originalProvider)||source.includes(seededProvider));
      if(source.includes(seededProvider)){
        assert.ok(source.includes('headers().then(countryForHeaders).then(({code})=>publicCurrency(code))'));
        assert.ok(source.includes('preview?Promise.resolve(null):headers()'));
        assert.ok(source.includes("import {publicCurrency} from '../../one-world-currency/public-projection'"));
        // The seeded shell must still pass the exact reviewed integration blob check below.
      }
      source=source.replace("import {MarketCurrencyProvider} from '../../one-world-currency/Runtime'\n","").replace(originalProvider,'').replace('</MarketCurrencyProvider>','');
    }
    require('../release/approved-integration-contract.cjs').assertPreserved(app,file,expected,source);
  }
});

test("format prices use only real matching published plans and range fields take precedence over prose", () => {
  const v = fixture("fr", "plans");
  assert.equal(p.publishedFormatPrice(v, "4 h"), "220 Dh");
  assert.equal(p.publishedFormatPrice(v, "2 h"), null);
  assert.deepEqual(p.announcedFormats(fixture("fr", "range")), []);
  v.plans.push({ ...v.plans[0], id: "conflict", price: 230 });
  assert.equal(p.publishedFormatPrice(v, "4h"), null);
});

test("all eleven native service schemas retain their existing booking/request destinations", () => {
  const schemas = require("../../angelcare-marketplace/atomic-dossier/schema-contracts.json");
  for (const [key, row] of Object.entries(schemas).filter(
    ([, r]) => r.domain === "service",
  )) {
    const href = nativeDetailPath(key, "fr", "source-offer");
    assert.ok(href.startsWith("/angelcare-marketplace/fr/"));
    assert.ok(href.endsWith("/source-offer"));
    assert.ok(
      href.includes(
        ["b2b_quote", "suitability_request"].includes(row.conversion)
          ? "/quotation/"
          : "/booking/",
      ),
    );
  }
});

test("a conditional plan price is not advertised as a universal duration price", () => {
  const v = fixture("fr", "plans");
  v.plans[0].configuration.caregiver_language = "French";
  assert.equal(p.publishedFormatPrice(v, "4h"), null);
});
