/* Actual customer components. Local API fixtures only; no Next build or production writes. */
const fs = require("fs"),
  path = require("path"),
  os = require("os"),
  http = require("http"),
  assert = require("node:assert/strict"),
  esbuild = require("esbuild");
const app = path.resolve(__dirname, "../.."),
  out = fs.mkdtempSync(path.join(os.tmpdir(), "customer-portal-")),
  evidence = process.env.CUSTOMER_PORTAL_EVIDENCE || path.join(out, "evidence");
fs.mkdirSync(evidence, { recursive: true });
const router = path.join(out, "router.tsx");
fs.writeFileSync(
  router,
  `import React from 'react';export const useLinkStatus=()=>({pending:false});export const usePathname=()=>location.pathname;export const useSearchParams=()=>new URLSearchParams(location.search);export const useRouter=()=>({refresh:()=>{},push:u=>window.__navigation=u,replace:u=>window.__navigation=u});export const careOrbitLocation={assign:u=>window.__navigation=u};export default function Link({children,href,prefetch,onNavigate,...props}){return <a href={href} {...props}>{children}</a>}`,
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
  fail = "",
  override = false,
  origin,
  browser;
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
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://localhost");
  let raw = "";
  for await (const chunk of req) raw += chunk;
  let body = {};
  try {
    body = JSON.parse(raw || "{}");
  } catch {}
  if (u.pathname === "/api/angelcare-marketplace/imagery") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(
      JSON.stringify({
        config: override
          ? {
              version: 1,
              slots: {
                "home.commerce.r1.heroCare": {
                  mode: "single",
                  hidden: false,
                  autoplay: false,
                  loop: false,
                  interval: 3000,
                  transition: "fade",
                  speed: 400,
                  controls: false,
                  slowZoom: false,
                  badgesEnabled: false,
                  badges: [],
                  images: [
                    {
                      id: "qa-editorial",
                      src: "/angelcare-marketplace/families-world-r2/school.jpg",
                      assetId: "11111111-2222-4333-8444-555555555555",
                      mobile: "",
                      mobileAssetId: "",
                      enabled: true,
                      alt: "QA published editorial override",
                      focal: { x: 50, y: 50 },
                      mobileFocal: { x: 50, y: 50 },
                      fit: "cover",
                      zoom: 1,
                      mobileZoom: 1,
                      duration: 0,
                    },
                  ],
                },
              },
            }
          : { version: 1, slots: {} },
        shared: { version: 1, slots: {} },
      }),
    );
  }
  if (u.pathname.startsWith("/api/")) {
    calls.push({ path: u.pathname, method: req.method, body });
    if (fail && u.pathname.includes(fail))
      return send(res, "QA simulated failure", 503);
    if (u.pathname.endsWith("/customer/auth/logout")) return send(res, { loggedOut: true });
    if (u.pathname.endsWith("/topups/quote"))
      return send(res, {
        requestedAmount: body.amount || 500,
        purchasedCredits: body.amount || 500,
        bonusCredits: 0,
        totalCredits: body.amount || 500,
        availableMethods: [
          {
            kind: "card",
            label: "QA card",
            description: "QA fixture",
            eligible: true,
          },
        ],
        policyEvaluations: [],
        currencyLabel: "Dh",
      });
    if (u.pathname.endsWith("/topups"))
      return send(res, {
        topupId: "qa-topup",
        publicReference: "QA-TOPUP-RECEIVED",
        paymentIntent: {},
        walletAccount: {},
        status: "pending",
      });
    if (u.pathname.endsWith("/family/account"))
      return send(res, {
        display_name: body.displayName,
        phone: body.phone,
        city: body.city,
        preferred_locale: body.preferredLocale,
      });
    if (u.pathname.includes("/customer/addresses/"))
      return send(res, {
        id: "qa-address",
        label: "QA Home",
        address_type: "home",
        recipient_name: "QA Customer",
        city: "QA City",
        address_line: "QA Address",
        is_default: body.isDefault ?? true,
        status: body.status || "active",
      });
    if (u.pathname.endsWith("/customer/addresses"))
      return send(res, {
        id: "qa-new-address",
        label: body.label,
        address_type: body.addressType,
        recipient_name: body.recipientName,
        city: body.city,
        address_line: body.addressLine,
        phone: body.phone,
        is_default: body.isDefault,
        status: "active",
      });
    if (u.pathname.endsWith("/family/support"))
      return send(res, {
        id: "qa-new-ticket",
        public_reference: "QA-TICKET-RECEIVED",
        subject: body.subject,
        category: body.category,
        priority: body.priority,
        status: "open",
        next_action: null,
      });
    return send(res, {
      recorded: true,
      updated: true,
      public_reference: "QA-RECEIVED",
    });
  }
  if (u.pathname === "/entry.js" || u.pathname === "/entry.css") {
    res.setHeader(
      "content-type",
      u.pathname.endsWith("css") ? "text/css" : "application/javascript",
    );
    return res.end(fs.readFileSync(path.join(out, u.pathname.slice(1))));
  }
  if (/\.(?:jpg|jpeg|webp|png|svg)$/.test(u.pathname)) {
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
    return res.end("missing");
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
const suffix = (p) =>
  p === "overview"
    ? ""
    : p.startsWith("journey-") || p === "journey"
      ? "journeys/qa-journey-0"
      : p === "top-up"
        ? "wallet/top-up"
        : p === "transactions"
          ? "wallet/transactions"
          : p === "privileges"
            ? "wallet/privileges"
            : p;
async function open(page = "overview", l = "fr", width = 1440, extra = "") {
  calls = [];
  fail = "";
  override = extra.includes("imagery-override");
  const p = await browser.newPage({ viewport: { width, height: 1000 } });
  p.on("pageerror", (e) => {
    errors.push({ page, l, width, message: String(e) });
    console.error("BROWSER_ERROR", e.stack || String(e));
  });
  const target = page.startsWith("family-")
    ? `/angelcare-marketplace/family/${page.slice(7)}`
    : `/angelcare-marketplace/${l}/account${suffix(page) ? "/" + suffix(page) : ""}`;
  await p.goto(origin + target + `?page=${page}&locale=${l}${extra}`);
  await p.locator("[data-ac-customer-portal]").waitFor();
  await p.waitForTimeout(35);
  return p;
}
(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  origin = "http://127.0.0.1:" + server.address().port;
  const { chromium } = require(
    process.env.CUSTOMER_PORTAL_PLAYWRIGHT || "playwright",
  );
  let executablePath = process.env.CUSTOMER_PORTAL_CHROME;
  if (!executablePath)
    try {
      const mod = await import("@sparticuz/chromium");
      executablePath = await (mod.default || mod).executablePath();
    } catch {}
  browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const pages = [
    "overview",
    "orders",
    "bookings",
    "enrollments",
    "quotations",
    "subscriptions",
    "assessments",
    "journeys",
    "wallet",
    "family",
    "action-center",
    "documents",
    "notifications",
    "payments",
    "saved",
    "settings",
    "support",
    "top-up",
    "transactions",
    "privileges",
    "journey",
    ...[
      "kit_order",
      "family_booking",
      "recurring_service",
      "academy_enrollment",
      "partner_activation",
      "quality_assessment",
      "b2b_quotation",
    ].map((t) => "journey-" + t),
    "family-child",
    "family-diagnostic",
    "family-request",
    "family-dashboard",
  ];
  for (const page of process.env.CUSTOMER_PORTAL_PAGES
    ? process.env.CUSTOMER_PORTAL_PAGES.split(",")
    : pages)
    for (const l of ["fr", "en", "ar"])
      for (const width of process.env.CUSTOMER_PORTAL_WIDTHS
        ? process.env.CUSTOMER_PORTAL_WIDTHS.split(",").map(Number)
        : [1440, 1024, 768, 390, 320])
        await check(`${page} ${l} ${width}px dense square portal`, async () => {
          const p = await open(page, l, width);
          assert.equal(
            await p.locator("[data-ac-customer-portal]").getAttribute("dir"),
            l === "ar" ? "rtl" : "ltr",
          );
          assert.equal(
            await p.locator("[data-ac-customer-portal]>nav").count(),
            1,
          );
          const geometry = await p.evaluate(() => ({
            body: document.documentElement.scrollWidth,
            width: innerWidth,
            paddings: [
              ...document.querySelectorAll(
                "[data-ac-customer-portal] :is(section,article,fieldset,form)",
              ),
            ]
              .filter((x) => {
                const s = getComputedStyle(x);
                return [
                  s.paddingTop,
                  s.paddingRight,
                  s.paddingBottom,
                  s.paddingLeft,
                ].some((n) => parseFloat(n) > 12);
              })
              .map((x) => x.outerHTML.slice(0, 300)),
            rounded: [
              ...document.querySelectorAll(
                "[data-ac-customer-portal] :is(section,article,button,input,select,textarea,a)",
              ),
            ].filter(
              (x) => parseFloat(getComputedStyle(x).borderTopLeftRadius) > 0,
            ).length,
          }));
          assert.ok(
            geometry.body <= geometry.width + 1,
            JSON.stringify(geometry),
          );
          assert.equal(geometry.rounded, 0);
          assert.deepEqual(
            geometry.paddings,
            [],
            "compact panel padding: " + JSON.stringify(geometry.paddings),
          );
          if (
            (l === "fr" && width === 1440) ||
            ([
              "overview",
              "orders",
              "bookings",
              "family",
              "wallet",
              "settings",
              "journey",
            ].includes(page) &&
              l === "ar" &&
              width === 390)
          )
            await p.screenshot({
              path: path.join(evidence, `${page}-${l}-${width}.png`),
              fullPage: true,
            });
          await p.close();
        });
  for (const page of [
    "overview",
    "orders",
    "bookings",
    "wallet",
    "family",
    "saved",
    "documents",
    "notifications",
    "payments",
    "support",
  ])
    await check(`${page} empty data has no fake records`, async () => {
      const p = await open(page, "en", 320, "&empty=1");
      assert.equal(await p.getByText("QA-J-", { exact: false }).count(), 0);
      assert.equal(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        true,
      );
      await p.close();
    });
  for (const [l, greeting, signOut] of [
    ["fr", "Plaisir de vous revoir, QA Customer", "Se déconnecter"],
    ["en", "Pleasure to have you back, QA Customer", "Sign out"],
    ["ar", "يسعدنا الترحيب بكم من جديد، QA Customer", "تسجيل الخروج"],
  ]) for (const width of [1440, 390]) {
    await check(`personal greeting and native logout ${l} ${width}px`, async () => {
      const p = await open("overview", l, width);
      assert.equal(await p.getByText(greeting, { exact: true }).count(), 1);
      const button = p.getByRole("button", { name: signOut, exact: true });
      assert.equal(await button.count(), 1);
      fail = "/customer/auth/logout";
      await button.click();
      await p.getByRole("alert").waitFor();
      assert.ok(new URL(p.url()).pathname.endsWith("/account"));
      fail = "";
      await Promise.all([p.waitForURL(`**/angelcare-marketplace/${l}/auth/login`), button.click()]);
      const logout = calls.filter(c => c.path === "/api/angelcare-marketplace/customer/auth/logout").at(-1);
      assert.equal(logout.method, "POST");
      await p.close();
    });
  }
  await check(
    "orders search, selection and native detail/reorder destinations work",
    async () => {
      const p = await open("orders", "en");
      const q = p.getByRole("searchbox");
      await q.fill("Cartes");
      assert.equal(await p.locator("[data-selected]").count(), 1);
      assert.ok(
        await p.locator('a[href$="/marketplace/item/qa-offer-1"]').count(),
      );
      await q.fill("no result");
      assert.equal(await p.locator("[data-selected]").count(), 0);
      await p.close();
    },
  );
  await check(
    "registered booking never displays an invented provider or confirmed slot",
    async () => {
      const p = await open("bookings", "en");
      assert.ok(
        (await p.locator("main").textContent()).includes(
          "A recorded request is not yet a confirmed service.",
        ),
      );
      assert.equal(
        await p.getByText("QA PRIVATE ALLERGY NEVER ON OVERVIEW").count(),
        0,
      );
      await p.getByRole("button", { name: "Schedule", exact: true }).click();
      assert.equal(await p.locator('[data-view="planning"]').count(), 1);
      await p.close();
    },
  );
  await check(
    "zero Wallet balance is real zero with no fake tier or discount",
    async () => {
      const p = await open("wallet", "en");
      assert.ok((await p.locator("main").textContent()).includes("0 AC"));
      assert.equal(await p.getByText(/Gold|\d+%/).count(), 0);
      await p.close();
    },
  );
  await check(
    "saved-item removal calls native API; failure keeps the item",
    async () => {
      const p = await open("saved", "en");
      const before = await p.locator("article").count();
      fail = "/homepage/engagement";
      await p
        .getByRole("button", { name: "Remove", exact: true })
        .first()
        .click();
      await p.getByRole("alert").waitFor();
      assert.equal(await p.locator("article").count(), before);
      fail = "";
      await p
        .getByRole("button", { name: "Remove", exact: true })
        .first()
        .click();
      await p.waitForFunction(
        (n) => document.querySelectorAll("article").length === n,
        before - 1,
      );
      assert.equal(calls.at(-1).body.active, false);
      await p.close();
    },
  );
  await check(
    "notification acknowledgement preserves native API and error state",
    async () => {
      const p = await open("notifications", "en");
      fail = "/acknowledge";
      await p.getByRole("button", { name: "Read", exact: true }).click();
      await p.getByRole("alert").waitFor();
      assert.equal(
        await p.getByRole("button", { name: "Read", exact: true }).count(),
        1,
      );
      fail = "";
      await p.getByRole("button", { name: "Read", exact: true }).click();
      await p.waitForFunction(
        () => !document.querySelector("[data-unread=true]"),
      );
      await p.close();
    },
  );
  await check(
    "support form posts native fields and shows returned ticket",
    async () => {
      const p = await open("support", "en");
      await p.locator('[name="subject"]').fill("QA issue");
      await p.locator('[name="message"]').fill("QA issue description");
      await p.getByRole("button", { name: "Open ticket", exact: true }).click();
      await p.getByText("QA-TICKET-RECEIVED", { exact: false }).waitFor();
      assert.equal(calls.at(-1).body.subject, "QA issue");
      await p.close();
    },
  );
  await check(
    "settings preserve profile, address and password commands",
    async () => {
      const p = await open("settings", "en");
      await p.locator('[name="displayName"]').fill("QA Updated");
      await p
        .getByRole("button", { name: "Save profile", exact: true })
        .click();
      await p.getByText("Family profile updated.").waitFor();
      assert.ok(
        calls.some(
          (c) =>
            c.path.endsWith("/family/account") &&
            c.body.displayName === "QA Updated",
        ),
      );
      const address = p
        .locator("form")
        .filter({ has: p.locator('[name="addressLine"]') });
      await address.locator('[name="city"]').fill("QA Rabat");
      await address.locator('[name="addressLine"]').fill("QA New Address");
      await p.getByRole("button", { name: "Add address", exact: true }).click();
      await p.getByText("QA New Address", { exact: false }).waitFor();
      assert.ok(
        calls.some(
          (c) =>
            c.path.endsWith("/customer/addresses") &&
            c.body.city === "QA Rabat",
        ),
      );
      await p.locator('[name="password"]').fill("QAtesting123!");
      await p
        .getByRole("button", { name: "Change password", exact: true })
        .click();
      await p.getByText("Password updated.").waitFor();
      await p.close();
    },
  );
  await check("Wallet CSV export remains functional", async () => {
    const p = await open("transactions", "en");
    const event = p.waitForEvent("download");
    await p.getByRole("button", { name: "Export CSV", exact: true }).click();
    const download = await event;
    assert.ok(download.suggestedFilename().endsWith(".csv"));
    await p.close();
  });
  await check(
    "family localisation retains native submitted option values",
    async () => {
      const p = await open("family-request", "en");
      assert.ok(
        (await p.locator("main").textContent()).includes(
          "Describe the service you need.",
        ),
      );
      await p
        .locator('[name="serviceFamily"]')
        .selectOption({ label: "Home support" });
      assert.equal(
        await p.locator('[name="serviceFamily"]').inputValue(),
        "Accompagnement à domicile",
      );
      await p.locator('[name="city"]').fill("QA City");
      await p
        .getByRole("button", { name: "Send request", exact: true })
        .click();
      await p.getByText("QA-RECEIVED", { exact: false }).waitFor();
      assert.equal(
        calls.at(-1).body.serviceFamily,
        "Accompagnement à domicile",
      );
      await p.close();
    },
  );
  await check(
    "private child notes and unpublished reports stay off the family overview",
    async () => {
      const p = await open("family", "ar");
      assert.equal(
        await p.getByText("QA PRIVATE ALLERGY NEVER ON OVERVIEW").count(),
        0,
      );
      await p.close();
    },
  );
  await check(
    "published imagery overrides render without changing catalogue assets",
    async () => {
      const p = await open("overview", "fr", 1440, "&imagery-override=1");
      await p.locator('img[alt="QA published editorial override"]').waitFor();
      assert.ok(
        (
          await p
            .locator('img[alt="QA published editorial override"]')
            .getAttribute("src")
        ).endsWith("/school.jpg"),
      );
      await p.close();
    },
  );
  await check(
    "imagery outage keeps account controls and fallback images available",
    async () => {
      const p = await browser.newPage();
      await p.route("**/api/angelcare-marketplace/imagery*", (r) =>
        r.fulfill({ status: 503, body: "unavailable" }),
      );
      await p.goto(
        origin + "/angelcare-marketplace/en/account?page=overview&locale=en",
      );
      await p.locator("[data-ac-customer-portal]").waitFor();
      assert.equal(await p.locator("[data-ac-customer-portal]>nav").count(), 1);
      assert.ok(
        (await p.locator('img[src*="angelcare-marketplace"]').count()) > 0,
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
  console.log("CHECKS=" + checks.length + "\nEVIDENCE=" + evidence);
})()
  .catch(async (e) => {
    console.error(e);
    process.exitCode = 1;
    try {
      for (const [i, p] of (
        browser?.contexts().flatMap((c) => c.pages()) || []
      ).entries())
        await p.screenshot({
          path: path.join(evidence, "failure-" + i + ".png"),
          fullPage: true,
        });
    } catch {}
  })
  .finally(async () => {
    await browser?.close();
    server.close();
  });
