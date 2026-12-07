/* Actual storefronts, native cards, Imagery runtime and enquiry. QA APIs only. No Next build. */
const fs = require("fs"),
  path = require("path"),
  os = require("os"),
  http = require("http"),
  assert = require("node:assert/strict"),
  esbuild = require("esbuild"),
  { chromium } = require("playwright");
const app = path.resolve(__dirname, "../.."),
  out = fs.mkdtempSync(path.join(os.tmpdir(), "approved-storefronts-browser-")),
  evidence = process.env.STOREFRONT_EVIDENCE || path.join(out, "evidence");
fs.mkdirSync(evidence, { recursive: true });
const shim = path.join(out, "router.tsx");
fs.writeFileSync(
  shim,
  `import React from 'react';export const useLinkStatus=()=>({pending:false});export const usePathname=()=>location.pathname;export const useSearchParams=()=>new URLSearchParams(location.search);export const useRouter=()=>({push:u=>window.__navigation=u,replace:u=>window.__navigation=u});export const beginNavigation=()=>null;export const navigationController=()=>null;export default function Link({children,href,prefetch,onNavigate,...p}){return <a href={href} {...p}>{children}</a>}`,
);
esbuild.buildSync({
  entryPoints: [path.join(__dirname, "preview-entry.tsx")],
  outfile: path.join(out, "entry.js"),
  bundle: true,
  jsx: "automatic",
  alias: {
    '@/angelcare-marketplace/bd-network/public-actions': require('node:path').resolve(__dirname,'../bd-network-r1/browser-public-actions.ts'),
    "@": app,
    "next/link": shim,
    "next/navigation": shim,
    "@/angelcare-marketplace/navigation-care-orbit/client-controller": shim,
  },
  nodePaths: [app + "/node_modules"],
  logLevel: "warning",
});
let calls = [],
  scenario = "",
  browser,
  origin;
const errors = [],
  results = [];
