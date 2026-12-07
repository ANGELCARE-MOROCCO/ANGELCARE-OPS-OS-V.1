/* Actual React request body + actual native validation; isolated local API fixture, no production requests or Next build. */
const fs = require("fs"),
  path = require("path"),
  os = require("os"),
  http = require("http"),
  assert = require("node:assert/strict"),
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
  r = require("../../angelcare-marketplace/category-native-experience/service-request.ts"),
  model = require("../../angelcare-marketplace/customer-experience/approved-service-configurator/model.ts");
const app = path.resolve(__dirname, "../.."),
  out = fs.mkdtempSync(path.join(os.tmpdir(), "service-request-")),
  evidence =
    process.env.SERVICE_CONFIGURATOR_EVIDENCE || path.join(out, "evidence");
fs.mkdirSync(evidence, { recursive: true });
const router = path.join(out, "router.tsx");
fs.writeFileSync(
  router,
  `import React from 'react';export const useLinkStatus=()=>({pending:false});export const usePathname=()=>location.pathname;export const useSearchParams=()=>new URLSearchParams(location.search);export const useRouter=()=>({push:u=>location.assign(u)});export default function Link({children,href,prefetch,onNavigate,...props}){return <a href={href} {...props}>{children}</a>}`,
);
esbuild.buildSync({
  entryPoints: [path.join(__dirname, "preview-entry.tsx")],
  outfile: path.join(out, "entry.js"),
  bundle: true,
  jsx: "automatic",
  alias: {
    '@/angelcare-marketplace/bd-network/public-actions': require('node:path').resolve(__dirname,'../bd-network-r1/browser-public-actions.ts'), "@": app, "next/link": router, "next/navigation": router },
  nodePaths: [app + "/node_modules"],
  logLevel: "warning",
});
let scenario = "published",
  mode = "published",
  calls = [],
  sessions = new Map(),
  createFault = false,
  patchFault = false,
  commitFault = false,
  origin,
  browser;
const checks = [],
  errors = [];
