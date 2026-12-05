const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("fs"),
  path = require("path"),
  crypto = require("crypto"),
  vm = require("vm"),
  ts = require("typescript"),
  React = require("react"),
  { renderToStaticMarkup } = require("react-dom/server");
const app = path.resolve(__dirname, "../..");
function load(relative, mocks = {}) {
  const full = path.resolve(app, relative),
    module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(full, "utf8"), {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText;
  function resolve(key) {
    if (key in mocks) return mocks[key];
    if (
      key === "react" ||
      key === "react/jsx-runtime" ||
      key === "lucide-react"
    )
      return require(key);
    if (key.endsWith(".json"))
      return JSON.parse(
        fs.readFileSync(path.resolve(path.dirname(full), key), "utf8"),
      );
    if (key.endsWith(".css")) return { default: {} };
    if (key.startsWith(".") || key.startsWith("@/")) {
      const f = key.startsWith("@/")
        ? path.resolve(app, key.slice(2))
        : path.resolve(path.dirname(full), key);
      return load(
        path.relative(app, fs.existsSync(f + ".ts") ? f + ".ts" : f + ".tsx"),
        mocks,
      );
    }
    throw Error("Unmocked " + key);
  }
  vm.runInThisContext("(function(require,module,exports){" + code + "\n})", {
    filename: full,
  })(resolve, module, module.exports);
  return module.exports;
}

const root = "angelcare-marketplace/reference-logo-rails/";
const mocks = {
  "next/navigation": { usePathname: () => "" },
  "../kidflix/imagery/Runtime": { Artwork: () => null },
  "./ReferenceLogoRails": {
    ReferenceLogoRails: () => null,
    LocalLogoImage: () => null,
  },
};
const kid = load(root + "KidFlixLogoPlacement.tsx", mocks),
  job = load(root + "JobKixLogoPlacement.tsx", mocks),
  worlds = load("angelcare-marketplace/kidflix/catalogue.ts").WORLDS,
  routes = load("angelcare-marketplace/jobkix/routes.ts"),
  model = load(root + "model.ts");
test("KidFlix: all 16 native categories and discovery home in all native languages; no player, saved or legal pages", () => {
  assert.equal(worlds.length, 16);
  for (const locale of ["fr", "en", "ar"]) {
    for (const suffix of [
      "",
      "/explore",
      ...worlds.map((w) => "/explore/" + w.key),
    ])
      for (const slash of ["", "/"])
        assert.ok(
          kid.kidflixLogoPage("/kidflix/" + locale + suffix + slash, locale),
        );
    for (const suffix of [
      "/experience/demo",
      "/saved",
      "/my",
      "/about",
      "/privacy",
      "/explore/unknown",
      "/explore/documents/nested",
    ])
      assert.equal(
        kid.kidflixLogoPage("/kidflix/" + locale + suffix, locale),
        null,
      );
  }
  assert.equal(kid.kidflixLogoPage("/kidflix/fr", "en"), null);
});
test("JobKix: native route contracts classify every public, detail, authentication and portal screen in seven languages", () => {
  const allowed = new Set([
    "P00",
    "P01",
    "P03",
    "P04",
    "P05",
    "P06",
    "P07",
    "P08",
    "P09",
    "P10",
    "P11",
    "P13",
    "P14",
    "P15",
    "P17",
    "P18",
  ]);
  for (const locale of ["fr", "en", "ar", "es", "hi", "tl", "id"])
    for (const screen of routes.SCREENS) {
      const path = screen.path.replace(/:[^/]+/g, "sample");
      const url = "/jobkix/" + locale + (path ? "/" + path : "");
      assert.equal(
        job.jobkixLogoPage(url, locale),
        allowed.has(screen.id) ? screen.id : null,
        url,
      );
    }
  for (const url of [
    "/jobkix/xx",
    "/jobkix/fr/unknown",
    "/jobkix/fr/jobs/demo/deeper",
    "/jobkix/fr//jobs",
  ])
    assert.equal(job.jobkixLogoPage(url, "fr"), null, url);
  assert.equal(job.jobkixLogoPage("/jobkix/fr", "en"), null);
});
test("every native locale has complete prospect disclosures", () => {
  for (const locale of ["fr", "en", "ar", "es", "hi", "tl", "id"])
    for (const key of [
      "label",
      "partners",
      "customers",
      "network",
      "organisations",
      "notice",
    ])
      assert.ok(model.RAIL_COPY[locale][key], locale + key);
});
test("KidFlix shared Studio exposes exactly 75 new replaceable logo slots and rejects unknown ids", () => {
  const reg = load("angelcare-marketplace/kidflix/imagery/registry.ts");
  const m = load("angelcare-marketplace/kidflix/imagery/model.ts");
  const slots = reg
    .pageSlots("shared")
    .filter((v) => v.id.includes(".reference-rails."));
  assert.equal(slots.length, 75);
  for (const slot of slots) {
    assert.equal(slot.owner, "shared");
    assert.equal(slot.sequence, false);
    assert.ok(m.validSlot("shared", slot.id));
  }
  assert.equal(
    m.validSlot("shared", "shared.reference-rails.partners.fake"),
    false,
  );
});
test("headers footers players native route contracts and original shell contents are preserved", () => {
  const seal = JSON.parse(
    fs.readFileSync(path.join(__dirname, "preserved-contract.json")),
  );
  for (const [file, expected] of Object.entries(seal.files))
    assert.equal(
      crypto
        .createHash("sha256")
        .update(fs.readFileSync(path.join(app, file)))
        .digest("hex"),
      expected,
      file,
    );
  for (const [file, entry] of Object.entries(seal.shells)) {
    const source = fs.readFileSync(path.join(app, file), "utf8");
    assert.ok(
      source.indexOf("<" + entry.component) < source.indexOf(entry.footer),
    );
    const restored = source
      .replace(entry.import, "")
      .replace(entry.placement, "");
    assert.equal(
      crypto.createHash("sha256").update(restored).digest("hex"),
      entry.originalSha256,
      file,
    );
  }
});