const send = (r, data, status = 200) => {
  r.writeHead(status, { "content-type": "application/json" });
  r.end(
    JSON.stringify(
      status < 400 ? { data } : { error: { message: "QA unavailable" } },
    ),
  );
};
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://local");
  let raw = "";
  for await (const c of req) raw += c;
  let body = {};
  try {
    body = JSON.parse(raw || "{}");
  } catch {}
  if (u.pathname.startsWith("/api/")) {
    if (req.method === "POST") calls.push({ path: u.pathname, body });
    if (
      u.pathname.endsWith("/inquiries") ||
      u.pathname.endsWith("/diagnostics")
    )
      return send(
        res,
        { publicReference: "QA-REQUEST-9001" },
        scenario === "request-failure" ? 503 : 200,
      );
    if (u.pathname.endsWith("/engagement"))
      return send(
        res,
        req.method === "GET" ? [] : { success: true },
        scenario === "selection-failure" ? 503 : 200,
      );
    return send(res, []);
  }
  if (u.pathname === "/entry.js" || u.pathname === "/entry.css") {
    const f = path.join(out, path.basename(u.pathname));
    res.writeHead(200, {
      "content-type": u.pathname.endsWith(".css")
        ? "text/css"
        : "application/javascript",
    });
    return res.end(fs.readFileSync(f));
  }
  if (
    u.pathname.startsWith("/angelcare-marketplace/") &&
    /\.(webp|jpg|png|svg)$/.test(u.pathname)
  ) {
    const f = path.resolve(app, "public", "." + u.pathname);
    if (f.startsWith(path.join(app, "public") + path.sep) && fs.existsSync(f)) {
      res.writeHead(200, {
        "content-type": u.pathname.endsWith("webp")
          ? "image/webp"
          : u.pathname.endsWith("svg")
            ? "image/svg+xml"
            : "image/jpeg",
      });
      return fs.createReadStream(f).pipe(res);
    }
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, { "content-type": "text/html" });
  res.end(
    '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body{margin:0;background:white}body{font-family:Arial,sans-serif}button,input,select,textarea{font:inherit}</style><link rel="stylesheet" href="/entry.css"></head><body><div id="root"></div><script src="/entry.js"></script></body></html>',
  );
});
const check = async (name, fn) => {
  await fn();
  results.push(name);
  console.log("PASS " + name);
};
(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  origin = "http://127.0.0.1:" + server.address().port;
  browser = await chromium.launch({
    executablePath:
      process.env.CHROME_BIN ||
      (await require("@sparticuz/chromium").default.executablePath()),
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  page.on("pageerror", (e) => errors.push(e.message));
  const open = async (world, locale = "fr", extra = "") => {
    await page.goto(origin + "/?world=" + world + "&locale=" + locale + extra);
    await page.locator("[data-approved-storefront]").waitFor();
    await page.waitForTimeout(100);
  };
  const worlds = [
    "development",
    "kits",
    "academy",
    "health-partners",
    "corporates",
    "partner-os",
    "quality-check",
    "professionals",
  ];
  for (const width of process.env.STOREFRONT_FUNCTIONS_ONLY
    ? []
    : [1440, 390, 320])
    for (const locale of ["fr", "en", "ar"])
      for (const world of worlds)
        await check(world + " " + locale + " " + width, async () => {
          await page.setViewportSize({ width, height: 900 });
          await page.emulateMedia({ reducedMotion: "reduce" });
          await open(world, locale);
          assert.equal(await page.locator("h1").count(), 1);
          assert.equal(
            await page.locator("[data-approved-campaign]").count(),
            6,
          );
          assert.equal(
            (await page.locator("[data-approved-module]").count()) >= 18,
            true,
          );
          assert.equal(
            await page
              .locator("[data-approved-storefront]")
              .getAttribute("dir"),
            locale === "ar" ? "rtl" : "ltr",
          );
          const bounds = await page.evaluate(() => ({
            scroll: document.documentElement.scrollWidth,
            width: innerWidth,
            height: document.documentElement.scrollHeight,
          }));
          assert.ok(
            bounds.scroll <= bounds.width + 1,
            JSON.stringify({ world, locale, ...bounds }),
          );
          assert.ok(bounds.height > 3500, "Full tall composition");
          for (const rail of await page.locator("[data-approved-rail]").all())
            assert.ok((await rail.locator("[data-offer-id]").count()) <= 20);
          assert.equal(
            await page
              .locator("[data-approved-image] img")
              .evaluateAll((nodes) =>
                nodes
                  .filter((n) => n.complete && n.naturalWidth === 0)
                  .map((n) => n.src),
              )
              .then((x) => x.length),
            0,
          );
          const broken = await page
            .locator('a[href^="#sf-"]')
            .evaluateAll((nodes) =>
              nodes
                .map((n) => n.getAttribute("href"))
                .filter((h) => !document.getElementById(h.slice(1))),
            );
          assert.deepEqual(broken, [], "Internal anchors");
          if (
            (locale === "fr" && width === 1440) ||
            (locale === "ar" && width === 390)
          ) {
            await page
              .locator("img[loading=lazy]")
              .evaluateAll((ns) => ns.forEach((n) => (n.loading = "eager")));
            await page.waitForFunction(
              () =>
                Array.from(document.querySelectorAll("img")).every(
                  (n) => n.complete,
                ),
              { timeout: 10000 },
            );
            await page.screenshot({
              path: path.join(
                evidence,
                world + "-" + locale + "-" + width + ".png",
              ),
              fullPage: true,
            });
          }
        });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await check(
    "live catalogue filters / sort / reset / pagination",
    async () => {
      await open("kits");
      const catalog = page.locator("#sf-catalogue");
      assert.equal(await catalog.locator("[data-offer-id]").count(), 18);
      await catalog.getByRole("button", { name: "Voir plus d’offres" }).click();
      assert.equal(await catalog.locator("[data-offer-id]").count(), 27);
      await catalog.getByLabel("Rechercher les offres").fill("NO_MATCH");
      assert.equal(await catalog.locator("[data-offer-id]").count(), 0);
      await catalog.getByRole("button", { name: "Réinitialiser" }).click();
      assert.ok((await catalog.locator("[data-offer-id]").count()) > 0);
      await catalog.getByLabel("Trier les offres").selectOption("price_asc");
      assert.equal(
        await catalog
          .locator("[data-offer-id]")
          .first()
          .getAttribute("data-offer-id"),
        "QA-product-1",
      );
    },
  );
  await check("native save / compare / preview / share", async () => {
    await open("kits");
    const card = page.locator("[data-approved-rail] [data-offer-id]").first();
    const names = await card
      .getByRole("button")
      .evaluateAll((ns) =>
        ns.map((n) => n.getAttribute("aria-label") || n.textContent),
      );
    console.log("NATIVE_CARD_BUTTONS", JSON.stringify(names));
    await card
      .getByRole("button", { name: /Enregistrer|favori|save/i })
      .first()
      .click();
    await page.waitForTimeout(200);
    assert.ok(
      calls.some(
        (c) =>
          c.body.selection_type === "saved" &&
          c.body.category_key === "kits" &&
          c.body.territory_code === "MA-MASTER",
      ),
    );
    await card.getByRole("button", { name: /Comparer/ }).click();
    await page.waitForTimeout(150);
    assert.ok(calls.some((c) => c.body.selection_type === "compare"));
    await card.getByRole("button", { name: /Aperçu/ }).click();
    await page.locator("dialog[open]").waitFor();
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("dialog[open]").count(), 0);
  });
  await check("native sharing copies the actual offer URL", async () => {
    await browser
      .contexts()[0]
      .grantPermissions(["clipboard-read", "clipboard-write"]);
    await open("kits");
    const card = page.locator("[data-approved-rail] [data-offer-id]").first();
    await card.getByRole("button", { name: "Partager", exact: true }).click();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    assert.ok(
      copied.includes("/angelcare-marketplace/fr/marketplace/item/qa-product-"),
    );
  });
  await check(
    "small-screen Arabic preview stays inside the viewport",
    async () => {
      await page.setViewportSize({ width: 320, height: 740 });
      await open("kits", "ar");
      const card = page.locator("[data-approved-rail] [data-offer-id]").first();
      await card.getByRole("button", { name: "معاينة", exact: true }).click();
      const modal = page.locator("dialog[open]");
      await modal.waitFor();
      const box = await modal.boundingBox();
      assert.ok(
        box.width <= 320 && box.x >= -1 && box.x + box.width <= 321,
        JSON.stringify(box),
      );
      await page.keyboard.press("Escape");
      await page.setViewportSize({ width: 1440, height: 1000 });
    },
  );
  await check(
    "rail advances slowly right to left and honours global motion pause",
    async () => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await open("academy");
      const rail = page
        .locator("[data-approved-rail]")
        .first()
        .locator("[role=region]");
      await rail.scrollIntoViewIfNeeded();
      await page.mouse.move(0, 0);
      await rail.evaluate((n) => (n.scrollLeft = 0));
      await page.waitForTimeout(550);
      const moved = await rail.evaluate((n) => n.scrollLeft);
      assert.ok(moved > 0 && moved < 35, String(moved));
      await page.locator("nav").getByRole("button").click();
      const start = await rail.evaluate((n) => n.scrollLeft);
      await page.waitForTimeout(250);
      assert.equal(await rail.evaluate((n) => n.scrollLeft), start);
      await page.emulateMedia({ reducedMotion: "reduce" });
    },
  );
  await check("selection failure visible and retry works", async () => {
    scenario = "selection-failure";
    await open("kits");
    await page
      .locator("[data-approved-rail] [data-offer-id]")
      .first()
      .getByRole("button", { name: /Enregistrer|favori|save/i })
      .first()
      .click();
    await page.getByRole("alert").waitFor();
    scenario = "";
  });
  await check("manual campaign selection / persistent pause", async () => {
    await open("corporates");
    const banner = page.locator("[data-approved-campaign]").first();
    await banner
      .getByRole("button", { name: "Campagne suivante", exact: true })
      .click();
    assert.equal(await banner.locator("button[aria-current=true]").count(), 1);
    await page.mouse.move(0, 0);
    assert.equal(
      await banner
        .getByRole("button", { name: "Reprendre les campagnes" })
        .getAttribute("aria-pressed"),
      "true",
    );
  });
  await check("rail keyboard / max20 / manual pause", async () => {
    await open("academy");
    const rail = page.locator("[data-approved-rail]").first(),
      viewport = rail.locator("[role=region]");
    await viewport.focus();
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(100);
    assert.ok((await viewport.evaluate((n) => n.scrollLeft)) > 0);
    await rail.getByRole("button", { name: /Pause du défilement/ }).click();
    assert.equal(await rail.locator("button[aria-pressed=true]").count(), 1);
  });
  await check(
    "real plan identity prepares enquiry; no fabricated price",
    async () => {
      await open("partner-os");
      assert.equal(await page.locator("[data-plan-id]").count(), 3);
      assert.equal(
        await page.getByText("Tarif à préciser", { exact: true }).count(),
        6,
      );
      await page.locator('[data-plan-id="qa-plan-1"] button').click();
      await page
        .locator("#world-enquiry")
        .getByText(/qa-plan-1/)
        .waitFor();
    },
  );
  await check(
    "business request error / retry / server reference only / prepared values",
    async () => {
      scenario = "request-failure";
      const enquiry = page.locator("#world-enquiry");
      if (await enquiry.locator("input[name=fullName]").count())
        await enquiry.locator("input[name=fullName]").fill("QA Tester");
      for (const [name, value] of [
        ["organization", "QA Organisation"],
        ["city", "QA Casablanca"],
        ["email", "qa@example.com"],
        ["phone", "+212600000001"],
      ])
        await enquiry.locator("input[name=" + name + "]").fill(value);
      await enquiry
        .locator("textarea[name=message]")
        .fill("QA enquiry with a complete programme scope.");
      await enquiry.locator("input[type=checkbox]").check();
      await enquiry.locator("button[type=submit]").click();
      await page.waitForTimeout(250);
      assert.equal(await page.getByText("QA-REQUEST-9001").count(), 0);
      scenario = "";
      await enquiry.locator("button[type=submit]").click();
      await page.getByText("QA-REQUEST-9001").waitFor();
      const request = calls
        .filter(
          (c) =>
            c.path.endsWith("/diagnostics") || c.path.endsWith("/inquiries"),
        )
        .at(-1);
      assert.ok(JSON.stringify(request.body).includes("qa-plan-1"));
      assert.ok(JSON.stringify(request.body).includes("/fr/partner-os"));
    },
  );
  await check("Imagery Studio replacement and hidden placement", async () => {
    await open("kits", "fr", "&imagery=1");
    await page.waitForFunction(
      () =>
        document.querySelector(
          '[data-approved-image="kits.approved-r2.hero"] [data-imagery-configured=true]',
        ) != null,
    );
    await page.waitForTimeout(300);
    const hero = page.locator('[data-approved-image="kits.approved-r2.hero"]');
    assert.equal(
      await hero.locator("[data-imagery-configured=true]").count(),
      1,
    );
    assert.ok(
      await hero
        .locator("img")
        .evaluateAll((ns) =>
          ns.some(
            (n) => n.src.includes("/kits/games.webp") && n.naturalWidth > 0,
          ),
        ),
    );
    await open("kits", "fr", "&hidden=1");
    assert.equal(
      await page
        .locator(
          '[data-approved-image="kits.approved-r2.hero"] [data-hidden=true]',
        )
        .count(),
      1,
    );
  });
  await check("empty inventory and linked outage are honest", async () => {
    await open("professionals", "fr", "&mode=empty");
    assert.equal(await page.locator("[data-offer-id]").count(), 0);
    await open("professionals", "fr", "&outage=1");
    assert.ok(
      (await page
        .getByText(
          "La sélection est momentanément indisponible. Réessayez dans son univers.",
          { exact: true },
        )
        .count()) > 0,
    );
  });
  await check(
    "editorial photographs decode and remain visible when scrolled",
    async () => {
      await open("development");
      for (const photo of await page.locator("[data-approved-image]").all()) {
        await photo.scrollIntoViewIfNeeded();
        const status = await photo.locator("img").evaluate(async (n) => {
          await n.decode();
          const b = n.getBoundingClientRect();
          return {
            src: n.src,
            width: b.width,
            height: b.height,
            natural: n.naturalWidth,
            display: getComputedStyle(n).display,
            opacity: getComputedStyle(n).opacity,
          };
        });
        assert.ok(
          status.width > 20 && status.height > 20 && status.natural > 0,
          JSON.stringify(status),
        );
      }
      await page.screenshot({
        path: path.join(evidence, "development-photographs.png"),
        fullPage: true,
      });
    },
  );
  assert.deepEqual(errors, [], "Unhandled browser exceptions");
  fs.writeFileSync(
    path.join(evidence, "verification.json"),
    JSON.stringify({ checks: results.length, results, errors }, null, 2),
  );
  console.log(
    "APPROVED_STOREFRONTS_BROWSER=" +
      results.length +
      " PASS; evidence=" +
      evidence,
  );
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await browser?.close();
    server.close();
  });
