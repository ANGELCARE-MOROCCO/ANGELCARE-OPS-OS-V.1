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
const root = "angelcare-marketplace/reference-logo-rails/",
  model = load(root + "model.ts"),
  registry = load("angelcare-marketplace/marketplace-imagery/registry.ts"),
  roster = JSON.parse(fs.readFileSync(path.join(app, root + "roster.json"))),
  assets = JSON.parse(
    fs.readFileSync(path.join(app, root + "asset-provenance.json")),
  ),
  sha = (data) => crypto.createHash("sha256").update(data).digest("hex");
test("approved rosters retain all 35 partners and 40 customers without duplicates or fabricated relationship status", () => {
  assert.equal(roster.partners.length, 35);
  assert.deepEqual(
    new Set(model.PARTNER_PROSPECTS.map((v) => v.id)),
    new Set(roster.partners.map((v) => v.id)),
  );
  assert.deepEqual(
    new Set(model.CUSTOMER_PROSPECTS.map((v) => v.id)),
    new Set(roster.customers.map((v) => v.id)),
  );
  assert.equal(roster.customers.length, 40);
  const all = [...roster.partners, ...roster.customers];
  assert.equal(new Set(all.map((x) => x.id)).size, 75);
  assert.deepEqual(
    roster.partners.slice(0, 5).map((x) => x.id),
    ["uber", "indrive", "ami", "qnb", "hsbc"],
  );
  assert.equal(roster.partners.at(-1).id, "hilton-foundation");
  assert.equal(roster.customers.at(-1).id, "kido");
  for (const item of all) {
    assert.equal(item.status, "confirmed");
    assert.ok(item.name && item.label);
    assert.ok(item.website.startsWith("https://"));
    assert.ok(
      item.logo.startsWith("/angelcare-marketplace/reference-logos-r1/"),
    );
  }
});
test("all 75 local brand assets have valid SVG content and recorded retrieval provenance", () => {
  assert.equal(assets.length, 75);
  for (const item of [...roster.partners, ...roster.customers]) {
    const p = assets.find((a) => a.id === item.id);
    assert.ok(p && p.retrieval.startsWith("https://"));
    const svg = fs.readFileSync(path.join(app, "public", item.logo), "utf8");
    assert.ok(svg.includes("<svg"));
    assert.equal(
      /<script|<foreignObject|\bon[a-z]+\s*=|href="https?:|href="\/\//i.test(
        svg,
      ),
      false,
      item.id,
    );
    if (p.format === "svg") assert.equal(sha(svg), p.sha256);
    else {
      const b = svg.match(/base64,([^"']+)/);
      assert.ok(b);
      const bytes = Buffer.from(b[1], "base64");
      assert.equal(sha(bytes), p.sha256);
      assert.equal(bytes.subarray(1, 4).toString(), "PNG");
    }
    assert.ok(p.width >= 16 && p.height >= 16);
  }
});
test("route scope is exactly homepage and 12 storefronts in FR EN AR", () => {
  for (const locale of ["fr", "en", "ar"])
    for (const page of model.RAIL_PAGES) {
      const route =
        "/angelcare-marketplace/" +
        locale +
        (page === "home" ? "" : "/" + page);
      assert.equal(model.railPage(route, locale), page);
      assert.equal(model.railPage(route + "/", locale), page);
    }
  assert.equal(
    model.railPage("/angelcare-marketplace/fr/accueil", "fr"),
    "home",
  );
  for (const path of [
    "/kidflix/fr",
    "/angelcare-marketplace/admin",
    "/angelcare-marketplace/fr/account",
    "/angelcare-marketplace/fr/marketplace/item/x",
    "/angelcare-marketplace/fr/checkout",
    "/angelcare-marketplace/fr/academy/request",
    "/angelcare-marketplace/fr/establishments/partner-os",
    "/angelcare-marketplace/fr/unknown",
  ])
    assert.equal(model.railPage(path, "fr"), null);
  assert.equal(model.railPage("/angelcare-marketplace/fr", "ar"), null);
});
test("all three languages identify confirmed relationships and revision accurately", () => {
  for (const locale of ["fr", "en", "ar"]) {
    const c = model.RAIL_COPY[locale];
    assert.ok(c.label && c.partners && c.customers && c.notice);
    assert.match(c.notice, /2026\/2027$/);
  }
  assert.equal(model.RAIL_COPY.fr.partners, "Partenaires privilégiés");
  assert.equal(model.RAIL_COPY.fr.customers, "Ils nous font confiance");
  assert.equal(model.RAIL_COPY.en.customers, "They trust us");
});
test("exact static logo slots integrate into existing Imagery Studio on every supported page", () => {
  for (const page of model.RAIL_PAGES) {
    const slots = registry
      .pageSlots(page)
      .filter((v) => v.id.includes(".reference-rails."));
    assert.equal(slots.length, 75);
    assert.ok(
      registry.pageSlots(page).length < 600,
      "Existing page configuration capacity: " + page,
    );
    for (const slot of slots) {
      assert.equal(slot.sequence, false);
      assert.equal(slot.owner, "editable");
      assert.equal(registry.resolveSlot(page, slot.id).id, slot.id);
    }
  }
  assert.equal(
    registry.resolveSlot("home", "home.reference-rails.partners.unknown"),
    undefined,
  );
  assert.equal(
    registry.resolveSlot("other", "other.reference-rails.partners.uber"),
    undefined,
  );
});
test("loop timings maintain a shared 18px/sec feed across row lengths and responsive cells", () => {
  assert.equal(model.railDuration(35), (35 * 184) / 18);
  assert.equal(model.railDuration(40, 152), (40 * 152) / 18);
  const css = fs.readFileSync(
    path.join(app, root + "reference-rails.module.css"),
    "utf8",
  );
  assert.match(css, /linear infinite/);
  assert.match(css, /animation-direction:\s*reverse/);
  assert.match(css, /translate3d\(-50%,\s*0,\s*0\)/);
  assert.ok(!/animation-play-state\s*:\s*paused/.test(css));
  assert.ok(!/:hover/.test(css));
  assert.ok(!/prefers-reduced-motion/.test(css));
});
test("nested public shells render exactly one pair of rails; other routes render none", () => {
  let pathname = "/angelcare-marketplace/fr";
  const m = load(root + "StorefrontLogoPlacement.tsx", {
      "next/navigation": { usePathname: () => pathname },
      "../marketplace-imagery/Runtime": {
        ImageryProvider: ({ children }) => children,
      },
      "./ReferenceLogoRails": {
        ReferenceLogoRails: () =>
          React.createElement("div", { "data-qa-rails": true }),
      },
    }),
    Boundary = m.StorefrontLogoBoundary,
    Placement = m.StorefrontLogoPlacement;
  const markup = () =>
    renderToStaticMarkup(
      React.createElement(
        Boundary,
        null,
        React.createElement(
          Boundary,
          null,
          React.createElement(Placement, { locale: "fr" }),
        ),
        React.createElement(Placement, { locale: "fr" }),
      ),
    );
  assert.equal((markup().match(/data-qa-rails/g) || []).length, 1);
  pathname = "/angelcare-marketplace/fr/account";
  assert.equal((markup().match(/data-qa-rails/g) || []).length, 0);
});
test("header/footer and original shell contents are unchanged apart from scoped pre-footer placement", () => {
  const seal = JSON.parse(
    fs.readFileSync(path.join(__dirname, "preserved-contract.json")),
  );
  for (const [file, expected] of Object.entries(seal.files))
    assert.equal(sha(fs.readFileSync(path.join(app, file))), expected, file);
  let shell = fs.readFileSync(path.join(app, seal.shell), "utf8");
  assert.ok(shell.includes("marketplace&&!preview?<StorefrontLogoPlacement"));
  assert.ok(
    shell.indexOf("<StorefrontLogoPlacement") <
      shell.indexOf("<EnterpriseFooter"),
  );
  assert.ok(shell.includes('<MarketCurrencyProvider enabled={!preview} seed={currencySeed}>'));
  shell = shell
    .replace("import {MarketCurrencyProvider} from '../../one-world-currency/Runtime'\n","")
    .replace("import {headers} from 'next/headers'\n","")
    .replace("import {countryForHeaders} from '../../visitor-country/lookup'\n","")
    .replace("import {publicCurrency} from '../../one-world-currency/public-projection'\n","")
    .replace("const [structuredData,currencySeed]=await Promise.all([preview?Promise.resolve(null):buildStructuredData('MARKETPLACE'),preview?Promise.resolve(null):headers().then(countryForHeaders).then(({code})=>publicCurrency(code))])","const structuredData=preview?null:await buildStructuredData('MARKETPLACE')")
    .replace('<MarketCurrencyProvider enabled={!preview} seed={currencySeed}>','')
    .replace('</MarketCurrencyProvider>','')
    .replace(
      "import { StorefrontLogoBoundary, StorefrontLogoPlacement } from '../../reference-logo-rails/StorefrontLogoPlacement'\n",
      "",
    )
    .replace("return <StorefrontLogoBoundary><div", "return <div")
    .replace(
      "{marketplace&&!preview?<StorefrontLogoPlacement locale={locale}/>:null}",
      "",
    )
    .replace("  </div></StorefrontLogoBoundary>\n}", "  </div>\n}");
  assert.equal(sha(shell), seal.originalShellSha256);
});
