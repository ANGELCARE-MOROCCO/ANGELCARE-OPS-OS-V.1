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
const app = path.resolve(__dirname, "../.."),
  { fixture } = require("./fixture.ts"),
  r = require("../../angelcare-marketplace/category-native-experience/service-request.ts"),
  model = require("../../angelcare-marketplace/customer-experience/approved-service-configurator/model.ts"),
  fields = require("../../angelcare-marketplace/customer-experience/configuration-fields.ts"),
  {
    validateCategoryNativeConfiguration,
  } = require("../../angelcare-marketplace/category-native-experience/validation.ts");
test("public service request does not require unpublished catalogue-authoring fields", () => {
  const { data } = fixture();
  assert.equal(
    validateCategoryNativeConfiguration(data.schema, {}).valid,
    false,
  );
  const result = r.serviceRequestValidation(
    data.schema,
    r.sourceValues(data),
    [],
    [],
    {
      requestedDate: "2026-12-20",
      requestedTime: "09:30",
      duration: "8 h",
      city: "Casablanca",
      childrenCount: 2,
    },
  );
  assert.equal(result.valid, true);
  for (const k of [
    "requestedDate",
    "requestedTime",
    "duration",
    "city",
    "childrenCount",
  ])
    assert.ok(result.normalized[k]);
  assert.deepEqual(result.normalized.schedule, { time: "09:30" });
  assert.equal(
    validateCategoryNativeConfiguration(data.schema, {}).valid,
    false,
  );
});
test("request cannot override publisher age, price, capacity or policy", () => {
  const { data } = fixture(),
    source = { ...r.sourceValues(data), children_max: 2, price_amount: 400 };
  const result = r.serviceRequestValidation(data.schema, source, [], [], {
    children_max: 99,
    price_amount: 0,
    cancellation_policy_key: "forged",
  });
  assert.equal(result.normalized.children_max, 2);
  assert.equal(result.normalized.price_amount, 400);
  assert.notEqual(result.normalized.cancellation_policy_key, "forged");
});
test("only offered optional capabilities and published subset choices become inputs", () => {
  const { data } = fixture("en", "recurring"),
    available = fields.customerConfigurationFields(data);
  assert.deepEqual(
    available.find((f) => f.field_key === "available_days").allowed_values,
    ["monday", "wednesday"],
  );
  assert.deepEqual(
    available.find((f) => f.field_key === "activity_options").allowed_values,
    ["reading"],
  );
  assert.equal(
    available.some((f) => f.field_key === "bedtime_support_enabled"),
    false,
  );
  const result = r.serviceRequestValidation(
    data.schema,
    r.sourceValues(data),
    [],
    [],
    { recurrence_types: ["weekly"], available_days: ["monday", "sunday"] },
  );
  assert.equal(result.valid, false);
  assert.deepEqual(result.normalized.available_days, ["monday"]);
});
test("required native recurrence stays required while variants must be active and published", () => {
  const { data } = fixture("fr", "recurring");
  assert.equal(
    r.serviceRequestValidation(
      data.schema,
      r.sourceValues(data),
      data.variantGroups,
      data.variants,
      {},
    ).valid,
    false,
  );
  const result = r.serviceRequestValidation(
    data.schema,
    r.sourceValues(data),
    data.variantGroups,
    data.variants,
    { recurrence_types: ["weekly"], caregiver_language: "fr" },
  );
  assert.equal(result.valid, true);
  assert.equal(result.normalized.caregiver_language, "fr");
  assert.equal(
    r.serviceRequestValidation(
      data.schema,
      r.sourceValues(data),
      data.variantGroups,
      data.variants,
      { recurrence_types: ["weekly"], caregiver_language: "en" },
    ).valid,
    false,
  );
  assert.deepEqual(
    r.publishedServiceGroups(
      [{ ...data.variantGroups[0], values: ["fr", "en"] }],
      data.variants,
    )[0].values,
    ["fr"],
  );
});
test("invalid preferences cannot silently disappear into a valid request", () => {
  const { data } = fixture();
  for (const bad of [
    { requestedDate: "2026-02-30" },
    { requestedTime: "25:00" },
    { childrenCount: 100 },
    { childrenCount: 1.5 },
    { city: "a".repeat(101) },
  ])
    assert.equal(
      r.serviceRequestValidation(data.schema, r.sourceValues(data), [], [], bad)
        .valid,
      false,
    );
  assert.equal(
    r.serviceRequestValidation(data.schema, r.sourceValues(data), [], [], {})
      .valid,
    true,
  );
});
const session = (extra = {}) => ({
  status: "ready_for_review",
  validation: { valid: true },
  availability: { status: "available", authority: "provider" },
  priceSnapshot: {
    status: "valid",
    valid_until: new Date(Date.now() + 30000).toISOString(),
    pricing_source: "finance_price_rule",
    pricing_model: "fixed",
    grand_total: 450,
    currency_label: "Dh",
    evidence: {},
  },
  conversionSession: { expires_at: new Date(Date.now() + 60000).toISOString() },
  ...extra,
});
test("confirmation requires a fresh validated native session and snapshot", () => {
  assert.equal(model.verificationCurrent(session()), true);
  for (const change of [
    { status: "configuration_valid" },
    { validation: { valid: false } },
    { availability: null },
    { availability: { status: "unavailable" } },
    { priceSnapshot: null },
    { priceSnapshot: { ...session().priceSnapshot, status: "expired" } },
    {
      priceSnapshot: {
        ...session().priceSnapshot,
        valid_until: new Date(0).toISOString(),
      },
    },
    { conversionSession: { expires_at: new Date(0).toISOString() } },
  ])
    assert.equal(model.verificationCurrent(session(change)), false);
});
test("a starting price, hourly unit and quote never appear as final request totals", () => {
  assert.equal(model.checkedAmount(session(), true, "en"), "450 Dh");
  for (const pricing_model of [
    "starting_from",
    "hourly",
    "per_hour",
    "daily",
    "quote_only",
  ])
    assert.equal(
      model.checkedAmount(
        session({
          priceSnapshot: { ...session().priceSnapshot, pricing_model },
        }),
        true,
        "fr",
      ),
      "—",
    );
  assert.equal(model.checkedAmount(session(), false, "fr"), "—");
  assert.equal(
    model.checkedAmount(
      session({
        priceSnapshot: {
          ...session().priceSnapshot,
          status: "quote_required",
          grand_total: null,
        },
      }),
      true,
      "fr",
    ),
    "—",
  );
});
test("pending manual review and holds do not claim a guaranteed booking", () => {
  for (const l of ["fr", "en", "ar"]) {
    assert.ok(
      model.availabilityText(
        session({
          availability: { status: "hold_required", authority: "provider" },
        }),
        true,
        l,
      ),
    );
    assert.ok(
      model.availabilityText(
        session({
          availability: {
            status: "configuration_required",
            authority: "manual_review",
          },
        }),
        true,
        l,
      ),
    );
    assert.ok(model.serviceHeadline(fixture(l).view));
  }
});
test("source image authority excludes editorial images from actual service media", () => {
  const { view } = fixture("fr", "studio");
  view.media.unshift({
    id: "editorial",
    key: "editorial-guidance",
    type: "image",
    url: "/qa-editorial.jpg",
    alt: "",
  });
  assert.notEqual(model.requestMedia(view).url, "/qa-editorial.jpg");
  view.media = [];
  assert.equal(model.requestMedia(view), null);
});
test("existing shell, cards, product detail, checkout and native route/API wrappers remain byte-identical", () => {
  const baseline = require("./preserved-contract.json");
  for (const [file, hash] of Object.entries(baseline))
    assert.equal(
      crypto
        .createHash("sha256")
        .update(fs.readFileSync(path.join(app, file)))
        .digest("hex"),
      hash,
      file,
    );
});

test("cancellation ribbon uses only a fully matched published rule", () => {
  const { view } = fixture();
  assert.equal(model.cancellationWindows(view).length, 3);
  assert.ok(model.cancellationWindows(view)[1].label.includes("50"));
  assert.ok(model.cancellationWindows(view)[2].label.includes("100"));
  view.conditions = view.conditions.filter(
    (f) => !/cancellation|annulation/.test(f.key),
  );
  assert.deepEqual(model.cancellationWindows(view), []);
});
test("clearing optional preferences replaces old merged conversion values", () => {
  const { data } = fixture();
  const result = r.serviceRequestValidation(
    data.schema,
    r.sourceValues(data),
    [],
    [],
    {
      requestedDate: "",
      requestedTime: "",
      city: "",
      duration: "",
      childrenCount: "",
    },
  );
  assert.equal(result.valid, true);
  for (const key of [
    "requestedDate",
    "requestedTime",
    "city",
    "duration",
    "childrenCount",
  ])
    assert.equal(result.normalized[key], null);
  assert.deepEqual(result.normalized.schedule, {});
  assert.equal(
    r.serviceRequestValidation(
      data.schema,
      r.sourceValues(data),
      [],
      [],
      result.normalized,
    ).valid,
    true,
  );
});
