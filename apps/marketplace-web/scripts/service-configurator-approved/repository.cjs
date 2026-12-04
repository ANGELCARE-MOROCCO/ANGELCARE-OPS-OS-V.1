/* Actual repository handlers; isolated service client and conversion fixtures, no production writes. */
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("fs"),
  path = require("path"),
  os = require("os"),
  ts = require("typescript"),
  esbuild = require("esbuild");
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
  app = path.resolve(__dirname, "../.."),
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "service-api-"));
let repo, state;
function reset(mode = "published") {
  const { data } = fixture("fr", mode);
  state = {
    data,
    tables: {},
    conversions: new Map(),
    consents: [],
    received: 0,
  };
  state.catalog = {
    ...data.item,
    status: "published",
    name_fr: data.item.name,
    name_en: data.item.name,
    name_ar: data.item.name,
    short_description_fr: data.item.short_description,
    description_fr: data.item.description,
    experience_schema_key: data.schema.schema_key,
    experience_schema_version: 1,
    commercial_metadata: {},
    attributes: {},
    metadata: {},
    media: [],
    variants: data.variants.map((v) => ({
      ...v,
      variant_key: v.key,
      name_fr: v.name,
      price_delta: v.priceDelta,
      sort_order: v.sortOrder,
    })),
    availability: [{ available: true, capacity_limit: null }],
  };
  for (const table of [
    "angelcare_marketplace_experience_sessions",
    "angelcare_marketplace_experience_handover_events",
    "angelcare_marketplace_experience_configuration_snapshots",
    "angelcare_marketplace_experience_price_results",
    "angelcare_marketplace_experience_availability_results",
  ])
    state.tables[table] = [];
  global.__serviceRepositoryFixture = {
    db: { from: (table) => query(table) },
    discovery: async () => state.data.item,
    search: async () => ({ items: [] }),
    conversion: {
      createPublicConversionSession: async (input) => {
        let row = [...state.conversions.values()].find(
          (s) => s.key === input.idempotencyKey,
        );
        if (!row) {
          row = {
            id: crypto.randomUUID(),
            session_key: crypto.randomUUID(),
            key: input.idempotencyKey,
            configuration: input.initialConfiguration,
            identity_context: {},
            expires_at: new Date(Date.now() + 60000).toISOString(),
            status: "configuring",
          };
          state.conversions.set(row.session_key, row);
        }
        return structuredClone(row);
      },
      getPublicConversionSession: async (key) =>
        structuredClone(state.conversions.get(key)),
      updatePublicConversionSession: async (input) => {
        const row = state.conversions.get(input.sessionKey);
        Object.assign(row, {
          configuration: { ...row.configuration, ...input.configuration },
          identity_context: { ...row.identity_context, ...input.identity },
          status: input.status,
        });
        return structuredClone(row);
      },
      revalidateConversionPrice: async (input) => {
        const row = state.conversions.get(input.sessionKey);
        row.priceSnapshot = {
          id: crypto.randomUUID(),
          status: "valid",
          grand_total: 400,
          currency_label: "Dh",
          pricing_model: "starting_from",
          pricing_source: "catalog_fallback",
          valid_until: new Date(Date.now() + 30000).toISOString(),
          evidence: { catalogPriceMode: "starting_from" },
        };
        return structuredClone(row.priceSnapshot);
      },
      revalidateConversionAvailability: async (input) => {
        const row = state.conversions.get(input.sessionKey);
        row.availability_result = {
          status: "configuration_required",
          authority: "manual_review",
          quantity: 1,
          availableQuantity: null,
          sourceId: null,
          startsAt: null,
          endsAt: null,
          reason: "QA operational review",
          evidence: {},
        };
        return structuredClone(row.availability_result);
      },
      recordConversionConsent: async (input) => state.consents.push(input),
      confirmPublicConversion: async (input) => {
        const row = state.conversions.get(input.sessionKey);
        if (!row.outcome) {
          state.received++;
          row.outcome = {
            id: crypto.randomUUID(),
            public_reference: "QA-REAL-REPOSITORY-REFERENCE",
            status: "submitted",
            canonical_object_type: "family_request",
            canonical_object_id: crypto.randomUUID(),
          };
        }
        return structuredClone(row.outcome);
      },
    },
  };
}
function query(table) {
  let operation = "read",
    payload,
    filters = [];
  const q = {
    select() {
      return q;
    },
    eq(k, v) {
      filters.push([k, v]);
      return q;
    },
    order() {
      return q;
    },
    limit() {
      return q;
    },
    or() {
      return q;
    },
    insert(v) {
      operation = "insert";
      payload = v;
      return q;
    },
    update(v) {
      operation = "update";
      payload = v;
      return q;
    },
    single() {
      return execute(true);
    },
    maybeSingle() {
      return execute(true);
    },
    then(resolve, reject) {
      return execute(false).then(resolve, reject);
    },
  };
  async function execute(single) {
    let rows =
      table === "angelcare_marketplace_catalog_items"
        ? [state.catalog]
        : table === "angelcare_marketplace_experience_schemas"
          ? [state.data.schema]
          : (state.tables[table] ||= []);
    if (operation === "insert") {
      if (
        table === "angelcare_marketplace_experience_sessions" &&
        rows.some(
          (r) =>
            r.visitor_reference_hash === payload.visitor_reference_hash &&
            r.idempotency_key === payload.idempotency_key,
        )
      )
        return {
          data: null,
          error: { code: "23505", message: "QA uniqueness" },
        };
      const row = {
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
        ...structuredClone(payload),
      };
      rows.push(row);
      return {
        data: single ? structuredClone(row) : [structuredClone(row)],
        error: null,
      };
    }
    rows = rows.filter((r) => filters.every(([k, v]) => r[k] === v));
    if (operation === "update")
      for (const row of rows) Object.assign(row, structuredClone(payload));
    return {
      data: single ? structuredClone(rows[0] || null) : structuredClone(rows),
      error: null,
    };
  }
  return q;
}
test.before(async () => {
  const files = {
    server:
      "export const createServiceClient=async()=>globalThis.__serviceRepositoryFixture.db",
    discovery:
      "export const getDiscoveryItem=(...a)=>globalThis.__serviceRepositoryFixture.discovery(...a);export const searchDiscovery=(...a)=>globalThis.__serviceRepositoryFixture.search(...a);",
    conversion: [
      "confirmPublicConversion",
      "createPublicConversionSession",
      "getPublicConversionSession",
      "recordConversionConsent",
      "revalidateConversionAvailability",
      "revalidateConversionPrice",
      "updatePublicConversionSession",
    ]
      .map(
        (n) =>
          `export const ${n}=(...a)=>globalThis.__serviceRepositoryFixture.conversion.${n}(...a);`,
      )
      .join("\n"),
    safe: "export const loadAcademyPublicProjection=async()=>null",
    empty: "",
  };
  for (const [name, content] of Object.entries(files))
    fs.writeFileSync(path.join(tmp, name + ".ts"), content);
  const mocks = new Map([
    [path.join(app, "lib/supabase/server"), "server"],
    [
      path.join(app, "angelcare-marketplace/catalog-discovery/repository"),
      "discovery",
    ],
    [
      path.join(app, "angelcare-marketplace/conversion-universe/repository"),
      "conversion",
    ],
    [
      path.join(
        app,
        "angelcare-marketplace/public-experience-authority/public-safe-projections",
      ),
      "safe",
    ],
  ]);
  await esbuild.build({
    entryPoints: [
      path.join(
        app,
        "angelcare-marketplace/category-native-experience/repository.ts",
      ),
    ],
    outfile: path.join(tmp, "repository.cjs"),
    bundle: true,
    platform: "node",
    format: "cjs",
    alias: { "@": app },
    plugins: [
      {
        name: "native-fixtures",
        setup(build) {
          build.onResolve({ filter: /.*/ }, (args) => {
            if (args.path === "server-only")
              return { path: path.join(tmp, "empty.ts") };
            const full = args.path.startsWith("@/")
                ? path.join(app, args.path.slice(2))
                : path.resolve(args.resolveDir, args.path),
              mock = mocks.get(full);
            return mock ? { path: path.join(tmp, mock + ".ts") } : null;
          });
        },
      },
    ],
    logLevel: "warning",
  });
  repo = require(path.join(tmp, "repository.cjs"));
});
const create = (key) =>
  repo.createCategoryNativeSession({
    itemSlug: state.data.item.slug,
    locale: "fr",
    visitorReference: "qa-native-visitor",
    idempotencyKey: key,
    initialConfiguration: {
      requestedDate: "2026-12-20",
      requestedTime: "09:30",
      city: "Casablanca",
      duration: "12 h",
      childrenCount: 2,
      price_amount: 0,
      children_max: 99,
    },
  });
