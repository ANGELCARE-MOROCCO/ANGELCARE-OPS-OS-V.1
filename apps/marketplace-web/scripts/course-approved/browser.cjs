/* Actual course and enrolment components; local API fixtures. No Next build or production transactions. */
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
  out = fs.mkdtempSync(path.join(os.tmpdir(), "course-approved-")),
  evidence = process.env.COURSE_EVIDENCE || path.join(out, "evidence");
fs.mkdirSync(evidence, { recursive: true });
const router = path.join(out, "router.tsx");
fs.writeFileSync(
  router,
  `import React from 'react';export const useLinkStatus=()=>({pending:false});export const usePathname=()=>location.pathname;export const useSearchParams=()=>new URLSearchParams(location.search);export const useRouter=()=>({push:u=>window.__courseNavigation=u,replace:u=>window.__courseNavigation=u});export const careOrbitLocation={assign:u=>window.__courseNavigation=u};export default function Link({children,href,prefetch,onNavigate,...props}){return <a href={href} {...props}>{children}</a>}`,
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
    assert.ok(u.pathname.includes("/public/courses/"));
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
        status: "valid",
        pricing_model: "starting_from",
        grand_total: 4100,
        currency_label: "MAD",
        valid_until: plus(scenario === "expired" ? -1000 : 60000),
        evidence: { catalogPriceMode: "starting_from" },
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
        public_reference: "QA-ACADEMY-RECEIVED",
        status: "submitted",
        outcome_type: "academy_enrollment",
      };
      s.status = "committed";
      return send(res, {
        session: s,
        outcome: s.outcome,
        handoverType: "academy_enrollment",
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
        name: "QA related course " + i,
        lead: "QA fixture",
        domain: "academy",
        schemaKey: "academy-course",
        schemaLabel: "Cours Academy",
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
      domain: "academy",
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
      (enrollment ? "enrollment/" : "marketplace/item/") +
      "accueil-parent-premium-a-l-entree?locale=" +
      l +
      "&mode=" +
      mode +
      (enrollment ? "&enrollment=1" : "") +
      extra,
  );
  await p
    .locator("[data-ac-academy-commerce],[data-ac-academy-configurator]")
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
  if (!process.env.COURSE_FUNCTIONS_ONLY) {
    for (const enrollment of [false, true])
      for (const l of ["fr", "en", "ar"])
        for (const width of [1440, 1024, 768, 390, 320])
          await check(
            `${enrollment ? "enrollment" : "detail"} ${l} ${width}px`,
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
                    (enrollment ? "enrollment" : "detail") +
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
      "structured",
      "blocked",
      "academy-cohort",
      "certification-pathway",
      "parent-workshop",
      "institutional-training",
    ])
      for (const enrollment of [false, true])
        await check(
          `${mode} ${enrollment ? "enrollment" : "detail"} state`,
          async () => {
            const p = await open({ mode, enrollment, width: 390, l: "en" });
            const g = await geometry(p);
            assert.ok(g.body <= 391, JSON.stringify(g));
            assert.deepEqual(g.rounded, []);
            if (mode === "blocked" && !enrollment)
              assert.equal(
                await p.locator("[data-action=enroll]").isDisabled(),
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
    "native selection persists into the enrollment request and is not a paid booking",
    async () => {
      const p = await open({ l: "en" });
      await p.locator('[class*="outcomes"] button').first().click();
      await p.locator('[id$="-brief"] input').fill("QA School");
      await p
        .locator('[id$="-brief"] textarea')
        .fill("QA context and priorities");
      await p.locator("[data-action=enroll]").click();
      const href = await p.evaluate(() => window.__courseNavigation);
      assert.ok(href.includes("/enrollment/"));
      const sel = JSON.parse(
        new URL(href, "http://qa").searchParams.get("selection"),
      );
      assert.equal(sel.organizationName, "QA School");
      assert.match(sel.learningGoal, /QA context/);
      assert.ok(!href.includes("checkout"));
      await p.close();
      const q = await open({
        l: "en",
        enrollment: true,
        extra: "&selection=" + encodeURIComponent(JSON.stringify(sel)),
      });
      assert.equal(
        await q.locator("[name=organizationName]").inputValue(),
        "QA School",
      );
      assert.match(
        await q.locator("[name=learningGoal]").inputValue(),
        /QA context/,
      );
      await q.close();
    },
  );
  await check(
    "published curriculum filtering and session selection stay functional",
    async () => {
      const p = await open({ mode: "structured", l: "en" });
      await p.locator('[class*="curriculumTools"] input').fill("no-match");
      assert.equal(await p.locator('[class*="moduleHead"]').count(), 0);
      await p.locator('[class*="curriculumTools"] input').fill("");
      assert.equal(await p.locator('[class*="moduleHead"]').count(), 1);
      await p
        .locator("select")
        .filter({
          has: p.locator(
            'option[value="11111111-2222-4333-8444-555555555555"]',
          ),
        })
        .selectOption("11111111-2222-4333-8444-555555555555");
      assert.equal(
        await p
          .locator('option[value="22222222-2222-4333-8444-555555555555"]')
          .evaluate((n) => n.disabled),
        true,
      );
      await p.locator("[data-action=enroll]").click();
      assert.ok(
        (await p.evaluate(() => window.__courseNavigation)).includes(
          "cohortId",
        ),
      );
      await p.close();
    },
  );
  await check(
    "empty reviews load, submit with receipt and refresh real counts",
    async () => {
      const p = await open({ l: "en" });
      const r = p.locator("[data-course-reviews]");
      await r.scrollIntoViewIfNeeded();
      await r.getByText("No reviews published yet.", { exact: true }).waitFor();
      await r.locator("[role=radiogroup] label").last().click();
      await r.locator("[name=displayName]").fill("QA reviewer");
      await r
        .locator("[name=review]")
        .fill("QA actual browser submission text.");
      await r.locator("button[type=submit]").click();
      await r
        .getByText("Thank you. Your review has been recorded.", { exact: true })
        .waitFor();
      await r
        .locator("article")
        .getByText("QA actual browser submission text.", { exact: true })
        .waitFor();
      assert.equal(reviews.length, 1);
      await p.close();
    },
  );
  await check(
    "review failure preserves the draft and never claims success",
    async () => {
      const p = await open({ l: "en", test: "review-retry" });
      const r = p.locator("[data-course-reviews]");
      await r.scrollIntoViewIfNeeded();
      await r.locator("[role=radiogroup] label").last().click();
      await r.locator("[name=displayName]").fill("QA reviewer");
      await r.locator("[name=review]").fill("QA retained review text.");
      await r.locator("button[type=submit]").click();
      await r.locator("[role=alert]").waitFor();
      assert.equal(
        await r.locator("[name=review]").inputValue(),
        "QA retained review text.",
      );
      assert.equal(reviews.length, 0);
      await r.locator("button[type=submit]").click();
      await r.getByText("Thank you. Your review has been recorded.").waitFor();
      assert.equal(reviews.length, 1);
      await p.close();
    },
  );
  await check(
    "advice enquiry uses native receipt and compact square dialog",
    async () => {
      const p = await open({ l: "en" });
      await p
        .locator('[class*="decision"] button')
        .filter({ hasText: "Talk to AngelCare" })
        .click();
      const d = p.locator("dialog[data-ac-course-advice]");
      await d.waitFor();
      await d.locator("[name=fullName]").fill("QA enquiry");
      await d.locator("[name=email]").fill("qa@example.test");
      await d.locator("[name=consent]").check();
      await d.locator("button[type=submit]").click();
      await d.getByText("QA-ACADEMY-ENQUIRY", { exact: true }).waitFor();
      assert.equal(
        await d.evaluate((n) => getComputedStyle(n).borderRadius),
        "0px",
      );
      await p.close();
    },
  );
  for (const test of ["", "commit-retry", "unavailable", "expired", "invalid"])
    await check("enrollment authority " + (test || "success"), async () => {
      const p = await open({ l: "en", enrollment: true, test });
      await contacts(p);
      await p.locator("[name=learnerType]").selectOption("organization");
      await p.locator("[name=organizationName]").fill("QA team");
      await p.locator("[name=learningGoal]").fill("QA scope");
      await p.locator("[data-action=verify]").click();
      await p.waitForFunction(
        () =>
          document.querySelector("[data-action=verify]")?.disabled === false,
      );
      await p.locator("input[type=checkbox]").nth(0).check();
      await p.locator("input[type=checkbox]").nth(1).check();
      if (["unavailable", "expired", "invalid"].includes(test)) {
        assert.equal(
          await p.locator("[data-action=commit]").isDisabled(),
          true,
        );
        assert.equal(
          await p.getByText("QA-ACADEMY-RECEIVED", { exact: true }).count(),
          0,
        );
      } else {
        assert.equal(await p.locator("[data-action=commit]").isEnabled(), true);
        await p.locator("[name=organizationName]").fill("QA changed");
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
            await p.getByText("QA-ACADEMY-RECEIVED", { exact: true }).count(),
            0,
          );
          await p.locator("[data-action=commit]").click();
        }
        await p.getByText("QA-ACADEMY-RECEIVED", { exact: true }).waitFor();
        assert.ok(
          calls.some(
            (c) =>
              c.path.endsWith("/configuration") &&
              c.body.configuration.organizationName === "QA changed",
          ),
        );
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
  console.log("COURSE_CHECKS=" + checks.length + " EVIDENCE=" + evidence);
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
