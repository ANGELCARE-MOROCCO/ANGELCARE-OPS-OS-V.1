const fs = require("fs"),
  path = require("path"),
  os = require("os"),
  http = require("http"),
  assert = require("node:assert/strict"),
  esbuild = require("esbuild"),
  { chromium } = require("playwright");
const app = path.resolve(__dirname, "../.."),
  out = fs.mkdtempSync(path.join(os.tmpdir(), "reference-rails-")),
  evidence = process.env.REFERENCE_RAIL_EVIDENCE || path.join(out, "evidence");
fs.mkdirSync(evidence, { recursive: true });
const shim = path.join(out, "router.tsx");
fs.writeFileSync(
  shim,
  `import React from 'react';export const usePathname=()=>location.pathname;export const useSearchParams=()=>new URLSearchParams(location.search);export const useLinkStatus=()=>({pending:false});export const beginNavigation=()=>null;export const navigationController=()=>null;export default function Link({children,href,prefetch,onNavigate,...p}){return <a href={href} {...p}>{children}</a>}`,
);
esbuild.buildSync({
  entryPoints: [path.join(__dirname, "preview-entry.tsx")],
  outfile: path.join(out, "entry.js"),
  bundle: true,
  jsx: "automatic",
  alias: {
    "@": app,
    "next/link": shim,
    "next/navigation": shim,
    "@/angelcare-marketplace/navigation-care-orbit/client-controller": shim,
  },
  nodePaths: [app + "/node_modules"],
  logLevel: "warning",
});
let scenario = "",
  browser;
const errors = [],
  checks = [];
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://local");
  if (u.pathname === "/api/angelcare-marketplace/imagery") {
    const config = { version: 1, slots: {} };
    if (scenario === "override") {
      config.slots[
        u.searchParams.get("page") + ".reference-rails.partners.uber"
      ] = {
        mode: "single",
        images: [
          {
            id: "qa-logo",
            assetId: "00000000-0000-4000-8000-000000000001",
            src: "/angelcare-marketplace/reference-logos-r1/microsoft.svg",
            enabled: true,
            alt: "QA override",
            fit: "contain",
            zoom: 1,
            mobileZoom: 1,
            focal: { x: 50, y: 50 },
            mobileFocal: { x: 50, y: 50 },
            duration: 5000,
          },
        ],
        hidden: false,
        autoplay: false,
        loop: true,
        interval: 3000,
        transition: "cut",
        speed: 0,
        controls: false,
        slowZoom: false,
        badgesEnabled: false,
        badges: [],
      };
    }
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(
      JSON.stringify({
        config,
        shared: { version: 1, slots: {} },
        diagnostics: { status: "published" },
      }),
    );
  }
  if (u.pathname === "/entry.js" || u.pathname === "/entry.css") {
    res.writeHead(200, {
      "content-type": u.pathname.endsWith("css")
        ? "text/css"
        : "application/javascript",
    });
    return res.end(fs.readFileSync(path.join(out, path.basename(u.pathname))));
  }
  if (/\.(svg|png|webp|jpg)$/.test(u.pathname)) {
    const f = path.resolve(app, "public", "." + u.pathname);
    if (f.startsWith(path.join(app, "public") + path.sep) && fs.existsSync(f)) {
      res.writeHead(200, {
        "content-type": u.pathname.endsWith("svg")
          ? "image/svg+xml"
          : u.pathname.endsWith("png")
            ? "image/png"
            : u.pathname.endsWith("webp")
              ? "image/webp"
              : "image/jpeg",
      });
      return fs.createReadStream(f).pipe(res);
    }
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, { "content-type": "text/html" });
  res.end(
    '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;background:white;font-family:Arial}</style><link rel="stylesheet" href="/entry.css"></head><body><div id="root"></div><script src="/entry.js"></script></body></html>',
  );
});
async function check(name, fn) {
  await fn();
  checks.push(name);
  console.log("PASS " + name);
}
const position = async (track) =>
  track.evaluate((n) => {
    const t = getComputedStyle(n).transform;
    return t === "none" ? 0 : new DOMMatrixReadOnly(t).m41;
  });
