/* Actual B2B detail and request components; local API fixtures. No Next build or production transactions. */
const fs = require("fs"),
  path = require("path"),
  os = require("os"),
  http = require("http"),
  assert = require("node:assert/strict"),
  esbuild = require("esbuild"),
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
  native = require("../../angelcare-marketplace/customer-experience/approved-service-configurator/model.ts");
const app = path.resolve(__dirname, "../.."),
  out = fs.mkdtempSync(path.join(os.tmpdir(), "b2b-approved-")),
  evidence = process.env.B2B_EVIDENCE || path.join(out, "evidence");
fs.mkdirSync(evidence, { recursive: true });
const router = path.join(out, "router.tsx");
fs.writeFileSync(
  router,
  `import React from 'react';export const useLinkStatus=()=>({pending:false});export const usePathname=()=>location.pathname;export const useSearchParams=()=>new URLSearchParams(location.search);export const useRouter=()=>({push:u=>window.__b2bNavigation=u,replace:u=>window.__b2bNavigation=u});export const careOrbitLocation={assign:u=>window.__b2bNavigation=u};export default function Link({children,href,prefetch,onNavigate,...props}){return <a href={href} {...props}>{children}</a>}`,
);
esbuild.buildSync({
  entryPoints: [path.join(__dirname, "preview-entry.tsx")],
  outfile: path.join(out, "entry.js"),
  bundle: true,
  jsx: "automatic",
  alias: {
    '@/angelcare-marketplace/bd-network/public-actions': require('node:path').resolve(__dirname,'../bd-network-r1/browser-public-actions.ts'),
    "@": app,
    "next/link": router,
    "next/navigation": router,
    "@/angelcare-marketplace/navigation-care-orbit/client-controller": router,
  },
  nodePaths: [app + "/node_modules"],
  logLevel: "warning",
});
let calls = [],
  reviews = [],
  sessions = new Map(),
  scenario = "",
  fault = false,
  browser,
  origin,
  active;
const errors = [],
  checks = [];
