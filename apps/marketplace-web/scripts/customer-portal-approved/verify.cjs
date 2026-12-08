const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto"),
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
const root = path.resolve(__dirname, "../.."),
  m = require("../../angelcare-marketplace/customer-commerce/approved-portal/model.ts"),
  { fixture } = require("./fixture.ts");
test("auth, ownership, backend, route loaders, shell, payment and cards retain original or explicitly approved integration blobs", () => {
  for (const [file, sha] of Object.entries(
    require("./preserved-contract.json"),
  ))
    require("../release/approved-integration-contract.cjs").assertPreserved(root,file,sha);
});
test("unknown balances are not fabricated zeroes and zero is a legitimate amount", () => {
  for (const l of ["fr", "en", "ar"]) {
    assert.equal(m.amount(null, l, "AC"), "—");
    assert.equal(m.amount(undefined, l), "—");
    assert.equal(m.amount(NaN, l), "—");
    assert.ok(m.amount(0, l, "AC").includes("AC"));
    assert.notEqual(m.amount(0, l, "AC"), "—");
  }
});
test("upcoming excludes cancelled, completed, invalid and past records", () => {
  const f = fixture().portfolio.journeys,
    now = Date.now(),
    base = { ...f[2], scheduled_start_at: new Date(now + 10000).toISOString() };
  assert.equal(m.upcoming([base], now).length, 1);
  for (const status of ["completed", "cancelled"])
    assert.equal(m.upcoming([{ ...base, status }], now).length, 0);
  for (const date of ["bad", new Date(now - 10000).toISOString()])
    assert.equal(
      m.upcoming([{ ...base, scheduled_start_at: date }], now).length,
      0,
    );
});
test("previews exclude private, draft and withdrawn documents", () => {
  const j = fixture().portfolio.journeys[0],
    doc = j.documents[0];
  assert.equal(
    m.publicDocuments({
      ...j,
      documents: [
        doc,
        { ...doc, id: "private", visibility: "internal" },
        { ...doc, id: "draft", status: "draft" },
        { ...doc, id: "withdrawn", status: "withdrawn" },
      ],
    }).length,
    1,
  );
});
test("all journey types retain their native destination", () => {
  const f = fixture().portfolio.journeys;
  assert.deepEqual(f.map(m.journeySuffix), [
    "orders",
    "orders",
    "bookings",
    "bookings",
    "enrollments",
    "quotations",
    "subscriptions",
    "assessments",
  ]);
});
test("schedule uses actual dates without inventing available slots", () => {
  const days = m.weekOf("2026-12-07T10:00:00Z");
  assert.equal(days.length, 7);
  assert.equal(days[0].getDay(), 1);
  assert.equal(m.sameDay("2026-12-07T10:00:00Z", days[0]), true);
  assert.equal(m.sameDay("invalid", days[0]), false);
});
test("all editorial assets exist and registered slots match native imagery registry", () => {
  const slots = require("../../angelcare-marketplace/marketplace-imagery/home-commerce-r1-slots.json");
  for (const g of m.GATEWAYS) {
    assert.ok(fs.existsSync(path.join(root, "public", m.imageSource(g.image))));
    if (g.slot)
      assert.ok(
        slots.some((s) => s.id === g.slot),
        g.slot,
      );
  }
});
test("all 22 account pages including R8 email correction require customer context", () => {
  const base = path.join(root, "app/angelcare-marketplace/[locale]/account");
  const scan = (dir) =>
    fs
      .readdirSync(dir, { withFileTypes: true })
      .flatMap((e) =>
        e.isDirectory()
          ? scan(path.join(dir, e.name))
          : e.name === "page.tsx"
            ? [path.join(dir, e.name)]
            : [],
      );
  const pages = scan(base);
  assert.equal(pages.length, 22);
  const correction = path.join(base, "email-correction/page.tsx");
  assert.ok(pages.includes(correction), "R8 correction route missing");
  const source = fs.readFileSync(correction, "utf8");
  assert.ok(source.includes("await requireCustomerPageContext(locale,") && source.includes("<CustomerEmailCorrection"), "R8 correction must use authenticated customer page context");
  assert.ok(fs.readFileSync(path.join(base, "page.tsx"), "utf8").includes("/account/email-correction"), "R8 correction entry missing");
  for (const page of pages)
    assert.ok(
      fs.readFileSync(page, "utf8").includes("requireCustomerPageContext"),
      page,
    );
});

test("native mutation bodies and CSV semantics remain structurally identical", () => {
  const { handlers } = require("./handler-contract.cjs");
  const base = require("./preserved-handlers.json");
  for (const [file, native] of Object.entries(base)) {
    const actual = handlers(
      fs.readFileSync(path.join(root, file), "utf8"),
      file,
    );
    for (const [name, shape] of Object.entries(native))
      assert.equal(
        crypto
          .createHash("sha256")
          .update(JSON.stringify(actual[name]))
          .digest("hex"),
        shape,
        file + ":" + name,
      );
  }
});
test("refund display keeps currencies separate", () => {
  assert.deepEqual(
    m.currencyTotals([
      { currency_label: "Dh", refunded_amount: 20 },
      { currency_label: "USD", refunded_amount: 10 },
      { currency_label: "Dh", refunded_amount: 5 },
    ]),
    [
      { currency: "Dh", value: 25 },
      { currency: "USD", value: 10 },
    ],
  );
  assert.deepEqual(
    m.currencyTotals([{ currency_label: "Dh", refunded_amount: 0 }]),
    [],
  );
});

test("native camel-case editorial registrations remain publishable; unknown slots stay rejected", () => {
  const imagery = require("../../angelcare-marketplace/marketplace-imagery/model.ts");
  const p = {
    ...imagery.placement(),
    images: [
      {
        id: "qa-editorial",
        src: "/angelcare-marketplace/families-world-r2/school.jpg",
        assetId: "11111111-2222-4333-8444-555555555555",
        mobile: "",
        mobileAssetId: "",
        enabled: true,
        alt: "QA",
        focal: { x: 50, y: 50 },
        mobileFocal: { x: 50, y: 50 },
        fit: "cover",
        zoom: 1,
        mobileZoom: 1,
        duration: 0,
      },
    ],
  };
  assert.equal(
    imagery.normalizeConfig(
      { version: 1, slots: { "home.commerce.r1.heroCare": p } },
      "home",
      true,
    ).slots["home.commerce.r1.heroCare"].images.length,
    1,
  );
  assert.throws(
    () =>
      imagery.normalizeConfig(
        { version: 1, slots: { "home.unregistered.Invalid": p } },
        "home",
        true,
      ),
    /Unknown image placement/,
  );
});

test("customer greeting uses the canonical name in each locale without falling back to email", () => {
  assert.equal(m.customerGreeting("fr", "  QA   Customer "), "Plaisir de vous revoir, QA Customer");
  assert.equal(m.customerGreeting("en", "QA Customer"), "Pleasure to have you back, QA Customer");
  assert.equal(m.customerGreeting("ar", "أمل"), "يسعدنا الترحيب بكم من جديد، أمل");
  assert.equal(m.customerGreeting("en", "qa@example.com"), "Pleasure to have you back");
  assert.equal(m.customerGreeting("fr", ""), "Plaisir de vous revoir");
  assert.equal(m.customerGreeting("ar", null), "يسعدنا الترحيب بكم من جديد");
});
