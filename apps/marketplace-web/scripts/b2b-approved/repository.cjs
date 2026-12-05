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
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "b2b-api-"));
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
  global.__b2bRepositoryFixture = {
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
          status: "quote_required",
          grand_total: null,
          currency_label: "Dh",
          pricing_model: "quote_only",
          pricing_source: "catalog_fallback",
          valid_until: new Date(Date.now() + 30000).toISOString(),
          evidence: { catalogPriceMode: "quote_only" },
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
            canonical_object_type: "crm_lead",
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
      "export const createServiceClient=async()=>globalThis.__b2bRepositoryFixture.db",
    discovery:
      "export const getDiscoveryItem=(...a)=>globalThis.__b2bRepositoryFixture.discovery(...a);export const searchDiscovery=(...a)=>globalThis.__b2bRepositoryFixture.search(...a);",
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
          `export const ${n}=(...a)=>globalThis.__b2bRepositoryFixture.conversion.${n}(...a);`,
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

test("actual B2B create/update/commit preserve structured scope, organisation identity and canonical snapshots", async () => {
  reset();
  const initial = {
    organizationName: "QA Corporation",
    projectBrief: "QA brief",
    b2bScope: {
      siteCount: 2,
      population: 450,
      locations: "QA City",
      priorities: ["home-childcare-one-time"],
      budget: "QA preference",
      secret: "NEVER",
    },
    employee_population: 1,
    pricing_mode: "fixed",
  };
  let session = await repo.createCategoryNativeSession({
    itemSlug: state.data.item.slug,
    locale: "fr",
    visitorReference: "qa-b2b-visitor",
    idempotencyKey: "qa-b2b-create",
    initialConfiguration: initial,
  });
  assert.equal(session.configuration.b2bScope.siteCount, 2);
  assert.ok(!session.configuration.b2bScope.secret);
  assert.equal(session.configuration.employee_population, 500);
  assert.equal(session.configuration.pricing_mode, "quote_only");
  session = await repo.updateCategoryNativeConfiguration({
    sessionKey: session.sessionKey,
    visitorReference: "qa-b2b-visitor",
    configuration: {
      ...session.configuration,
      b2bScope: { ...session.configuration.b2bScope, siteCount: 3 },
      organizationName: "QA Updated Corporation",
    },
    identity: { contactName: "QA Contact", email: "qa@example.test" },
  });
  assert.equal(session.configuration.b2bScope.siteCount, 3);
  const conversion = [...state.conversions.values()][0];
  assert.equal(
    conversion.identity_context.organizationName,
    "QA Updated Corporation",
  );
  assert.equal(conversion.configuration.b2bScope.population, 450);
  session = await repo.revalidateCategoryNativeSession({
    sessionKey: session.sessionKey,
    visitorReference: "qa-b2b-visitor",
    quantity: 1,
  });
  const result = await repo.commitCategoryNativeSession({
    sessionKey: session.sessionKey,
    visitorReference: "qa-b2b-visitor",
    idempotencyKey: "qa-b2b-commit",
    consents: { terms: true, privacy: true },
  });
  assert.ok(result.outcome.public_reference);
  assert.equal(state.received, 1);
  const event =
    state.tables.angelcare_marketplace_experience_handover_events[0];
  assert.equal(event.payload.configuration.b2bScope.siteCount, 3);
  assert.equal(
    state.tables.angelcare_marketplace_experience_configuration_snapshots[0]
      .configuration.b2bScope.population,
    450,
  );
  const retry = await repo.commitCategoryNativeSession({
    sessionKey: session.sessionKey,
    visitorReference: "qa-b2b-visitor",
    idempotencyKey: "qa-b2b-commit",
    consents: { terms: true, privacy: true },
  });
  assert.equal(retry.outcome.public_reference, result.outcome.public_reference);
  assert.equal(state.received, 1);
});
test.after(() => {
  delete global.__b2bRepositoryFixture;
  fs.rmSync(tmp, { recursive: true, force: true });
});