const update = (
  s,
  configuration = {},
  identity = { contactName: "QA Guest", phone: "0612345678" },
) =>
  repo.updateCategoryNativeConfiguration({
    sessionKey: s.sessionKey,
    visitorReference: "qa-native-visitor",
    configuration: { ...s.configuration, ...configuration },
    identity,
  });
const verify = (s) =>
  repo.revalidateCategoryNativeSession({
    sessionKey: s.sessionKey,
    visitorReference: "qa-native-visitor",
    quantity: 1,
  });
const commit = (s, consents = { terms: true, privacy: true }) =>
  repo.commitCategoryNativeSession({
    sessionKey: s.sessionKey,
    visitorReference: "qa-native-visitor",
    idempotencyKey: `commit:${s.sessionKey}`,
    consents,
  });
test("actual service handlers preserve intent, publisher fields, consent and receipt", async () => {
  reset();
  let s = await create("qa-owned");
  assert.equal(s.validation.valid, true);
  assert.equal(s.configuration.price_amount, 400);
  assert.notEqual(s.configuration.children_max, 99);
  assert.equal(s.configuration.city, "Casablanca");
  assert.deepEqual(s.configuration.schedule, { time: "09:30" });
  s = await update(s);
  await assert.rejects(() => commit(s), /Revérifiez/);
  s = await verify(s);
  await assert.rejects(
    () => commit(s, { terms: false, privacy: true }),
    /consentements/,
  );
  const result = await commit(s);
  assert.equal(result.outcome.public_reference, "QA-REAL-REPOSITORY-REFERENCE");
  assert.equal(state.consents.length, 2);
  assert.equal(
    (await commit(result.session)).outcome.public_reference,
    result.outcome.public_reference,
  );
  assert.equal(state.received, 1);
});
test("lost create response and concurrent uniqueness race recover one owned session", async () => {
  reset();
  const [a, b] = await Promise.all([create("qa-race"), create("qa-race")]);
  assert.equal(a.sessionKey, b.sessionKey);
  assert.equal(
    state.tables.angelcare_marketplace_experience_sessions.length,
    1,
  );
  assert.equal((await create("qa-race")).sessionKey, a.sessionKey);
  assert.equal(state.conversions.size, 1);
});
test("contact, expired checks and changed configuration cannot bypass server confirmation", async () => {
  reset();
  let s = await create("qa-freshness");
  await assert.rejects(() => update(s, {}, {}), /nom/);
  s = await update(s);
  s = await verify(s);
  state.conversions.get(
    s.conversionSession.session_key,
  ).priceSnapshot.valid_until = new Date(0).toISOString();
  await assert.rejects(() => commit(s), /Revérifiez/);
  s = await verify(s);
  s = await update(s, { city: "Rabat" });
  await assert.rejects(() => commit(s), /Revérifiez/);
  assert.equal(state.received, 0);
});
test("forged option subsets remain invalid at the actual handler boundary", async () => {
  reset("recurring");
  let s = await create("qa-options");
  s = await update(s, {
    recurrence_types: ["weekly"],
    available_days: ["sunday"],
    caregiver_language: "en",
  });
  assert.equal(s.validation.valid, false);
  await assert.rejects(() => verify(s), /préférences/);
  s = await update(s, {
    recurrence_types: ["weekly"],
    available_days: ["monday"],
    caregiver_language: "fr",
  });
  assert.equal(s.validation.valid, true);
  s = await verify(s);
  assert.equal((await commit(s)).session.status, "committed");
});
test("product authoring validation remains unchanged", async () => {
  reset();
  const {
    CATEGORY_NATIVE_SCHEMA_BLUEPRINTS,
  } = require("../../angelcare-marketplace/category-native/registry.ts");
  state.data.schema = CATEGORY_NATIVE_SCHEMA_BLUEPRINTS.find(
    (s) => s.schema_key === "flashcards-learning-product",
  );
  state.data.item.experience_schema_key = state.data.schema.schema_key;
  state.catalog.experience_schema_key = state.data.schema.schema_key;
  const s = await create("qa-product");
  assert.equal(s.validation.valid, false);
  assert.ok(Object.keys(s.validation.errors).length > 5);
});
test("completed receipts recover after catalogue changes without another handover", async () => {
  reset();
  let s = await create("qa-receipt");
  s = await update(s);
  s = await verify(s);
  const result = await commit(s),
    count =
      state.tables.angelcare_marketplace_experience_handover_events.length;
  state.data.schema.schema_key = "withdrawn-after-receipt";
  assert.equal(
    (await commit(result.session)).outcome.public_reference,
    result.outcome.public_reference,
  );
  assert.equal(
    state.tables.angelcare_marketplace_experience_handover_events.length,
    count,
  );
  assert.equal(state.received, 1);
});
test("cleared preferences and schedules replace old values in native merged conversion state", async () => {
  reset();
  let s = await create("qa-clearing");
  s = await update(s);
  s = await update(s, {
    requestedDate: "",
    requestedTime: "",
    city: "",
    duration: "",
    childrenCount: "",
  });
  assert.equal(s.validation.valid, true);
  for (const key of [
    "requestedDate",
    "requestedTime",
    "city",
    "duration",
    "childrenCount",
  ])
    assert.equal(s.conversionSession.configuration[key], null);
  assert.deepEqual(s.conversionSession.configuration.schedule, {});
  s = await verify(s);
  assert.equal((await commit(s)).session.status, "committed");
});
