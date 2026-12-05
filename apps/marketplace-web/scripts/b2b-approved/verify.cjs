const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("fs"),
  path = require("path"),
  crypto = require("crypto"),
  ts = require("typescript");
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
  p = require("../../angelcare-marketplace/b2b-commerce-experience/approved-detail/projection.ts"),
  intent = require("../../angelcare-marketplace/atomic-offer-experience/journey-intent.ts"),
  scope = require("../../angelcare-marketplace/atomic-offer-experience/b2b-intent.ts"),
  selection = require("../../angelcare-marketplace/atomic-offer-experience/selection.ts");
test("published B2B price, facts, modules, privacy and deliverables remain source-bound", () => {
  const { view: v } = fixture();
  assert.equal(v.price, "Sur devis");
  assert.equal(v.reference, "CAT-CB979E0912");
  assert.equal(p.offerModules(v).length, 8);
  assert.equal(p.deliverables(v).length, 8);
  assert.equal(p.fact(v, "employee_population"), "500");
  assert.equal(p.fact(v, "site_minimum"), "1");
  assert.match(p.fact(v, "company_billing_cycle"), /Trimestrielle/);
  assert.match(p.leadTime(v), /45/);
  assert.match(p.fact(v, "privacy_boundary"), /individuelle/);
  assert.equal(v.rating, null);
  assert.equal(v.reviewCount, null);
});
test("request preferences are bounded and never gain catalogue authority", () => {
  const value = scope.normalizeB2BRequest({
    siteCount: 3,
    population: 450,
    targetDate: "2026-12-20",
    locations: "QA City",
    priorities: ["home-childcare-one-time", "home-childcare-one-time"],
    secret: "NO",
    price_amount: 1,
    availability_status: "available",
    approved: true,
  });
  assert.deepEqual(value.priorities, ["home-childcare-one-time"]);
  assert.equal(value.siteCount, 3);
  assert.equal(value.population, 450);
  for (const k of ["secret", "price_amount", "availability_status", "approved"])
    assert.ok(!(k in value));
  assert.ok(
    !scope.normalizeB2BRequest({ targetDate: "2026-02-31" }).targetDate,
  );
  assert.ok(
    !scope.normalizeB2BRequest({ siteCount: -1, population: Infinity })
      .siteCount,
  );
  assert.equal(
    scope.normalizeB2BRequest({ budget: "x".repeat(1000) }).budget.length,
    240,
  );
});
test("nested B2B scope survives the actual bounded URL selection transport", () => {
  const value = {
    organizationName: "QA Org",
    projectBrief: "QA Brief",
    b2bScope: {
      siteCount: 2,
      priorities: ["home-childcare-one-time"],
      locations: "QA City",
      internal_token: "NO",
    },
    arbitrary: { data: "NO" },
  };
  const href = selection.selectionHref(
      "/angelcare-marketplace/fr/quotation/offer",
      value,
    ),
    restored = selection.selectionFromSearch(
      new URL(href, "https://qa.test").search,
      new Set(["organizationName", "projectBrief", "b2bScope"]),
    );
  assert.equal(restored.b2bScope.siteCount, 2);
  assert.equal(restored.b2bScope.locations, "QA City");
  assert.ok(!restored.b2bScope.internal_token);
  assert.ok(!selection.cleanSelection(value).arbitrary);
});
test("all nine B2B schemas persist request scope; non-B2B intents stay unchanged", () => {
  for (const key of scope.B2B_SCHEMA_KEYS) {
    const { data } = fixture("fr", key),
      actual = intent.atomicJourneyIntent(data.schema, {
        organizationName: "QA Org",
        projectBrief: "QA",
        b2bScope: { siteCount: 2, budget: "QA budget" },
      });
    assert.equal(actual.b2bScope.siteCount, 2);
    assert.equal(actual.organizationName, "QA Org");
  }
  const { fixture: course } = require("../course-approved/fixture.ts");
  assert.ok(
    !intent.atomicJourneyIntent(course().data.schema, {
      b2bScope: { siteCount: 2 },
    }).b2bScope,
  );
  const {
    fixture: service,
  } = require("../service-configurator-approved/fixture.ts");
  assert.ok(
    !intent.atomicJourneyIntent(service().data.schema, {
      b2bScope: { siteCount: 2 },
    }).b2bScope,
  );
});
test("native module artwork exists; no raw operator policy tokens remain in readable facts", () => {
  const { view: v } = fixture();
  for (const m of p.offerModules(v)) {
    if (m.image)
      assert.ok(
        fs.existsSync(path.join(__dirname, "../../public", m.image)),
        m.image,
      );
  }
  for (const k of ["usage_limits", "employee_eligibility_rules"]) {
    const text = p.fact(v, k);
    assert.ok(!text.includes("corporate_cap_per_site_or_cohort"));
    assert.ok(!text.includes("aggregate_HR_reporting_only"));
  }
});
test("private fields and proofless credentials never become product claims", () => {
  const {
      buildB2BView,
    } = require("../../angelcare-marketplace/b2b-commerce-experience/model.ts"),
    { raw } = fixture();
  raw.content.fields.push({
    key: "internal_notes",
    label: "Private",
    value: "NO PRIVATE",
    section: "details",
  });
  raw.domainExtension.commercial.secret_token = "NO TOKEN";
  const v = buildB2BView(raw);
  assert.ok(!JSON.stringify(v).includes("NO PRIVATE"));
  assert.ok(!JSON.stringify(v).includes("NO TOKEN"));
  assert.equal(v.proof.length, 0);
});
test("public header/footer, native cards, ownership and conversion APIs remain unchanged", () => {
  for (const [file, hash] of Object.entries(
    require("./preserved-contract.json"),
  ))
    assert.equal(
      crypto
        .createHash("sha256")
        .update(fs.readFileSync(path.join(__dirname, "../..", file)))
        .digest("hex"),
      hash,
      file,
    );
});

test("B2B validation protects published policy and only requires actual customer inputs",()=>{const {b2bRequestValidation}=require("../../angelcare-marketplace/category-native-experience/b2b-request.ts");const f=fixture();const result=b2bRequestValidation(f.data.schema,f.data.item.experience_configuration,{employee_population:1,pricing_mode:"fixed",company_billing_cycle:"monthly"});assert.equal(result.valid,true);assert.equal(result.normalized.employee_population,500);assert.equal(result.normalized.pricing_mode,"quote_only");assert.equal(result.normalized.company_billing_cycle,"quarterly");const custom=fixture("en","custom-managed-solution");const incomplete=b2bRequestValidation(custom.data.schema,custom.data.item.experience_configuration,{objectives:[]});assert.equal(incomplete.valid,false);assert.ok(incomplete.errors.objectives);});

// Published choices remain canonical while selectable options enter the native request.
test("native B2B options accept only published choices", () => {
  const { b2bRequestValidation } = require("../../angelcare-marketplace/category-native-experience/b2b-request.ts");
  const { data } = fixture();
  const schema = structuredClone(data.schema);
  schema.variant_groups = [{group_key:"qa_option",values:["published_a","published_b"],required:false}];
  const source = {...data.item.experience_configuration,qa_option:"published_a"};
  assert.equal(b2bRequestValidation(schema, source, {qa_option:"published_b"}).normalized.qa_option,"published_b");
  assert.equal(b2bRequestValidation(schema, source, {qa_option:"forged"}).normalized.qa_option,"published_a");
});