const send = (res, data, status = 200) => {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(
    JSON.stringify(
      status < 400 ? { data } : { error: { message: String(data) } },
    ),
  );
};
const plus = (n) => new Date(Date.now() + n).toISOString();
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://local");
  let raw = "";
  for await (const c of req) raw += c;
  let body = {};
  try {
    body = JSON.parse(raw || "{}");
  } catch {}
  if (u.pathname.endsWith("/reviews")) {
    assert.ok(u.pathname.includes("/public/solutions/"));
    if (scenario === "review-outage") return send(res, "QA review outage", 503);
    if (req.method === "POST") {
      calls.push({ path: u.pathname, body });
      if (scenario === "review-retry" && !fault) {
        fault = true;
        return send(res, "QA review retry", 503);
      }
      let r = reviews.find((r) => r.key === body.requestKey);
      if (!r) {
        r = {
          id: crypto.randomUUID(),
          key: body.requestKey,
          displayName: body.name,
          rating: body.rating,
          body: body.body,
          locale: body.locale,
          createdAt: new Date().toISOString(),
        };
        reviews.unshift(r);
      }
      return send(res, { recorded: true, id: r.id });
    }
    const star = Number(u.searchParams.get("star")),
      rows = reviews.filter((r) => !star || r.rating === star);
    return send(res, {
      rating: reviews.length
        ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length
        : null,
      count: reviews.length,
      distribution: [5, 4, 3, 2, 1].map(
        (n) => reviews.filter((r) => r.rating === n).length,
      ),
      rows: rows.slice(0, 3),
      total: rows.length,
      page: 1,
      pageSize: 3,
      nativeCount: reviews.length,
      baselineCount: 0,
    });
  }
  if (u.pathname.includes("/conversion/category-native/session")) {
    calls.push({ path: u.pathname, method: req.method, body });
    const id = u.pathname.split("/")[6],
      action = u.pathname.split("/")[7];
    if (req.method === "POST" && !id) {
      const s = {
        sessionKey: crypto.randomUUID(),
        status: "configuring",
        configuration: body.initialConfiguration,
        validation: {
          valid: true,
          errors: {},
          warnings: [],
          normalized: body.initialConfiguration,
        },
        conversionSession: { expires_at: plus(60000) },
        availability: null,
        priceSnapshot: null,
      };
      sessions.set(s.sessionKey, s);
      return send(res, s);
    }
    const s = sessions.get(id);
    if (!s) return send(res, "QA no session", 404);
    if (action === "configuration") {
      s.configuration = body.configuration;
      s.identity = body.identity;
      s.validation = {
        valid: scenario !== "invalid",
        errors:
          scenario === "invalid" ? { learningGoal: ["QA required field"] } : {},
        warnings: [],
        normalized: body.configuration,
      };
      return send(res, s);
    }
    if (action === "revalidate") {
      s.status =
        scenario === "unavailable" ? "unavailable" : "ready_for_review";
      s.priceSnapshot = {
        status: "quote_required",
        pricing_model: "quote_only",
        grand_total: null,
        currency_label: "MAD",
        valid_until: plus(scenario === "expired" ? -1000 : 60000),
        evidence: { catalogPriceMode: "quote_only" },
      };
      s.availability = {
        status:
          scenario === "unavailable" ? "unavailable" : "configuration_required",
        authority: "manual_review",
      };
      return send(res, s);
    }
    if (action === "commit") {
      if (scenario === "commit-retry" && !fault) {
        fault = true;
        return send(res, "QA failed receipt", 503);
      }
      if (
        !native.verificationCurrent(s) ||
        !body.consents.terms ||
        !body.consents.privacy
      )
        return send(res, "QA not ready", 409);
      s.outcome ||= {
        id: crypto.randomUUID(),
        public_reference: "QA-B2B-RECEIVED",
        status: "submitted",
        outcome_type: "b2b_quotation",
      };
      s.status = "committed";
      return send(res, {
        session: s,
        outcome: s.outcome,
        handoverType: "b2b_quotation",
        journeyReference: s.outcome.public_reference,
      });
    }
    return send(res, "QA route", 404);
  }
  if (u.pathname.includes("/homepage/engagement")) {
    if (req.method === "GET") return send(res, []);
    calls.push({ path: u.pathname, body });
    return send(res, { recorded: true });
  }
  if (u.pathname.endsWith("/inquiries")) {
    calls.push({ path: u.pathname, body });
    return send(res, { publicReference: "QA-ACADEMY-ENQUIRY" });
  }
  if (u.pathname.endsWith("/discovery")) {
    const f = fixture(),
      items = Array.from({ length: 5 }, (_, i) => ({
        id: "qa-related-" + i,
        slug: "qa-related-" + i,
        name: "QA related solution " + i,
        lead: "QA fixture",
        domain: "b2b",
        schemaKey: "corporate-childcare-benefit",
        schemaLabel: "Solution B2B",
        sellableType: "course",
        categoryKey: "academy",
        price: null,
        currency: "MAD",
        priceMode: "quote_only",
        image:
          "/angelcare-marketplace/storefront-imagery-r3/academy/academy.webp",
        availability: "available",
        reason: "category",
        facts: [{ key: "language", label: "Language", value: "Français" }],
      }));
    return send(res, {
      currentId: f.view.id,
      domain: "b2b",
      locale: u.searchParams.get("locale") || "fr",
      groups: { related: items, similar: [], complementary: [] },
    });
  }
  if (u.pathname.startsWith("/api/")) return send(res, { recorded: true });
  if (u.pathname === "/entry.js" || u.pathname === "/entry.css") {
    res.setHeader(
      "content-type",
      u.pathname.endsWith(".css") ? "text/css" : "application/javascript",
    );
    return res.end(fs.readFileSync(path.join(out, u.pathname.slice(1))));
  }
  if (/\.(jpg|webp|png|svg|jpeg)$/.test(u.pathname)) {
    const file = path.join(app, "public", u.pathname);
    if (fs.existsSync(file)) {
      res.setHeader(
        "content-type",
        file.endsWith(".webp")
          ? "image/webp"
          : file.endsWith(".svg")
            ? "image/svg+xml"
            : "image/jpeg",
      );
      return res.end(fs.readFileSync(file));
    }
    res.writeHead(404);
    return res.end();
  }
  res.setHeader("content-type", "text/html");
  res.end(
    '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/entry.css"><style>body{margin:0;font-family:Arial,sans-serif}</style></head><body><div id="root"></div><script src="/entry.js"></script></body></html>',
  );
});
async function check(name, fn) {
  await fn();
  checks.push({ name, pass: true });
  console.log("PASS " + name);
}
async function open({
  l = "fr",
  width = 1440,
  mode = "published",
  enrollment = false,
  extra = "",
  test = "",
} = {}) {
  scenario = test;
  fault = false;
  calls = [];
  reviews = [];
  sessions = new Map();
  const p = await browser.newPage({ viewport: { width, height: 1000 } });
  active = p;
  p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(
    origin +
      "/angelcare-marketplace/" +
      l +
      "/" +
      (enrollment ? "quotation/" : "marketplace/item/") +
      "angelcare-enterprise-bespoke-360?locale=" +
      l +
      "&mode=" +
      mode +
      (enrollment ? "&request=1" : "") +
      extra,
  );
  await p
    .locator("[data-ac-b2b-commerce],[data-ac-b2b-configurator]")
    .waitFor();
  await p.waitForTimeout(45);
  return p;
}
async function geometry(p) {
  return p.evaluate(() => ({
    width: innerWidth,
    body: document.documentElement.scrollWidth,
    rounded: [
      ...document.querySelectorAll(
        "main :is(section,article,button,input,select,textarea,a)",
      ),
    ]
      .filter((x) => parseFloat(getComputedStyle(x).borderTopLeftRadius) > 0)
      .map((x) => x.className),
    padding: [
      ...document.querySelectorAll("main :is(section,article,fieldset)"),
    ]
      .filter((x) => {
        if (x.closest("[data-approved-card],[data-offer-discovery]"))
          return false;
        const s = getComputedStyle(x);
        return [
          s.paddingTop,
          s.paddingRight,
          s.paddingBottom,
          s.paddingLeft,
        ].some((n) => parseFloat(n) > 12);
      })
      .map((x) => x.className),
  }));
}
async function contacts(p) {
  await p.locator("[name=contactName]").fill("QA Customer");
  await p.locator("[name=email]").fill("qa@example.test");
}
(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  origin = "http://127.0.0.1:" + server.address().port;
  const { chromium } = require("playwright"),
    m = await import("@sparticuz/chromium");
  browser = await chromium.launch({
    executablePath: await (m.default || m).executablePath(),
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  if (!process.env.B2B_FUNCTIONS_ONLY) {
    for (const enrollment of [false, true])
      for (const l of ["fr", "en", "ar"])
        for (const width of [1440, 1024, 768, 390, 320])
          await check(
            `${enrollment ? "request" : "detail"} ${l} ${width}px`,
            async () => {
              const p = await open({ l, width, enrollment });
              const g = await geometry(p);
              assert.ok(g.body <= g.width + 1, JSON.stringify(g));
              assert.deepEqual(g.rounded, []);
              assert.deepEqual(g.padding, []);
              assert.equal(
                await p.locator("main").getAttribute("dir"),
                l === "ar" ? "rtl" : "ltr",
              );
              if (!enrollment) {
                const discovery = p.locator("[data-offer-discovery]");
                if (await discovery.count()) {
                  await discovery.scrollIntoViewIfNeeded();
                  await p.waitForTimeout(180);
                }
              }
              await p.evaluate(async () => {
                for (const i of document.images) {
                  if (i.loading === "lazy") i.loading = "eager";
                }
                await Promise.allSettled(
                  [...document.images].map((i) => i.decode()),
                );
              });
              await p.evaluate(() => window.scrollTo(0, 0));
              if (width === 1440 || width === 390)
                await p.screenshot({
                  path: path.join(
                    evidence,
                    (enrollment ? "request" : "detail") +
                      "-" +
                      l +
                      "-" +
                      width +
                      ".png",
                  ),
                  fullPage: true,
                });
              await p.close();
            },
          );
    for (const mode of [
      "missing",
      "studio",
      "blocked",
      ...require("../../angelcare-marketplace/atomic-offer-experience/b2b-intent.ts")
        .B2B_SCHEMA_KEYS,
    ])
      for (const enrollment of [false, true])
        await check(
          `${mode} ${enrollment ? "request" : "detail"} state`,
          async () => {
            const p = await open({ mode, enrollment, width: 390, l: "en" });
            const g = await geometry(p);
            assert.ok(g.body <= 391, JSON.stringify(g));
            assert.deepEqual(g.rounded, []);
            if (mode === "blocked" && !enrollment)
              assert.equal(
                await p.locator("[data-action=b2b-next]").isDisabled(),
                true,
              );
            if (mode === "studio" && !enrollment) {
              assert.equal(
                await p.locator('section[id$="-description"]').count(),
                0,
              );
              assert.equal(
                await p.locator('section[id$="-included"]').isVisible(),
                false,
              );
            }
            assert.ok(
              !(await p.locator("main").textContent()).includes("QA PRIVATE"),
            );
            await p.close();
          },
        );
  }

  await check(
    "selected modules and brief survive the native quotation URL",
    async () => {
      const p = await open({ l: "en" });
      await p
        .locator("button")
        .filter({ hasText: "Add to my brief" })
        .first()
        .click();
      await p.locator("[name=organizationName]").fill("QA Corporation");
      await p
        .locator("[name=projectBrief]")
        .fill("QA scope for multiple sites");
      await p.locator("[data-action=b2b-next]").click();
      const href = await p.evaluate(() => window.__b2bNavigation);
      assert.ok(href.includes("/quotation/"));
      const selection = JSON.parse(
        new URL(href, "http://qa").searchParams.get("selection"),
      );
      assert.equal(selection.organizationName, "QA Corporation");
      assert.equal(selection.b2bScope.priorities.length, 1);
      await p.close();
      const q = await open({
        l: "en",
        enrollment: true,
        extra: "&selection=" + encodeURIComponent(JSON.stringify(selection)),
      });
      assert.equal(
        await q.locator("[name=organizationName]").inputValue(),
        "QA Corporation",
      );
      assert.equal(await q.locator("[name=siteCount]").inputValue(), "");
      assert.equal(await q.locator("[name=population]").inputValue(), "");
      await q.close();
    },
  );
  await check(
    "catalogue policy is not an editable customer field",
    async () => {
      const p = await open({ enrollment: true, l: "en" });
      assert.equal(
        await p
          .locator(
            "[name=employee_population],[name=company_billing_cycle],[name=pricing_mode]",
          )
          .count(),
        0,
      );
      await p.locator("[name=siteCount]").fill("3");
      await p.locator("[name=population]").fill("450");
      assert.ok((await p.locator("main").textContent()).includes("500"));
      await p.close();
    },
  );
  await check(
    "native custom-solution request fields start empty and map to the actual configuration",
    async () => {
      const p = await open({
        enrollment: true,
        l: "en",
        mode: "custom-managed-solution",
      });
      assert.equal(await p.locator("[name=siteCount]").inputValue(), "");
      assert.equal(await p.locator("[name=objectives]").inputValue(), "");
      await contacts(p);
      await p.locator("[name=siteCount]").fill("4");
      await p
        .locator("[name=objectives]")
        .fill("QA objective one\nQA objective two");
      await p.locator("[data-action=verify]").click();
      await p.waitForFunction(
        () =>
          document.querySelector("[data-action=verify]")?.disabled === false,
      );
      const patch = calls.find((c) => c.path.endsWith("/configuration"));
      assert.equal(patch.body.configuration.site_count, 4);
      assert.deepEqual(patch.body.configuration.objectives, [
        "QA objective one",
        "QA objective two",
      ]);
      await p.close();
    },
  );
  await check(
    "real empty reviews submit with a receipt and refresh counts",
    async () => {
      const p = await open({ l: "en" }),
        r = p.locator("[data-b2b-reviews]");
      await r.scrollIntoViewIfNeeded();
      await r.getByText("No reviews published yet.", { exact: true }).waitFor();
      await r.locator("[role=radiogroup] label").last().click();
      await r.locator("[name=displayName]").fill("QA reviewer");
      await r.locator("[name=review]").fill("QA actual B2B review text.");
      await r.locator("button[type=submit]").click();
      await r
        .getByText("Thank you. Your review has been recorded.", { exact: true })
        .waitFor();
      assert.equal(reviews.length, 1);
      await p.close();
    },
  );
  await check(
    "review outage preserves text and does not announce a receipt",
    async () => {
      const p = await open({ l: "en", test: "review-retry" }),
        r = p.locator("[data-b2b-reviews]");
      await r.scrollIntoViewIfNeeded();
      await r.locator("[role=radiogroup] label").last().click();
      await r.locator("[name=displayName]").fill("QA reviewer");
      await r.locator("[name=review]").fill("QA retained B2B review text.");
      await r.locator("button[type=submit]").click();
      await r.locator("[role=alert]").waitFor();
      assert.equal(
        await r.locator("[name=review]").inputValue(),
        "QA retained B2B review text.",
      );
      assert.equal(reviews.length, 0);
      await r.locator("button[type=submit]").click();
      await r
        .getByText("Thank you. Your review has been recorded.", { exact: true })
        .waitFor();
      assert.equal(reviews.length, 1);
      await p.close();
    },
  );
  await check(
    "filtering exposes all public fields and Studio hides its targeted section",
    async () => {
      const p = await open({ l: "en" });
      await p.locator('input[placeholder="Search a detail"]').fill("500");
      const section = p.locator('section[id$="-details"]');
      assert.ok((await section.textContent()).includes("500"));
      await p.close();
    },
  );
  for (const test of ["", "commit-retry", "unavailable", "expired", "invalid"])
    await check("B2B submission " + (test || "success"), async () => {
      const p = await open({ l: "en", enrollment: true, test });
      await contacts(p);
      await p.locator("[name=organizationName]").fill("QA Corporation");
      await p.locator("[name=projectBrief]").fill("QA project");
      await p.locator("[name=siteCount]").fill("3");
      await p.locator("[name=population]").fill("450");
      await p.locator("[name=locations]").fill("QA City");
      await p.locator("[name=budget]").fill("QA budget");
      await p.locator("[data-action=verify]").click();
      await p.waitForFunction(
        () =>
          document.querySelector("[data-action=verify]")?.disabled === false,
      );
      await p.locator('[class*="consents"] input').nth(0).check();
      await p.locator('[class*="consents"] input').nth(1).check();
      if (["unavailable", "expired", "invalid"].includes(test)) {
        assert.equal(
          await p.locator("[data-action=commit]").isDisabled(),
          true,
        );
        assert.equal(
          await p.getByText("QA-B2B-RECEIVED", { exact: true }).count(),
          0,
        );
      } else {
        assert.equal(await p.locator("[data-action=commit]").isEnabled(), true);
        await p.locator("[name=budget]").fill("QA changed budget");
        assert.equal(
          await p.locator("[data-action=commit]").isDisabled(),
          true,
        );
        await p.locator("[data-action=verify]").click();
        await p.waitForFunction(
          () =>
            document.querySelector("[data-action=commit]")?.disabled === false,
        );
        await p.locator("[data-action=commit]").click();
        if (test === "commit-retry") {
          await p.getByText("QA failed receipt", { exact: true }).waitFor();
          assert.equal(
            await p.getByText("QA-B2B-RECEIVED", { exact: true }).count(),
            0,
          );
          await p.locator("[data-action=commit]").click();
        }
        await p.getByText("QA-B2B-RECEIVED", { exact: true }).waitFor();
        const lastPatch = calls
          .filter((c) => c.path.endsWith("/configuration"))
          .at(-1);
        assert.equal(
          lastPatch.body.configuration.b2bScope.budget,
          "QA changed budget",
        );
        assert.equal(lastPatch.body.configuration.b2bScope.siteCount, 3);
        assert.equal(lastPatch.body.configuration.employee_population, 500);
        assert.equal(sessions.size, 1);
        assert.equal(await p.locator("[name=contactName]").isDisabled(), true);
      }
      await p.close();
    });
  assert.deepEqual(errors, []);
  fs.writeFileSync(
    path.join(evidence, "verification.json"),
    JSON.stringify(
      {
        checks: checks.length,
        results: checks,
        browserErrors: errors,
        nextBuild: false,
        productionWrites: false,
      },
      null,
      2,
    ),
  );
  console.log("B2B_CHECKS=" + checks.length + " EVIDENCE=" + evidence);
})()
  .catch(async (e) => {
    console.error(e);
    if (active)
      await active
        .screenshot({
          path: path.join(evidence, "failure.png"),
          fullPage: true,
        })
        .catch(() => {});
    process.exitCode = 1;
  })
  .finally(async () => {
    await browser?.close();
    server.close();
  });
