const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("fs"),
  path = require("path"),
  os = require("os"),
  crypto = require("crypto"),
  vm = require("vm"),
  ts = require("typescript");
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
const dir = "angelcare-marketplace/approved-storefronts-r2/",
  { fixture } = load("scripts/approved-storefronts-r2/fixture.ts"),
  model = load(dir + "model.ts"),
  { PROFILES } = load(dir + "content.ts"),
  interaction = load(dir + "interaction.ts"),
  registry = load("angelcare-marketplace/marketplace-imagery/registry.ts"),
  imagery = load("angelcare-marketplace/marketplace-imagery/model.ts");
test("eight approved compositions, six campaigns each, complete translations and real editorial assets", () => {
  assert.equal(Object.keys(PROFILES).length, 8);
  for (const p of Object.values(PROFILES)) {
    assert.equal(p.campaigns.length, 6);
    assert.ok(p.modules.length >= 18);
    assert.equal(p.modules.filter((m) => m.type === "campaign").length, 6);
    assert.equal(new Set(p.modules.map((m) => m.id)).size, p.modules.length);
    assert.ok(p.colours.every((c) => /^#[0-9a-f]{6}$/i.test(c)));
    for (const v of [p.title, ...p.campaigns.map((c) => c.title)])
      for (const l of ["fr", "en", "ar"]) assert.ok(v[l]?.length > 4);
    for (const slot of registry
      .pageSlots(p.key)
      .filter((s) => s.id.includes(".approved-r2."))) {
      assert.ok(fs.existsSync(path.join(app, "public", slot.source)));
      assert.equal(slot.sequence, true);
      assert.equal(registry.resolveSlot(p.key, slot.id).id, slot.id);
      assert.equal(registry.resolveSlot("home", slot.id), undefined);
    }
  }
});
test("native scope and source facts remain authoritative; no fabricated rail records", () => {
  const f = fixture("kits", "fr"),
    before = JSON.stringify(f);
  for (const group of ["all", "animals", "world", "count", "fine", "unknown"])
    for (const item of model.selectInventory(f.experience, f.linked, group)) {
      assert.ok(f.experience.items.includes(item));
      assert.equal(
        item.price_amount,
        f.experience.items.find((v) => v.id === item.id).price_amount,
      );
    }
  assert.equal(
    model.selectInventory(f.experience, f.linked, "unknown").length,
    0,
  );
  assert.deepEqual(model.selectInventory(f.experience, {}, "academy:all"), []);
  assert.ok(
    model
      .selectInventory(f.experience, f.linked, "academy:all")
      .every((v) => f.linked.academy.items.includes(v)),
  );
  assert.equal(JSON.stringify(f), before);
  const empty = fixture("kits", "fr", "empty");
  assert.deepEqual(
    model.selectInventory(empty.experience, empty.linked, "all"),
    [],
  );
});
test("catalogue filters default to all and sorting uses native quote-only policy", () => {
  const c = load("angelcare-marketplace/storefront-immersive/contract.ts"),
    f = fixture("kits", "fr");
  assert.equal(c.filterItems(f.experience.items, c.INITIAL_FILTERS).length, 27);
  const sorted = c.filterItems(f.experience.items, {
    ...c.INITIAL_FILTERS,
    sort: "price_asc",
  });
  assert.equal(sorted[0].price_amount, 101);
  assert.equal(sorted.at(-1).price_amount, null);
  assert.equal(
    c.filterItems(f.experience.items, {
      ...c.INITIAL_FILTERS,
      query: "does-not-exist",
    }).length,
    0,
  );
});
test("plan pricing uses only published amount/currency/period and real plan ids", () => {
  const f = fixture("partner-os", "en");
  assert.equal(interaction.publishedPlans(f.native).length, 3);
  for (const p of f.native.resources)
    assert.equal(interaction.planPrice(p, "fr"), "Tarif à préciser");
  const p = {
    ...f.native.resources[0],
    amount: 150,
    currency: "EUR",
    period: "quarterly",
  };
  assert.equal(interaction.planPrice(p, "en"), "150 EUR / quarter");
  assert.equal(
    interaction.planPrice({ ...p, amount: NaN }, "en"),
    "Price to confirm",
  );
  assert.match(interaction.projectBrief({}, [], p, "en"), /qa-plan-0/);
});
test("preparation bounded and source journeys retained in each locale", () => {
  for (const l of ["fr", "en", "ar"]) {
    assert.equal(
      interaction.requestPath("development", l),
      "/angelcare-marketplace/" +
        l +
        "/family/request?need=montessori-home-service",
    );
    assert.equal(
      interaction.requestPath("kits", l),
      "/angelcare-marketplace/" + l + "/basket",
    );
    const route = interaction.requestPath("academy", l, "A & B");
    assert.ok(route.endsWith("?brief=A%20%26%20B"));
    assert.ok(
      interaction.projectBrief({ goal: "x".repeat(500) }, [], null, l).length <
        260,
    );
    assert.ok(
      interaction.projectBrief({}, Array(50).fill("x".repeat(300)), null, l)
        .length <= 1800,
    );
  }
});
test("exact image registry accepts existing Studio multi-image configuration without SQL changes", () => {
  const key = "kits.approved-r2.hero",
    config = imagery.normalizeConfig(
      {
        version: 1,
        slots: {
          [key]: {
            ...imagery.placement(),
            images: [
              {
                id: "qa",
                assetId: "00000000-0000-4000-8000-000000000001",
                src: "/angelcare-marketplace/storefront-imagery-r3/kits/games.webp",
                enabled: true,
                fit: "cover",
                alt: "QA",
                duration: 5000,
                focal: { x: 50, y: 50 },
                mobileFocal: { x: 50, y: 50 },
                zoom: 1,
                mobileZoom: 1,
              },
            ],
          },
        },
      },
      "kits",
    );
  assert.ok(config.slots[key]);
  assert.equal(config.slots[key].images.length, 1);
  assert.equal(
    config.slots[key].images[0].src,
    "/angelcare-marketplace/storefront-imagery-r3/kits/games.webp",
  );
  assert.ok(!registry.resolveSlot("kits", "kits.approved-r2.unregistered"));
});
test("server composition propagates territory and locale into linked native catalogues", async () => {
  const f = fixture("professionals", "ar"),
    calls = [],
    Shell = () => null,
    Page = () => null;
  const mod = load(dir + "ApprovedStorefrontPage.tsx", {
    "../catalog-discovery/repository": {
      storefrontExperience: async (v) => {
        calls.push(v);
        return f.linked.academy;
      },
      searchDiscovery: async () => {
        throw Error("Not paginated");
      },
    },
    "../public-universe/components/GlobalPublicShell": {
      GlobalPublicShell: Shell,
    },
    "./ApprovedStorefront": { ApprovedStorefront: Page },
  });
  const node = await mod.ApprovedStorefrontPage({
    experience: f.experience,
    native: f.native,
  });
  assert.equal(node.type, Shell);
  assert.equal(node.props.children.type, Page);
  assert.deepEqual(calls, [
    { locale: "ar", key: "academy", territoryCode: "MA-MASTER" },
  ]);
  assert.equal(node.props.children.props.linked.academy.items.length, 27);
});
test("linked read failure produces explicit unavailability instead of invented inventory", async () => {
  const f = fixture("professionals", "fr"),
    mod = load(dir + "ApprovedStorefrontPage.tsx", {
      "../catalog-discovery/repository": {
        storefrontExperience: async () => {
          throw Error("QA outage");
        },
        searchDiscovery: async () => {},
      },
      "../public-universe/components/GlobalPublicShell": {
        GlobalPublicShell: () => null,
      },
      "./ApprovedStorefront": { ApprovedStorefront: () => null },
    }),
    node = await mod.ApprovedStorefrontPage({ experience: f.experience });
  assert.deepEqual(node.props.children.props.linkedErrors, ["academy"]);
  assert.deepEqual(node.props.children.props.linked, {});
});
test("custom published world retains precedence; approved eight builtins get new renderer", async () => {
  const f = fixture("kits", "fr"),
    Approved = () => null,
    Studio = () => null;
  let world = { status: "BUILTIN_READY", builtinWorldId: "QA-builtin" };
  const mocks = {
    "@/angelcare-marketplace/business-worlds/merchandising": {
      businessKey: () => false,
    },
    "@/angelcare-marketplace/navigation-care-orbit/CareOrbitLink": () => null,
    "./CatalogCard": { CatalogCard: () => null },
    "@/angelcare-marketplace/studio-universal/StudioPublishedRenderer": {
      StudioPublishedDataRenderer: Studio,
    },
    "@/angelcare-marketplace/public-experience-authority/storefront-runtime": {
      preparePublicStorefrontWorld: async () => world,
    },
    "@/angelcare-marketplace/public-experience-authority/components/CanonicalAtomicStorefrontWorld":
      { CanonicalAtomicStorefrontWorld: () => null },
    "@/angelcare-marketplace/families-storefront/components/FamiliesStorefrontProMax":
      { FamiliesStorefrontProMax: () => null },
    "@/angelcare-marketplace/approved-storefronts-r2/ApprovedStorefrontPage": {
      ApprovedStorefrontPage: Approved,
    },
    "@/angelcare-marketplace/business-worlds/AssignedCommerce": {
      AssignedBusinessAccess: () => null,
      AssignedBusinessCommerce: () => null,
    },
  };
  const m = load(
    "angelcare-marketplace/catalog-discovery/components/Storefront.tsx",
    mocks,
  );
  assert.equal(
    (await m.Storefront({ experience: f.experience })).type,
    Approved,
  );
  world = { status: "READY", data: {} };
  const node = await m.Storefront({ experience: f.experience });
  assert.equal(
    require("react")
      .Children.toArray(node.props.children)
      .filter((n) => n.type === Studio).length,
    1,
  );
});
test("shared header/footer, native cards and workflows are unchanged", () => {
  const seal = JSON.parse(
    fs.readFileSync(path.join(__dirname, "preserved-contract.json"), "utf8"),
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
});