(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const origin = "http://127.0.0.1:" + server.address().port;
  browser = await chromium.launch({
    executablePath:
      process.env.CHROME_BIN ||
      (await require("@sparticuz/chromium").default.executablePath()),
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const page = await browser.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  const open = async (path) => {
    await page.goto(origin + path);
    await page.waitForTimeout(100);
  };
  const worlds = [
    "",
    "families",
    "home-services",
    "development",
    "kits",
    "academy",
    "establishments",
    "hospitality",
    "health-partners",
    "corporates",
    "partner-os",
    "quality-check",
    "professionals",
  ];
  for (const width of process.env.REFERENCE_FUNCTIONS_ONLY
    ? []
    : [1440, 390, 320])
    for (const locale of ["fr", "en", "ar"])
      for (const world of worlds)
        await check(
          "route " + locale + "/" + (world || "home") + " " + width,
          async () => {
            await page.setViewportSize({ width, height: 900 });
            await open(
              "/angelcare-marketplace/" + locale + (world ? "/" + world : ""),
            );
            const rails = page.locator("[data-reference-logo-rails]");
            assert.equal(await rails.count(), 1);
            assert.equal(
              await rails.locator("[data-reference-rail]").count(),
              2,
            );
            assert.equal(
              await rails.locator("button,a,input,select,[tabindex]").count(),
              0,
            );
            assert.equal(
              await rails
                .locator("ul:not([aria-hidden]) [data-reference-id]")
                .count(),
              75,
            );
            assert.equal(
              await rails
                .locator("ul[aria-hidden=true] [data-reference-id]")
                .count(),
              75,
            );
            assert.equal(
              await rails.getAttribute("dir"),
              locale === "ar" ? "rtl" : "ltr",
            );
            assert.ok(
              await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth + 1,
              ),
            );
            const order = await page.evaluate(() =>
              document
                .querySelector("[data-reference-logo-rails]")
                .compareDocumentPosition(
                  document.querySelector("[data-corporate-footer]"),
                ),
            );
            assert.ok(order & 4);
          },
        );
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const locale of ["fr", "en", "ar"])
    await check(
      "continuous motion without hover focus touch or reduced-motion pause " +
        locale,
      async () => {
        await open("/angelcare-marketplace/" + locale);
        for (const group of ["partners", "customers"]) {
          const track = page.locator("[data-reference-feed=" + group + "]"),
            start = await position(track);
          await track.hover({ position: { x: 100, y: 20 }, force: true });
          await page.waitForTimeout(240);
          const after = await position(track);
          assert.ok(group === 'partners' ? after < start - 1 : after > start + 1, { start, after, group });
          await track.dispatchEvent("touchstart", {
            touches: [],
          });
          await track.dispatchEvent("pointerdown", { pointerType: "touch" });
          const touched = await position(track);
          await page.waitForTimeout(200);
          const afterTouch = await position(track);
          assert.ok(group === 'partners' ? afterTouch < touched - 1 : afterTouch > touched + 1);
          await page.emulateMedia({ reducedMotion: "reduce" });
          const reduced = await position(track);
          await page.waitForTimeout(200);
          const afterReduced = await position(track);
          assert.ok(group === 'partners' ? afterReduced < reduced - 1 : afterReduced > reduced + 1);
          assert.equal(
            await track.evaluate((n) => getComputedStyle(n).animationPlayState),
            "running",
          );
        }
        await page.emulateMedia({ reducedMotion: "no-preference" });
      },
    );
  await check(
    "seamless loop keeps equal groups and no empty seam",
    async () => {
      await open("/angelcare-marketplace/fr");
      for (const track of await page.locator("[data-reference-feed]").all()) {
        const v = await track.evaluate((n) => {
          const groups = n.querySelectorAll("ul"),
            a = n.getAnimations()[0],
            timing = a.effect.getTiming();
          a.currentTime = Number(timing.duration) - 50;
          return {
            a: groups[0].getBoundingClientRect().width,
            b: groups[1].getBoundingClientRect().width,
            duration: timing.duration,
          };
        });
        assert.equal(v.a, v.b);
        await page.waitForTimeout(110);
        const now = await position(track);
        const direction = await track.evaluate(n => getComputedStyle(n).animationDirection);
        assert.ok(direction === 'reverse' ? now > -v.a && now < -v.a + 20 : now < 0 && now > -20, String(now));
      }
    },
  );
  for (const path of [
    "/angelcare-marketplace/fr/marketplace/item/demo",
    "/angelcare-marketplace/fr/account",
    "/angelcare-marketplace/fr/checkout",
    "/angelcare-marketplace/fr/academy/request",
    "/angelcare-marketplace/admin",
    "/kidflix/en",
    "/angelcare-marketplace/fr/establishments/partner-os",
  ])
    await check("excluded " + path, async () => {
      await open(path);
      assert.equal(
        await page.locator("[data-reference-logo-rails]").count(),
        0,
      );
    });
  await check("nested shells render one pair at the outer footer", async () => {
    await open("/angelcare-marketplace/fr/families?nested=1");
    assert.equal(await page.locator("[data-reference-logo-rails]").count(), 1);
    assert.equal(
      await page
        .locator("[data-nested-shell] [data-reference-logo-rails]")
        .count(),
      0,
    );
  });
  await check("all 75 locally cached logo assets decode", async () => {
    await open("/angelcare-marketplace/fr");
    await page
      .locator("[data-reference-logo-rails] img")
      .evaluateAll((ns) => ns.forEach((n) => (n.loading = "eager")));
    const status = await page
      .locator("[data-reference-logo-rails] img")
      .evaluateAll((ns) =>
        Promise.all(
          ns.map(async (n) => {
            await n.decode();
            return { src: n.src, width: n.naturalWidth };
          }),
        ),
      );
    assert.equal(status.length, 150);
    assert.ok(status.every((n) => n.width > 0));
    assert.ok(
      status.every((n) => n.src.startsWith(origin + "/angelcare-marketplace/")),
    );
  });
  await check(
    "Imagery Studio replacement propagates to both loop copies without feed controls",
    async () => {
      scenario = "override";
      await open("/angelcare-marketplace/fr");
      await page.waitForTimeout(350);
      const logos = page.locator("[data-reference-id=uber]");
      assert.equal(await logos.count(), 2);
      for (const logo of await logos.all()) {
        assert.equal(
          await logo.locator("[data-imagery-configured=true]").count(),
          1,
        );
        await page.waitForFunction(
          () =>
            Array.from(
              document.querySelectorAll("[data-reference-id=uber] img"),
            ).filter(
              (n) => n.src.includes("microsoft.svg") && n.naturalWidth > 0,
            ).length === 2,
        );
      }
      assert.equal(
        await page.locator("[data-reference-logo-rails] button").count(),
        0,
      );
      scenario = "";
    },
  );
  for (const [locale, width] of [
    ["fr", 1440],
    ["ar", 390],
  ]) {
    await page.setViewportSize({ width, height: 900 });
    await open("/angelcare-marketplace/" + locale);
    await page
      .locator("[data-reference-logo-rails] img")
      .evaluateAll((ns) => Promise.all(ns.map((n) => n.decode())));
    await page.screenshot({
      path: path.join(
        evidence,
        "reference-rails-" + locale + "-" + width + ".png",
      ),
      fullPage: true,
    });
  }
  assert.deepEqual(errors, []);
  fs.writeFileSync(
    path.join(evidence, "verification.json"),
    JSON.stringify(
      { checks: checks.length, results: checks, unhandledErrors: errors },
      null,
      2,
    ),
  );
  console.log(
    "REFERENCE_LOGO_RAILS_BROWSER=" +
      checks.length +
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