const send = (res, data, status = 200) => {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(
    JSON.stringify(
      status < 400 ? { data } : { error: { message: String(data) } },
    ),
  );
};
const nowPlus = (ms) => new Date(Date.now() + ms).toISOString();
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://localhost");
  let raw = "";
  for await (const chunk of req) raw += chunk;
  let body = {};
  try {
    body = JSON.parse(raw || "{}");
  } catch {}
  if (
    u.pathname.startsWith(
      "/api/angelcare-marketplace/conversion/category-native/session",
    )
  ) {
    calls.push({ path: u.pathname, method: req.method, body });
    const id = u.pathname.split("/")[6],
      action = u.pathname.split("/")[7];
    if (req.method === "POST" && !id) {
      let s = [...sessions.values()].find(
        (s) =>
          s.key === body.idempotencyKey && s.visitor === body.visitorReference,
      );
      if (!s) {
        const { data } = fixture(body.locale, mode);
        s = {
          id: crypto.randomUUID(),
          sessionKey: crypto.randomUUID(),
          key: body.idempotencyKey,
          visitor: body.visitorReference,
          locale: body.locale,
          schemaKey: data.schema.schema_key,
          status: "configuring",
          configuration: body.initialConfiguration,
          validation: {
            valid: true,
            errors: {},
            normalized: body.initialConfiguration,
            warnings: [],
          },
          conversionSession: { expires_at: nowPlus(60000) },
          priceSnapshot: null,
          availability: null,
        };
        sessions.set(s.sessionKey, s);
      }
      if (scenario === "create-retry" && !createFault) {
        createFault = true;
        return send(res, "QA · response lost after session creation", 503);
      }
      return send(res, s);
    }
    const s = sessions.get(id);
    if (!s || s.visitor !== body.visitorReference)
      return send(res, "QA · unknown session", 404);
    if (action === "configuration") {
      if (scenario === "patch-retry" && !patchFault) {
        patchFault = true;
        return send(res, "QA · retry configuration", 503);
      }
      const { data } = fixture(s.locale, mode);
      s.identity = body.identity;
      s.configuration = body.configuration;
      s.validation = r.serviceRequestValidation(
        data.schema,
        r.sourceValues(data),
        data.variantGroups,
        data.variants,
        body.configuration,
      );
      s.status = s.validation.valid
        ? "configuration_valid"
        : "configuration_invalid";
      return send(res, s);
    }
    if (action === "revalidate") {
      s.status =
        scenario === "unavailable" ? "unavailable" : "ready_for_review";
      s.priceSnapshot = {
        id: "qa-price",
        status:
          scenario === "quote"
            ? "quote_required"
            : scenario === "expired-price"
              ? "expired"
              : "valid",
        pricing_source:
          scenario === "quote"
            ? "quote_required"
            : scenario === "fixed"
              ? "finance_price_rule"
              : "catalog_fallback",
        pricing_model: scenario === "fixed" ? "fixed" : "starting_from",
        grand_total:
          scenario === "quote" ? null : scenario === "fixed" ? 450 : 400,
        currency_label: "Dh",
        valid_until: nowPlus(
          scenario === "expires-soon"
            ? 1000
            : scenario === "expired-price"
              ? -1000
              : 30000,
        ),
        evidence: {
          catalogPriceMode: scenario === "fixed" ? "fixed" : "starting_from",
        },
      };
      s.availability = {
        status:
          scenario === "unavailable"
            ? "unavailable"
            : scenario === "hold"
              ? "hold_required"
              : scenario === "quote"
                ? "configuration_required"
                : "available",
        authority: scenario === "quote" ? "manual_review" : "provider",
      };
      if (scenario === "expired-session") {
        s.conversionSession.expires_at = nowPlus(-1000);
        scenario = "published";
      }
      return send(res, s);
    }
    if (action === "commit") {
      if (scenario === "commit-retry" && !commitFault) {
        commitFault = true;
        return send(res, "QA · retry confirmation", 503);
      }
      if (
        !model.verificationCurrent(s) ||
        !body.consents.terms ||
        !body.consents.privacy
      )
        return send(res, "QA · not ready", 409);
      if (
        s.schemaKey === "non-medical-support-service" &&
        !body.consents.nonMedical
      )
        return send(res, "QA · nonmedical consent required", 400);
      s.outcome ||= {
        id: crypto.randomUUID(),
        public_reference: "QA-AC-RECEIVED-20261204",
        status: "submitted",
        outcome_type: "service_request",
        canonical_object_type: "family_request",
      };
      s.status = "committed";
      return send(res, {
        session: s,
        outcome: s.outcome,
        handoverType: "family_provider_mission",
        journeyReference: s.outcome.public_reference,
      });
    }
    return send(res, "QA · unknown action", 404);
  }
  if (u.pathname.startsWith("/api/")) return send(res, {});
  if (u.pathname === "/entry.js" || u.pathname === "/entry.css") {
    res.setHeader(
      "content-type",
      u.pathname.endsWith("css") ? "text/css" : "application/javascript",
    );
    return res.end(fs.readFileSync(path.join(out, u.pathname.slice(1))));
  }
  if (
    u.pathname.startsWith("/angelcare-marketplace/") &&
    /\.(?:jpg|jpeg|webp|png|svg)$/.test(u.pathname)
  ) {
    const file = path.join(app, "public", u.pathname);
    if (fs.existsSync(file)) {
      res.setHeader(
        "content-type",
        file.endsWith("webp")
          ? "image/webp"
          : file.endsWith("svg")
            ? "image/svg+xml"
            : "image/jpeg",
      );
      return res.end(fs.readFileSync(file));
    }
    res.writeHead(404);
    return res.end("missing fixture image");
  }
  res.setHeader("content-type", "text/html");
  res.end(
    '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/entry.css"><style>body{margin:0;font-family:Arial,sans-serif}button,input,select{font:inherit}</style></head><body><div id="root"></div><script src="/entry.js"></script></body></html>',
  );
});
async function check(name, fn) {
  await fn();
  checks.push({ name, pass: true });
  console.log("PASS " + name);
}
async function open(
  l = "fr",
  newMode = "published",
  apiMode = "published",
  width = 1440,
  extra = "",
) {
  scenario = apiMode;
  mode = newMode;
  calls = [];
  sessions = new Map();
  createFault = patchFault = commitFault = false;
  const p = await browser.newPage({ viewport: { width, height: 950 } });
  p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(
    origin +
      `/angelcare-marketplace/${l}/booking/babysitting-avance-routine-complete-hs-ac-001?locale=${l}&mode=${newMode}${extra}`,
  );
  await p.locator('[data-action="revalidate"]').waitFor();
  return p;
}
async function contacts(p, phone = false) {
  await p.locator('[data-contact="contactName"]').fill("QA Guest");
  await p
    .locator(`[data-contact="${phone ? "phone" : "email"}"]`)
    .fill(phone ? "0612345678" : "qa@example.invalid");
}
async function agreements(p, medical = false) {
  await p.locator('[data-consent="terms"]').check();
  await p.locator('[data-consent="privacy"]').check();
  if (medical) await p.locator('[data-consent="nonMedical"]').check();
}
async function verify(p) {
  await p.locator('[data-action="revalidate"]').click();
  await p.waitForFunction(
    () => document.querySelector("main").getAttribute("aria-busy") === "false",
  );
}
async function fresh(p) {
  await contacts(p);
  await agreements(p);
  await verify(p);
}
(async () => {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  origin = "http://127.0.0.1:" + server.address().port;
  const { chromium } = require(
    process.env.SERVICE_CONFIGURATOR_PLAYWRIGHT || "playwright",
  );
  let executablePath = process.env.SERVICE_CONFIGURATOR_CHROME;
  if (!executablePath)
    try {
      const installed = await import("@sparticuz/chromium");
      executablePath = await (installed.default || installed).executablePath();
    } catch {}
  browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  for (const l of ["fr", "en", "ar"])
    for (const width of [1440, 1024, 768, 390, 320])
      await check(
        `${l} ${width}px compact layout has no horizontal overflow`,
        async () => {
          const p = await open(l, "published", "published", width);
          assert.equal(
            await p.locator("main").getAttribute("dir"),
            l === "ar" ? "rtl" : "ltr",
          );
          assert.equal(
            await p.locator('[data-action="commit"]').isDisabled(),
            true,
          );
          assert.equal(await p.locator("[data-request-receipt]").count(), 0);
          assert.equal(
            await p.locator('[data-consent="nonMedical"]').count(),
            0,
          );
          assert.equal(
            await p.locator('[data-contact="email"]').getAttribute("required"),
            null,
          );
          assert.equal(
            await p
              .locator('[data-intent="requestedDate"]')
              .getAttribute("required"),
            null,
          );
          assert.equal(
            await p.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth + 1,
            ),
            true,
          );
          if (width === 1440 || width === 390)
            await p.screenshot({
              path: path.join(evidence, `${l}-${width}.png`),
              fullPage: true,
            });
          await p.close();
        },
      );
  await check(
    "empty contact gives a visible error before creating a session",
    async () => {
      const p = await open();
      await verify(p);
      assert.equal(calls.length, 0);
      assert.ok(await p.locator('[role="alert"]').count());
      await p.close();
    },
  );
  await check(
    "URL preferences survive; no final price, fake capacity or reference is shown",
    async () => {
      const selection = {
        requestedDate: "2026-12-20",
        requestedTime: "09:30",
        duration: "12 h",
        city: "Casablanca",
        childrenCount: 2,
      };
      const p = await open(
        "en",
        "published",
        "published",
        1440,
        "&selection=" + encodeURIComponent(JSON.stringify(selection)),
      );
      assert.equal(
        await p.locator('[data-intent="city"]').inputValue(),
        "Casablanca",
      );
      assert.equal(
        await p.locator('[data-intent="childrenCount"]').inputValue(),
        "2",
      );
      assert.equal(await p.locator("[data-checked-amount]").textContent(), "—");
      await fresh(p);
      assert.deepEqual(
        calls.map((c) => c.method),
        ["POST", "PATCH", "POST"],
      );
      assert.equal(calls[1].body.configuration.city, "Casablanca");
      assert.equal(await p.locator("[data-checked-amount]").textContent(), "—");
      assert.equal(await p.locator('[data-action="commit"]').isEnabled(), true);
      await p.close();
    },
  );
  await check(
    "editing any configuration or contact invalidates previous verification",
    async () => {
      const p = await open();
      await fresh(p);
      await p.locator('[data-intent="city"]').fill("Rabat");
      assert.equal(
        await p.locator('[data-action="commit"]').isDisabled(),
        true,
      );
      await verify(p);
      assert.equal(await p.locator('[data-action="commit"]').isEnabled(), true);
      await p.locator('[data-contact="contactName"]').fill("QA Changed");
      assert.equal(
        await p.locator('[data-action="commit"]').isDisabled(),
        true,
      );
      await p.close();
    },
  );
  await check(
    "phone-only guests can submit and receive the actual server reference once",
    async () => {
      const p = await open("ar");
      await contacts(p, true);
      await agreements(p);
      await verify(p);
      await p.locator('[data-action="commit"]').click();
      await p.locator("[data-request-receipt]").waitFor();
      assert.ok(
        (await p.locator("[data-request-receipt]").textContent()).includes(
          "QA-AC-RECEIVED-20261204",
        ),
      );
      assert.equal(calls.filter((c) => c.path.endsWith("/commit")).length, 1);
      assert.equal(await p.locator('[data-intent="city"]').isDisabled(), true);
      assert.equal(
        await p.locator('[data-action="revalidate"]').isDisabled(),
        true,
      );
      await p.screenshot({
        path: path.join(evidence, "ar-receipt.png"),
        fullPage: true,
      });
      await p.close();
    },
  );
  await check(
    "nonmedical consent is conditional and gates confirmation",
    async () => {
      const p = await open("en", "nonmedical");
      await contacts(p);
      await agreements(p);
      await verify(p);
      assert.equal(
        await p.locator('[data-action="commit"]').isDisabled(),
        true,
      );
      await p.locator('[data-consent="nonMedical"]').check();
      assert.equal(await p.locator('[data-action="commit"]').isEnabled(), true);
      await p.close();
    },
  );
  for (const apiMode of ["unavailable", "expired-price"])
    await check(`${apiMode} cannot confirm`, async () => {
      const p = await open("fr", "published", apiMode);
      await fresh(p);
      assert.equal(
        await p.locator('[data-action="commit"]').isDisabled(),
        true,
      );
      assert.equal(await p.locator("[data-checked-amount]").textContent(), "—");
      await p.close();
    });
  await check(
    "quote and hold results remain request-only, while fixed finance amount is displayed",
    async () => {
      for (const apiMode of ["quote", "hold", "fixed"]) {
        const p = await open("en", "published", apiMode);
        await fresh(p);
        assert.equal(
          await p.locator('[data-action="commit"]').isEnabled(),
          true,
        );
        assert.equal(
          await p.locator("[data-checked-amount]").textContent(),
          apiMode === "fixed" ? "450 Dh" : "—",
        );
        await p.close();
      }
    },
  );
  await check(
    "a snapshot expiring on an open page immediately disables confirmation",
    async () => {
      const p = await open("fr", "published", "expires-soon");
      await fresh(p);
      await p.waitForFunction(
        () => document.querySelector('[data-action="commit"]').disabled,
        {},
        { timeout: 5000 },
      );
      assert.equal(await p.locator("[data-checked-amount]").textContent(), "—");
      await p.close();
    },
  );
  await check(
    "expired journey restarts verification with a new create key and retains the draft",
    async () => {
      const p = await open("en", "published", "expired-session");
      await fresh(p);
      assert.equal(
        await p.locator('[data-action="commit"]').isDisabled(),
        true,
      );
      await verify(p);
      const creates = calls.filter((c) => c.path.endsWith("/session"));
      assert.equal(creates.length, 2);
      assert.notEqual(
        creates[0].body.idempotencyKey,
        creates[1].body.idempotencyKey,
      );
      assert.equal(
        await p.locator('[data-contact="contactName"]').inputValue(),
        "QA Guest",
      );
      assert.equal(await p.locator('[data-action="commit"]').isEnabled(), true);
      await p.close();
    },
  );
  for (const apiMode of ["create-retry", "patch-retry", "commit-retry"])
    await check(
      `${apiMode} retains selections and stable idempotency for retry`,
      async () => {
        const p = await open("en", "published", apiMode);
        await contacts(p);
        await agreements(p);
        await p.locator('[data-intent="city"]').fill("Rabat");
        await verify(p);
        if (apiMode !== "commit-retry") {
          assert.equal(
            await p.locator('[data-action="commit"]').isDisabled(),
            true,
          );
          await verify(p);
        }
        await p.locator('[data-action="commit"]').click();
        if (apiMode === "commit-retry") {
          await p.locator('[role="alert"]').waitFor();
          await p.locator('[data-action="commit"]').click();
        }
        await p.locator("[data-request-receipt]").waitFor();
        assert.equal(
          await p.locator('[data-intent="city"]').inputValue(),
          "Rabat",
        );
        const target = calls.filter((c) =>
          apiMode === "create-retry"
            ? c.path.endsWith("/session")
            : c.path.endsWith("/commit"),
        );
        if (apiMode !== "patch-retry")
          assert.equal(
            target[0].body.idempotencyKey,
            target[1].body.idempotencyKey,
          );
        await p.close();
      },
    );
  await check(
    "published recurrence and language options start unselected and remain required as applicable",
    async () => {
      const p = await open("en", "recurring");
      assert.equal(
        await p.getByRole("button", { name: "Sunday", exact: true }).count(),
        0,
      );
      assert.equal(await p.locator('[aria-pressed="true"]').count(), 0);
      await contacts(p);
      await agreements(p);
      await verify(p);
      assert.equal(
        await p.locator('[data-action="commit"]').isDisabled(),
        true,
      );
      await p.getByRole("button", { name: "Weekly", exact: true }).click();
      await p
        .getByRole("button", { name: "French", exact: true })
        .first()
        .click();
      await verify(p);
      assert.equal(await p.locator('[data-action="commit"]').isEnabled(), true);
      assert.deepEqual(
        calls.filter((c) => c.method === "PATCH").at(-1).body.configuration
          .available_days,
        [],
      );
      await p.close();
    },
  );
  await check(
    "blocked browser storage still permits a stable guest journey",
    async () => {
      const context = await browser.newContext();
      await context.addInitScript(() => {
        Object.defineProperty(Storage.prototype, "getItem", {
          value() {
            throw Error("blocked");
          },
        });
        Object.defineProperty(Storage.prototype, "setItem", {
          value() {
            throw Error("blocked");
          },
        });
      });
      scenario = "published";
      mode = "published";
      calls = [];
      sessions = new Map();
      const p = await context.newPage();
      await p.goto(
        origin + "/angelcare-marketplace/fr/booking/service?locale=fr",
      );
      await fresh(p);
      await p.locator('[data-action="commit"]').click();
      await p.locator("[data-request-receipt]").waitFor();
      assert.equal(new Set(calls.map((c) => c.body.visitorReference)).size, 1);
      await context.close();
    },
  );
  await check(
    "source imagery and Studio editorial override remain distinct",
    async () => {
      const p = await open("fr", "studio");
      const imgs = await p
        .locator("main img")
        .evaluateAll((xs) => xs.map((x) => x.getAttribute("src")));
      assert.ok(imgs.some((src) => src.endsWith("/school.jpg")));
      assert.ok(imgs[0].endsWith("/care.jpg"));
      assert.equal(
        (await p.locator('link[rel="preload"]').count()) +
          (await p.locator('head link[rel="preload"]').count()) >
          0,
        true,
      );
      await p.close();
    },
  );
  assert.deepEqual(errors, []);
  fs.writeFileSync(
    path.join(evidence, "verification.json"),
    JSON.stringify(
      {
        checks: checks.length,
        results: checks,
        browserErrors: errors,
        productionWrites: false,
        nextBuild: false,
      },
      null,
      2,
    ),
  );
  console.log("BROWSER_CHECKS=" + checks.length + "\nEVIDENCE=" + evidence);
})()
  .catch(async (error) => {
    console.error(error);
    process.exitCode = 1;
    try {
      const pages = browser?.contexts().flatMap((c) => c.pages()) || [];
      for (let i = 0; i < pages.length; i++)
        await pages[i].screenshot({
          path: path.join(evidence, `failure-${i}.png`),
          fullPage: true,
        });
    } catch {}
  })
  .finally(async () => {
    await browser?.close();
    server.close();
  });
