const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  Module = require("node:module");
const ts = require(process.env.KIDFLIX_QA_TYPESCRIPT || "typescript");
for (const ext of [".ts", ".tsx"])
  require.extensions[ext] = (mod, file) =>
    mod._compile(
      ts.transpileModule(fs.readFileSync(file, "utf8"), {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
        fileName: file,
      }).outputText,
      file,
    );
const dce = path.resolve(
  __dirname,
  "../../angelcare-marketplace/digital-customer-experience",
);
const { newCreation } = require(dce + "/creation-model.ts"),
  { familyByKey, FAMILIES } = require(dce + "/registry.ts"),
  { attachInteractivePackage } = require(dce + "/delivery-contract.ts"),
  { validateRecord, publicManifest } = require(dce + "/model.ts"),
  { gateControl, setGateValue, validateGateValue } = require(
    dce + "/publication-gate.ts",
  ),
  { WORKSPACES, workspaceForSection } = require(dce + "/workspace-contract.ts");
const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  cover = "11111111-1111-4111-8111-111111111111",
  pkg = "22222222-2222-4222-8222-222222222222",
  topic = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
let draft,
  saves = 0;
const c = {
  actor: { id: "operator" },
  tenantId: "tenant",
  territoryId: "territory",
  locale: "fr",
  manage: true,
};
function reset() {
  draft = newCreation("visual-cards", "fr");
  Object.assign(draft, {
    id,
    title: "Alphabet original",
    key: "alphabet",
    audience: "child",
    revision: 1,
    lifecycle: "draft",
    tenant_id: "tenant",
    territory_id: "territory",
  });
  draft.data.locales.fr.title = draft.title;
  draft = attachInteractivePackage(
    draft,
    { id: pkg, locale: "fr", checksum: "a".repeat(64), entry: "index.html" },
    familyByKey("visual-cards"),
  );
  saves = 0;
}
const media = [
  {
    id: cover,
    title: "Cover PNG",
    url: "https://example.org/cover.png",
    status: "active",
    mime: "image/png",
  },
  {
    id: "expired",
    title: "Expired",
    url: "https://example.org/expired.png",
    status: "active",
    mime: "image/png",
    expiresAt: "2020-01-01",
  },
];
const repo = {
  authorize(ctx, right) {
    if (right === "manage" && !ctx.manage) throw Error("PERMISSION_DENIED");
  },
  scopeKey(ctx) {
    return ctx.tenantId + "|" + ctx.territoryId;
  },
  async record(ctx, key) {
    if (ctx.tenantId !== "tenant") throw Error("NOT_FOUND");
    if (key === id) return structuredClone(draft);
    if (key === topic) return { id: topic, kind: "topic", lifecycle: "draft" };
    return { id: key, kind: "experience", lifecycle: "draft" };
  },
  async list() {
    return {
      rows: [
        { id: topic, title: "Langage", key: "language", lifecycle: "draft" },
      ],
      total: 1,
    };
  },
  async native(ctx, type, input) {
    return {
      rows: input?.id ? media.filter((m) => m.id === input.id) : media,
      total: media.length,
      page: 1,
      pageSize: 24,
    };
  },
  async command(ctx, cmd) {
    assert.equal(cmd.action, "save");
    assert.equal(cmd.revision, draft.revision);
    draft = { ...structuredClone(cmd.record), revision: draft.revision + 1 };
    saves++;
    return { record: structuredClone(draft) };
  },
  async validateScoped(ctx, r) {
    return {
      validation: validateRecord(r),
      bindings: {
        media: Object.fromEntries(
          media.map((m) => [m.id, { ...m, rights: "owned" }]),
        ),
        records: {},
        offers: {},
      },
    };
  },
};
const pkgInfo = {
  id: pkg,
  family: "visual-cards",
  locale: "fr",
  state: "validated",
  checksum: "a".repeat(64),
  entry: "index.html",
  title: "Package",
  recordId: null,
  audience: { age_min: 1, age_max: 6 },
};
const load = Module._load;
Module._load = function (name, parent, ...rest) {
  if (name === "server-only") return {};
  if (name === "@/lib/supabase/server")
    return { createServiceClient: async () => ({}) };
  if (name === "./repository" && parent?.filename.startsWith(dce)) return repo;
  if (name === "../kidflix/interactive/service")
    return {
      adminPackageInfo: async () => pkgInfo,
      listStudioPackages: async () => [pkgInfo],
      studioPackagePage: async () => ({
        rows: [pkgInfo],
        total: 1,
        page: 1,
        pageSize: 24,
      }),
      assertPackageForPublication: async () => pkgInfo,
    };
  return load.call(this, name, parent, ...rest);
};
const service = require(dce + "/publication-service.ts");
let passed = 0;
async function test(name, fn) {
  reset();
  await fn();
  passed++;
  console.log("PASS " + name);
}
const plan = () => service.publicationGate(c, { id, locale: "fr" });
async function correction(path, value, extra = {}) {
  const g = await plan();
  return service.publicationRepair(c, {
    action: "publication_repair",
    id,
    locale: "fr",
    path,
    value,
    revision: g.revision,
    fingerprint: g.fingerprint,
    requestId: crypto.randomUUID(),
    ...extra,
  });
}
(async () => {
  await test("two corrections commit through one save and one revision", async () => {
    draft.data.storefrontThemes = "obsolete";
    draft.data.secretExisting = { keep: true };
    draft.data.locales.en = { title: "Animals", coverAssetId: "preserved-en" };
    const g = await plan(),
      issue = g.diagnostics.find((i) => i.path === "storefrontThemes");
    const next = await service.publicationRepairBatch(c, {
      action: "publication_repair_batch",
      id,
      locale: "fr",
      revision: g.revision,
      fingerprint: g.fingerprint,
      requestId: crypto.randomUUID(),
      repairs: [
        { path: "coverAssetId", value: cover },
        { path: issue.path, value: issue.control.options[0].value },
      ],
    });
    assert.equal(saves, 1);
    assert.equal(next.record.revision, 2);
    assert.equal(next.receipt.decisions.length, 2);
    assert.deepEqual(next.record.data.secretExisting, { keep: true });
    assert.equal(next.record.data.locales.en.coverAssetId, "preserved-en");
    assert.equal(
      next.gate.diagnostics.some((i) => i.path === "coverAssetId"),
      false,
    );
  });
  await test("an invalid later correction does not save the earlier correction", async () => {
    draft.data.storefrontThemes = "obsolete";
    const g = await plan();
    await assert.rejects(
      service.publicationRepairBatch(c, {
        action: "publication_repair_batch",
        id,
        locale: "fr",
        revision: g.revision,
        fingerprint: g.fingerprint,
        requestId: crypto.randomUUID(),
        repairs: [
          { path: "coverAssetId", value: cover },
          { path: "storefrontThemes", value: "invented" },
        ],
      }),
    );
    assert.equal(saves, 0);
    assert.equal(draft.data.coverAssetId, undefined);
  });
  await test("batch receipt is idempotent and cannot be repurposed", async () => {
    const g = await plan(),
      cmd = {
        action: "publication_repair_batch",
        id,
        locale: "fr",
        revision: g.revision,
        fingerprint: g.fingerprint,
        requestId: crypto.randomUUID(),
        repairs: [{ path: "coverAssetId", value: cover }],
      };
    await service.publicationRepairBatch(c, cmd);
    assert.equal(
      (await service.publicationRepairBatch(c, cmd)).alreadyApplied,
      true,
    );
    assert.equal(saves, 1);
    await assert.rejects(
      service.publicationRepairBatch(c, {
        ...cmd,
        repairs: [{ path: "coverAssetId", value: "expired" }],
      }),
      /PAYLOAD_CHANGED/,
    );
  });
  await test("stale fingerprints retain the authoritative dossier", async () => {
    const g = await plan();
    draft.data.ageMin = 2;
    await assert.rejects(
      service.publicationRepairBatch(c, {
        action: "publication_repair_batch",
        id,
        locale: "fr",
        revision: g.revision,
        fingerprint: g.fingerprint,
        requestId: crypto.randomUUID(),
        repairs: [{ path: "coverAssetId", value: cover }],
      }),
      /changed/,
    );
    assert.equal(saves, 0);
    assert.equal(draft.data.ageMin, 2);
  });
  await test("duplicate or ancestor paths cannot be batched", async () => {
    const g = await plan();
    for (const repairs of [
      [
        { path: "coverAssetId", value: cover },
        { path: "coverAssetId", value: cover },
      ],
      [
        { path: "cards", value: [] },
        { path: "cards.card-1.front", value: "x" },
      ],
    ])
      await assert.rejects(
        service.publicationRepairBatch(c, {
          action: "publication_repair_batch",
          id,
          locale: "fr",
          revision: g.revision,
          fingerprint: g.fingerprint,
          requestId: crypto.randomUUID(),
          repairs,
        }),
        /OVERLAPPING/,
      );
    assert.equal(saves, 0);
  });
  await test("view-only actors cannot apply grouped corrections", async () => {
    await assert.rejects(
      service.publicationRepairBatch(
        { ...c, manage: false },
        { action: "publication_repair_batch" },
      ),
      /PERMISSION/,
    );
    assert.equal(saves, 0);
  });
  await test("archived dossiers cannot be repaired", async () => {
    draft.lifecycle = "archived";
    const g = await plan();
    await assert.rejects(
      service.publicationRepairBatch(c, {
        action: "publication_repair_batch",
        id,
        locale: "fr",
        revision: g.revision,
        fingerprint: g.fingerprint,
        requestId: crypto.randomUUID(),
        repairs: [{ path: "coverAssetId", value: cover }],
      }),
      /RESTORE/,
    );
    assert.equal(saves, 0);
  });
  await test("batch journals stay out of public manifests", async () => {
    const g = await plan(),
      result = await service.publicationRepairBatch(c, {
        action: "publication_repair_batch",
        id,
        locale: "fr",
        revision: g.revision,
        fingerprint: g.fingerprint,
        requestId: crypto.randomUUID(),
        repairs: [{ path: "coverAssetId", value: cover }],
      });
    assert.equal(
      JSON.stringify(
        publicManifest(result.record, { media: {}, records: {}, offers: {} }),
      ).includes("publicationRepairHistory"),
      false,
    );
  });
  await test("a localized cover correction preserves common fallback and sibling editions", async () => {
    draft.data.coverAssetId = "shared-before";
    draft.data.locales.en = {
      title: "Animals",
      coverAssetId: "english-before",
    };
    draft.data.locales.ar = { title: "حيوانات", coverAssetId: "arabic-before" };
    const control = gateControl(draft, "locales.fr.coverAssetId");
    const next = setGateValue(draft, control, "fr", cover);
    assert.equal(next.data.coverAssetId, "shared-before");
    assert.equal(next.data.locales.en.coverAssetId, "english-before");
    assert.equal(next.data.locales.ar.coverAssetId, "arabic-before");
    assert.equal(next.data.locales.fr.coverAssetId, cover);
  });
  console.log("DOSSIER_REPAIR_CHECKS=" + passed);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
