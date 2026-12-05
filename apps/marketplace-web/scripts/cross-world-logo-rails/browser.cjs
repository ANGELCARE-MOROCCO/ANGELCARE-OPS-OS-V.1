const fs = require("fs"),
  path = require("path"),
  os = require("os"),
  http = require("http"),
  assert = require("node:assert/strict"),
  esbuild = require("esbuild"),
  { chromium } = require("playwright");
const app = path.resolve(__dirname, "../.."),
  out = fs.mkdtempSync(path.join(os.tmpdir(), "cross-world-rails-")),
  evidence =
    process.env.CROSS_WORLD_RAIL_EVIDENCE || path.join(out, "evidence");
fs.mkdirSync(evidence, { recursive: true });
const shim = path.join(out, "router.tsx");
fs.writeFileSync(
  shim,
  `import React from 'react';export const useRouter=()=>({push:()=>{},replace:()=>{},refresh:()=>{},prefetch:()=>{}});export const usePathname=()=>location.pathname;export const useSearchParams=()=>new URLSearchParams(location.search);export const useLinkStatus=()=>({pending:false});export const beginNavigation=()=>null;export const navigationController=()=>null;export default function Link({children,href,prefetch,onNavigate,...p}){return <a href={href} {...p}>{children}</a>}`,
);
const bundle = esbuild.build({
  entryPoints: [path.join(__dirname, "preview-entry.tsx")],
  outfile: path.join(out, "entry.js"),
  bundle: true,
  external: ["/kidflix/*"],
  jsx: "automatic",
  alias: {
    "@": app,
    "next/link": shim,
    "next/navigation": shim,
    "@/angelcare-marketplace/navigation-care-orbit/client-controller": shim,
  },
  nodePaths: [app + "/node_modules"],
  plugins: [
    {
      name: "native-footer-fixture",
      setup(build) {
        build.onResolve({ filter: /^qa-job-footer$/ }, () => ({
          path: "footer",
          namespace: "qa",
        }));
        build.onLoad({ filter: /.*/, namespace: "qa" }, () => {
          const dir = path.join(app, "angelcare-marketplace/jobkix"),
            source = fs.readFileSync(path.join(dir, "Shell.tsx"), "utf8");
          const brand = source.slice(
            source.indexOf("export function Brand"),
            source.indexOf("export async function Shell"),
          );
          const footer = source.slice(source.indexOf("function Footer"));
          return {
            loader: "tsx",
            resolveDir: dir,
            contents: `import Link from 'next/link';import {ArrowUpRight} from 'lucide-react';import {href} from '${dir}/routes';import {t} from '${dir}/i18n';import {LanguageControl} from '${dir}/client/LanguageControl';import s from '${dir}/jobkix.module.css';${brand}${footer}export default Footer;`,
          };
        });
      },
    },
  ],
  logLevel: "warning",
});
let scenario = "",
  browser;
