"use strict";
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  ts = require("typescript");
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
const root = path.resolve(
  __dirname,
  "../../angelcare-marketplace/digital-customer-experience",
);
const { DOSSIER_SECTIONS, selectedEditionLanguages } = require(
    root + "/dossier-workspace-contract.ts",
  ),
  { reconcileDraft } = require(root + "/reconciliation.ts"),
  { familyByKey, FAMILIES } = require(root + "/registry.ts"),
  { localizedCells, translatedPatch, dossierCapabilityIndex } = require(
    root + "/production-model.ts",
  );
let n = 0;
function test(name, fn) {
  fn();
  console.log("PASS " + name);
  n++;
}
test("every original section retains a direct workspace destination", () => {
  const items = DOSSIER_SECTIONS.flatMap((s) => s.items.map((i) => i[0]));
  assert.equal(new Set(items).size, items.length);
  for (const key of [
    "source",
    "overview",
    "content",
    "media",
    "experience",
    "design",
    "journey",
    "access",
    "delivery",
    "validation",
    "connections",
    "team",
    "history",
  ])
    assert(items.includes(key));
  assert(items.includes("verification"));
  assert(items.includes("actions"));
});
test("selected languages are distinct and use a stable deterministic order", () => {
  const input = ["ar", "fr", "en"];
  assert.deepEqual(selectedEditionLanguages(input), ["fr", "en", "ar"]);
  assert.deepEqual(input, ["ar", "fr", "en"]);
  for (const input of [
    null,
    [],
    ["fr", "fr"],
    ["fr", "xx"],
    ["fr", "en", "ar", "fr"],
  ])
    assert.throws(() => selectedEditionLanguages(input));
});
test("all sixteen families keep their registered fields, collections and searchable capabilities", () => {
  assert.equal(FAMILIES.length, 16);
  for (const f of FAMILIES) {
    assert(f.fields.length);
    const index = dossierCapabilityIndex({
      kind: "experience",
      family: f.key,
      data: {},
    });
    for (const field of f.fields)
      assert(
        index.some((i) => i.path === field.key),
        f.key + ": " + field.key,
      );
    for (const collection of f.collections)
      assert(
        index.some((i) => i.path === collection.key),
        f.key + ": " + collection.key,
      );
  }
});
const base = {
  id: "test",
  kind: "experience",
  title: "Animals",
  revision: 7,
  family: "visual-cards",
  data: {
    coverAssetId: "shared",
    mode: "Card Swiper",
    cards: [{ id: "a", front: "front", back: "back" }],
    locales: {
      fr: { title: "Animaux", coverAssetId: "fr-before" },
      en: { title: "Animals", coverAssetId: "en" },
      ar: { title: "حيوانات", coverAssetId: "ar" },
    },
  },
};
test("a late import callback survives the acknowledgement of an earlier save", () => {
  const mine = structuredClone(base),
    saved = {
      ...structuredClone(base),
      revision: 8,
      updated_at: "server-time",
    };
  mine.data.locales.fr.coverAssetId = "fr-late";
  const result = reconcileDraft(base, mine, saved).record;
  assert.equal(result.revision, 8);
  assert.equal(result.updated_at, "server-time");
  assert.equal(result.data.locales.fr.coverAssetId, "fr-late");
  assert.equal(result.data.mode, "Card Swiper");
  assert.deepEqual(result.data.cards, base.data.cards);
  assert.equal(result.data.locales.en.coverAssetId, "en");
});
test("late collection edits retain their stable units and the acknowledged revision", () => {
  const mine = structuredClone(base),
    saved = { ...structuredClone(base), revision: 8 };
  mine.data.cards.push({ id: "b", front: "new", back: "other" });
  const next = reconcileDraft(base, mine, saved).record;
  assert.equal(next.data.cards.length, 2);
  assert.equal(next.data.cards[0].id, "a");
  assert.equal(next.revision, 8);
});
test("the multilingual editor exposes existing localized fields without changing other editions", () => {
  const family = familyByKey("visual-cards"),
    fields = localizedCells(base, family);
  assert(fields.some((c) => c.path === "title"));
  const patch = translatedPatch(base.data, "title", "fr", "Nouveau titre");
  assert.equal(patch.locales.fr.title, "Nouveau titre");
  assert.equal(patch.locales.en.title, "Animals");
  assert.equal(patch.locales.ar.title, "حيوانات");
  assert.equal(patch.locales.fr.coverAssetId, "fr-before");
});
console.log("DOSSIER_CONTRACT_CHECKS=" + n);