const errors = [],
  checks = [];
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://local");
  if (u.pathname === "/api/kidflix/imagery") {
    const config = { version: 1, slots: {} },
      shared = { version: 1, slots: {} };
    if (scenario === "override") {
      shared.slots["shared.reference-rails.partners.uber"] = {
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
        shared,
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
  if (/\.(svg|png|webp|jpg|ttf)$/.test(u.pathname)) {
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
  await bundle;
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
    await page.goto(origin + path, {waitUntil: "domcontentloaded"});
    await page.waitForSelector("[data-native-footer]");
    await page.waitForTimeout(80);
  };
  for (const world of ["kidflix", "jobkix"])
    for (const locale of world === "kidflix"
      ? ["fr", "en", "ar"]
      : ["fr", "en", "ar", "es", "hi", "tl", "id"])
      for (const width of [1440, 390, 320])
        for (const suffix of [
          "",
          world === "kidflix" ? "/explore/documents" : "/sectors/childcare",
        ])
          await check(world + " " + locale + suffix + " " + width, async () => {
            await page.setViewportSize({ width, height: 900 });
            await open("/" + world + "/" + locale + suffix);
            const rails = page.locator("[data-reference-logo-rails]");
            assert.equal(await rails.count(), 1);
            assert.equal(
              await rails.locator("[data-reference-rail]").count(),
              2,
            );
            assert.equal(
              await rails
                .locator("ul:not([aria-hidden]) [data-reference-id]")
                .count(),
              75,
            );
            assert.equal(
              await rails.locator("[data-reference-id]").count(),
              150,
            );
            assert.equal(
              await rails.locator("button,a,input,select,[tabindex]").count(),
              0,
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
            assert.ok(
              await rails.evaluate(
                (n) =>
                  !!(
                    n.compareDocumentPosition(
                      document.querySelector("[data-native-footer]"),
                    ) & 4
                  ),
              ),
            );
            const heights = await rails
              .locator("[data-reference-rail]")
              .evaluateAll((ns) =>
                ns.map((n) => n.getBoundingClientRect().height),
              );
            assert.ok(
              heights.every((v) => v >= (width > 650 ? 83 : 70) && v < 110),
              JSON.stringify(heights),
            );
          });
  for (const world of ["kidflix", "jobkix"])
    await check(
      world +
        " both feeds move on hover touch and reduced motion; seamless equal groups; assets decode",
      async () => {
        await page.setViewportSize({ width: 390, height: 900 });
        await open("/" + world + "/ar");
        await page.emulateMedia({ reducedMotion: "reduce" });
        for (const track of await page.locator("[data-reference-feed]").all()) {
          const start = await position(track);
          await track.hover({ force: true, position: { x: 40, y: 20 } });
          await page.waitForTimeout(220);
          assert.ok((await position(track)) < start - 1);
          await track.dispatchEvent("pointerdown", { pointerType: "touch" });
          await track.dispatchEvent("touchstart", { touches: [] });
          const touched = await position(track);
          await page.waitForTimeout(220);
          assert.ok((await position(track)) < touched - 1);
          const dims = await track.evaluate((n) => {
            const g = n.querySelectorAll("ul"),
              a = n.getAnimations()[0];
            return {
              a: g[0].getBoundingClientRect().width,
              b: g[1].getBoundingClientRect().width,
              state: getComputedStyle(n).animationPlayState,
              duration: a.effect.getTiming().duration,
            };
          });
          assert.ok(Math.abs(dims.a-dims.b)<0.01, JSON.stringify(dims));
          assert.equal(dims.state, "running");
          assert.ok(Math.abs(dims.a / (dims.duration / 1000) - 18) < 0.01);
        }
        await page
          .locator("[data-reference-logo-rails] img")
          .evaluateAll((ns) => ns.forEach((n) => (n.loading = "eager")));
        const images = await page
          .locator("[data-reference-logo-rails] img")
          .evaluateAll((ns) =>
            Promise.all(
              ns.map(async (n) => {
                await n.decode();
                return n.naturalWidth;
              }),
            ),
          );
        assert.equal(images.length, 150);
        assert.ok(images.every(Boolean));
        await page.emulateMedia({ reducedMotion: "no-preference" });
      },
    );
  for (const route of [
    "/kidflix/en/experience/demo",
    "/kidflix/fr/saved",
    "/kidflix/ar/my",
    "/kidflix/en/privacy",
    "/kidflix/fr/explore/unknown",
    "/jobkix/en/jobs/demo",
    "/jobkix/fr/employers/demo",
    "/jobkix/ar/resources/demo",
    "/jobkix/en/career",
    "/jobkix/en/hiring",
    "/jobkix/en/candidate/sign-in",
    "/jobkix/fr/legal/privacy",
  ])
    await check("excluded " + route, async () => {
      await open(route);
      assert.equal(
        await page.locator("[data-reference-logo-rails]").count(),
        0,
      );
    });
  await check(
    "KidFlix native shared Imagery Studio replacement reaches both loop copies on home and explorers",
    async () => {
      scenario = "override";
      for (const path of [
        "/kidflix/fr",
        "/kidflix/en/explore",
        "/kidflix/ar/explore/documents",
      ]) {
        await open(path);
        await page.waitForFunction(
          () =>
            Array.from(
              document.querySelectorAll("[data-reference-id=uber] img"),
            ).filter(
              (n) => n.src.includes("microsoft.svg") && n.naturalWidth > 0,
            ).length === 2,
        );
        assert.equal(
          await page.locator("[data-reference-logo-rails] button").count(),
          0,
        );
      }
      scenario = "";
    },
  );
  for (const [world, locale, width] of [
    ["kidflix", "fr", 1440],
    ["kidflix", "ar", 390],
    ["jobkix", "en", 1440],
    ["jobkix", "ar", 390],
  ]) {
    await page.setViewportSize({ width, height: 900 });
    await open("/" + world + "/" + locale);
    await page.waitForTimeout(180);
    await page.screenshot({
      path: path.join(evidence, world + "-" + locale + "-" + width + ".png"),
      fullPage: true,
    });
  }
  assert.deepEqual(errors, []);
  fs.writeFileSync(
    path.join(evidence, "verification.json"),
    JSON.stringify(
      {
        checks: checks.length,
        results: checks,
        unhandledErrors: errors,
        fixture:
          "Actual placement components, native root CSS, KidFlix ImageryProvider and footer, extracted unchanged JobKix Footer and Brand; local API fixture.",
      },
      null,
      2,
    ),
  );
  console.log(
    "CROSS_WORLD_LOGO_RAILS_BROWSER=" +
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
