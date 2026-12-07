/* Actual service/gallery/review/discovery components, isolated local API fixtures. No production writes or Next build. */
const fs = require("fs"),
  path = require("path"),
  os = require("os"),
  http = require("http"),
  assert = require("node:assert/strict"),
  esbuild = require("esbuild");
const app = path.resolve(__dirname, "../.."),
  out = fs.mkdtempSync(path.join(os.tmpdir(), "service-detail-")),
  evidence = process.env.SERVICE_DETAIL_EVIDENCE || path.join(out, "evidence");
fs.mkdirSync(evidence, { recursive: true });
const router = path.join(out, "router.tsx");
fs.writeFileSync(
  router,
  `import React from 'react';export const useLinkStatus=()=>({pending:false});export const usePathname=()=>location.pathname;export const useSearchParams=()=>new URLSearchParams(location.search);export const useRouter=()=>({push:u=>location.assign(u),replace:u=>location.replace(u)});export const careOrbitLocation={assign:u=>{window.__serviceNavigation=u}};export default function Link({children,href,prefetch,onNavigate,...props}){return <a href={href} {...props}>{children}</a>}`,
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
let reviews = [],
  posts = [],
  failReviews = false,
  saved = false;
const send = (res, data, status = 200) => {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(
    JSON.stringify(
      status < 400 ? { data } : { error: { message: String(data) } },
    ),
  );
};
const currentId = "5d661e08-c31b-4a2e-9edb-df0b83b8f40e",
  slug = "babysitting-avance-routine-complete-hs-ac-001";
const related = [
  ["Babysitting urgence premium", 440],
  ["Devoirs & routine scolaire", 420],
  ["Relais express post-partum", 430],
  ["Retour maternité – installation & relais", 430],
  ["Soutien parent-bébé premium", 450],
];
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://localhost");
  let raw = "";
  for await (const chunk of req) raw += chunk;
  let body = {};
  try {
    body = JSON.parse(raw || "{}");
  } catch {}
  if (u.pathname.endsWith("/reviews")) {
    assert.ok(u.pathname.includes("/public/services/"));
    if (failReviews) return send(res, "QA review outage", 503);
    if (req.method === "POST") {
      posts.push({ review: true, path: u.pathname, ...body });
      let row = reviews.find((r) => r.key === body.requestKey);
      if (!row) {
        row = {
          id: crypto.randomUUID(),
          key: body.requestKey,
          displayName: body.name,
          rating: body.rating,
          body: body.body,
          locale: body.locale,
          createdAt: "2026-12-04T10:00:00Z",
        };
        reviews.unshift(row);
      }
      return send(res, { recorded: true, id: row.id });
    }
    const page = Number(u.searchParams.get("page")) || 1,
      star = Number(u.searchParams.get("star")) || 0,
      sort = u.searchParams.get("sort");
    let rows = reviews.filter((x) => !star || x.rating === star);
    if (sort === "highest") rows.sort((a, b) => b.rating - a.rating);
    if (sort === "lowest") rows.sort((a, b) => a.rating - b.rating);
    return send(res, {
      rating: reviews.length
        ? reviews.reduce((n, r) => n + r.rating, 0) / reviews.length
        : null,
      count: reviews.length,
      nativeCount: reviews.length,
      baselineCount: 0,
      distribution: [5, 4, 3, 2, 1].map(
        (n) => reviews.filter((r) => r.rating === n).length,
      ),
      rows: rows.slice((page - 1) * 3, page * 3),
      total: rows.length,
      page,
      pageSize: 3,
    });
  }
  if (u.pathname === "/api/angelcare-marketplace/homepage/engagement") {
    if (req.method === "POST") {
      posts.push(body);
      saved = body.active === true;
      return send(res, { recorded: true });
    }
    return send(
      res,
      saved ? [{ catalog_item_id: currentId, selection_type: "saved" }] : [],
    );
  }
  if (u.pathname === "/api/angelcare-marketplace/public/inquiries") {
    posts.push({ inquiry: true, ...body });
    return send(res, { publicReference: "QA-ADVICE-ONLY-001" });
  }
  if (u.pathname.endsWith("/discovery"))
    return send(res, {
      currentId,
      domain: "service",
      locale: u.searchParams.get("locale") || "fr",
      groups: {
        similar: [],
        complementary: [],
        related: related.map(([name, price], i) => ({
          id: "qa-related-" + i,
          slug: "qa-related-" + i,
          name,
          price,
          currency: "Dh",
          priceMode: "starting_from",
          domain: "service",
          schemaKey: "home-childcare-one-time",
          schemaLabel: "Garde ponctuelle",
          availability: "available",
          reason: "category",
          facts: [],
          image: "/angelcare-marketplace/families-world-r2/care.jpg",
          cardAttributes: {},
        })),
      },
    });
  if (u.pathname.startsWith("/api/"))
    return send(res, "Unexpected fixture endpoint " + u.pathname, 404);
  let file = ["/entry.js", "/entry.css"].includes(u.pathname)
    ? path.join(out, path.basename(u.pathname))
    : path.resolve(app, "public", "." + u.pathname);
  if (
    (file.startsWith(app + "/public/") || file.startsWith(out + "/")) &&
    fs.existsSync(file) &&
    fs.statSync(file).isFile()
  ) {
    res.setHeader(
      "Content-Type",
      file.endsWith(".js")
        ? "text/javascript"
        : file.endsWith(".css")
          ? "text/css"
          : file.endsWith(".webp")
            ? "image/webp"
            : "image/jpeg",
    );
    return fs.createReadStream(file).pipe(res);
  }
  res.setHeader("Content-Type", "text/html");
  res.end(
    '<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/entry.css"><style>body{margin:0}button,input,textarea,select{font:inherit}</style></head><body><div id="root"></div><footer data-qa-protected-footer style="height:75px">QA · protected shell excluded from implementation</footer><script src="/entry.js"></script></body></html>',
  );
});
let browser,
  active,
  origin,
  checks = 0;
const errors = [],
  check = async (name, fn) => {
    await fn();
    checks++;
    console.log("PASS " + name);
  },
  open = async (locale = "fr", mode = "published", extra = "") => {
    const p = (active = await browser.newPage({
      viewport: { width: 1440, height: 1100 },
    }));
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(origin + "/?locale=" + locale + "&mode=" + mode + extra, {
      waitUntil: "networkidle",
    });
    await p.locator("[data-service-detail-approved]").waitFor();
    return p;
  };
(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  origin = "http://127.0.0.1:" + server.address().port;
  const { chromium } = require(
    process.env.SERVICE_DETAIL_PLAYWRIGHT || "playwright",
  );
  let executablePath = process.env.SERVICE_DETAIL_CHROME;
  if (!executablePath)
    try {
      executablePath = await require("@sparticuz/chromium").executablePath();
    } catch {}
  browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  for (const l of ["fr", "en", "ar"]) {
    const p = await open(l);
    await check(
      l + " exposes the complete compact source-grounded service body",
      async () => {
        assert.equal(await p.locator("h1").count(), 1);
        for (const role of [
          "opening",
          "description",
          "included",
          "plans",
          "preparation",
          "process",
          "conditions",
          "details",
          "reviews",
          "faq",
          "recommended",
        ])
          assert.equal(
            await p.locator("[data-service-section=" + role + "]").count(),
            1,
            role,
          );
        assert.equal(
          await p.locator("[data-service-formats] thead th").count(),
          4,
        );
        assert.equal(await p.locator("[data-service-reviews] form").count(), 1);
        assert.equal(
          await p
            .locator("[data-service-reviews] [role=radiogroup] input")
            .count(),
          5,
        );
        assert.equal(
          await p.locator("[data-service-detail-approved]").getAttribute("dir"),
          l === "ar" ? "rtl" : "ltr",
        );
        assert.equal(
          await p
            .locator("head link[rel=preload], main link[rel=preload]")
            .count(),
          1,
        );
        assert.equal(
          await p.locator("[data-service-booking] input").count(),
          1,
        );
        assert.equal(
          await p.locator("[data-service-booking] input").getAttribute("name"),
          "requestedDate",
        );
        assert.ok(
          !(await p.locator("main").innerText()).includes("advanced-childcare"),
        );
      },
    );
    await p.locator("[data-offer-discovery]").scrollIntoViewIfNeeded();
    await p.locator("[data-approved-card]").first().waitFor();
    await p.evaluate(() => scrollTo(0, 0));
    await p.screenshot({
      path: path.join(evidence, l + "-desktop.png"),
      fullPage: true,
    });
    await check(
      l +
        " compact geometry, native cards and no page overflow at 1440/1024/768/390/320px",
      async () => {
        for (const width of [1440, 1024, 768, 390, 320]) {
          await p.setViewportSize({ width, height: 1000 });
          const g = await p.evaluate(() => ({
            viewport: innerWidth,
            scroll: document.documentElement.scrollWidth,
            radius: getComputedStyle(
              document.querySelector("[data-service-booking]"),
            ).borderRadius,
            padding: getComputedStyle(
              document.querySelector("[data-service-booking]"),
            ).paddingTop,
            gap: getComputedStyle(
              document.querySelector("[data-service-detail-approved]"),
            ).rowGap,
          }));
          if (g.scroll > g.viewport + 1)
            console.log(
              "OVERFLOW",
              await p.evaluate(() =>
                [...document.querySelectorAll("main *")]
                  .filter((el) => {
                    const r = el.getBoundingClientRect();
                    return (
                      r.width > 0 && (r.right > innerWidth + 1 || r.left < -1)
                    );
                  })
                  .slice(0, 30)
                  .map((el) => ({
                    tag: el.tagName,
                    cls: el.className,
                    right: el.getBoundingClientRect().right,
                    width: el.getBoundingClientRect().width,
                  })),
              ),
            );
          assert.ok(g.scroll <= g.viewport + 1, JSON.stringify(g));
          assert.equal(g.radius, "2px");
          if (width <= 760)
            assert.equal(
              await p
                .locator("[data-service-reviews]>div")
                .evaluate(
                  (el) =>
                    getComputedStyle(el).gridTemplateColumns.split(" ").length,
                ),
              1,
            );
          assert.ok(parseFloat(g.padding) <= 8);
          assert.ok(parseFloat(g.gap) <= 7);
        }
        await p.screenshot({
          path: path.join(evidence, l + "-mobile.png"),
          fullPage: true,
        });
        assert.ok(
          (await p.locator("[data-approved-card]").first().boundingBox())
            .width <= 169,
        );
      },
    );
    await p.close();
  }
  let p = await open();
  await check(
    "gallery remains native, zoom opens and Escape restores it",
    async () => {
      await p.getByRole("button", { name: "Agrandir", exact: true }).click();
      await p.locator("dialog[open]").waitFor();
      await p.keyboard.press("Escape");
      assert.equal(await p.locator("dialog[open]").count(), 0);
    },
  );
  await check(
    "published formats remain informative; booking uses the native route and actual date only",
    async () => {
      await p.locator("input[name=requestedDate]").fill("2027-01-12");
      await p
        .locator("[data-service-booking]")
        .getByRole("button", {
          name: "Configurer ma réservation",
          exact: false,
        })
        .click();
      const u = await p.evaluate(() => window.__serviceNavigation);
      assert.ok(u.startsWith("/angelcare-marketplace/fr/booking/" + slug));
      const selection = JSON.parse(
        new URL(u, origin).searchParams.get("selection"),
      );
      assert.equal(selection.requestedDate, "2027-01-12");
      assert.equal(selection.duration, undefined);
      assert.equal(selection.price, undefined);
    },
  );
  await check(
    "saved preference survives a same-tab reload without inventing a duration",
    async () => {
      await p.reload({ waitUntil: "networkidle" });
      assert.equal(
        await p.locator("input[name=requestedDate]").inputValue(),
        "2027-01-12",
      );
    },
  );
  await check(
    "favourite uses the original catalogue target and requires an actual receipt",
    async () => {
      await p.getByRole("button", { name: "Enregistrer", exact: true }).click();
      await p
        .getByRole("button", { name: "Enregistré", exact: true })
        .waitFor();
      assert.ok(
        posts.some(
          (x) =>
            x.event_name === "service.saved" &&
            x.catalog_item_id === currentId &&
            x.active,
        ),
      );
    },
  );
  await check(
    "advice preserves the native consent/contact form and real receipt",
    async () => {
      await p
        .locator("[data-service-booking]")
        .getByRole("button", { name: "Parler à AngelCare", exact: true })
        .click();
      const dialog = p.locator("dialog[open]");
      await dialog.waitFor();
      await dialog.locator("input[name=fullName]").fill("QA parent");
      await dialog.locator("input[name=email]").fill("qa@example.test");
      await dialog
        .locator("textarea")
        .fill("QA only · please advise about the preferred service setup.");
      await dialog.locator("input[name=consent]").check();
      await dialog
        .getByRole("button", { name: "Envoyer ma demande", exact: true })
        .click();
      await dialog.getByText("QA-ADVICE-ONLY-001", { exact: true }).waitFor();
      assert.equal(posts.filter((x) => x.inquiry).length, 1);
      await dialog
        .getByRole("button", { name: "Fermer", exact: true })
        .first()
        .click();
    },
  );
  await check(
    "source detail search filters fields and restores them without changing source",
    async () => {
      const input = p.getByRole("textbox", {
        name: "Rechercher une information",
        exact: true,
      });
      await input.fill("nonexistent QA string");
      await p
        .getByText("Aucun résultat pour cette recherche.", { exact: true })
        .waitFor();
      await input.fill("");
      assert.equal(
        await p.locator("[data-service-section=details] dl>div").count(),
        3,
      );
    },
  );
  await check(
    "service review POST uses its service slug, validates input and refreshes real aggregates",
    async () => {
      const block = p.locator("[data-service-reviews]");
      await block.scrollIntoViewIfNeeded();
      await block.locator('[role=radiogroup] input[value="4"]').check();
      await block
        .getByRole("textbox", { name: "Votre nom", exact: true })
        .fill("QA service reviewer");
      await block
        .getByRole("textbox", {
          name: "Votre expérience avec cette prestation",
          exact: true,
        })
        .fill("QA only: genuine form text in an isolated API fixture.");
      await block
        .getByRole("button", { name: "Envoyer mon avis", exact: true })
        .click();
      await block
        .getByText("Merci, votre avis a été enregistré.", { exact: true })
        .waitFor();
      await block.getByText("QA service reviewer", { exact: true }).waitFor();
      assert.equal(posts.filter((x) => x.review).length, 1);
      assert.ok(
        posts
          .find((x) => x.review)
          .path.includes("/services/" + slug + "/reviews"),
      );
      assert.equal(reviews[0].rating, 4);
      assert.ok((await block.innerText()).includes("4 / 5"));
      await p.screenshot({
        path: path.join(evidence, "reviews-recorded.png"),
        fullPage: true,
      });
    },
  );
  await check(
    "review error keeps the compact block, score unknown and user draft recoverable",
    async () => {
      failReviews = true;
      await p.reload({ waitUntil: "networkidle" });
      const block = p.locator("[data-service-reviews]");
      await block
        .getByText("Les avis ne sont pas disponibles pour le moment.", {
          exact: true,
        })
        .waitFor();
      assert.ok((await block.innerText()).includes("— / 5"));
      await block.locator('[role=radiogroup] input[value="5"]').check();
      await block
        .getByRole("textbox", { name: "Votre nom", exact: true })
        .fill("Retained draft");
      await block
        .getByRole("textbox", {
          name: "Votre expérience avec cette prestation",
          exact: true,
        })
        .fill("Retained review text on a local temporary API error.");
      await block
        .getByRole("button", { name: "Envoyer mon avis", exact: true })
        .click();
      await block
        .getByText("Votre avis n’a pas été confirmé.", { exact: false })
        .waitFor();
      assert.equal(
        await block
          .getByRole("textbox", { name: "Votre nom", exact: true })
          .inputValue(),
        "Retained draft",
      );
      failReviews = false;
      await block
        .getByRole("button", { name: "Réessayer", exact: true })
        .click();
      await block.getByText("QA service reviewer", { exact: true }).waitFor();
    },
  );
  await check(
    "native related-card preview and comparison remain operational",
    async () => {
      const rail = p.locator("[data-offer-discovery]");
      await rail.scrollIntoViewIfNeeded();
      await rail.locator("[data-approved-card]").first().waitFor();
      assert.equal(await rail.locator("[data-approved-card]").count(), 5);
      await rail
        .locator("[data-approved-card]")
        .first()
        .getByRole("button", { name: "Aperçu", exact: true })
        .click();
      await p.locator("dialog[open]").waitFor();
      await p.keyboard.press("Escape");
      await rail
        .locator("[data-approved-card]")
        .nth(0)
        .getByRole("button", { name: "Comparer", exact: true })
        .click();
      await rail
        .locator("[data-approved-card]")
        .nth(1)
        .getByRole("button", { name: "Comparer", exact: true })
        .click();
      await rail
        .getByRole("button", { name: "Comparer (2/3)", exact: true })
        .click();
      await p.locator("dialog[open] table").waitFor();
      await p.keyboard.press("Escape");
    },
  );
  await p.close();
  p = await open("fr", "recurring");
  await check(
    "recurring rhythm, days, bounded child count and unavailable variants retain native gating",
    async () => {
      const booking = p.locator("[data-service-booking]");
      await booking.getByRole("button", { name: "2h", exact: true }).click();
      await booking
        .getByRole("button", { name: "Anglais", exact: true })
        .click();
      await booking
        .getByRole("button", {
          name: "Configurer ma réservation",
          exact: false,
        })
        .click();
      await booking.getByRole("alert").waitFor();
      assert.equal(
        await p.evaluate(() => window.__serviceNavigation),
        undefined,
      );
      await booking
        .getByRole("button", { name: "Français", exact: true })
        .click();
      await booking
        .getByRole("button", { name: "Chaque semaine", exact: true })
        .click();
      await booking
        .getByRole("button", { name: "Lundi", exact: false })
        .click();
      await booking
        .getByRole("button", { name: "Nombre d’enfants +", exact: true })
        .click();
      assert.equal(await booking.locator("output").innerText(), "2");
      assert.ok(
        await booking
          .getByRole("button", { name: "Nombre d’enfants +", exact: true })
          .isDisabled(),
      );
      await booking
        .getByRole("button", {
          name: "Configurer ma réservation",
          exact: false,
        })
        .click();
      const url = await p.evaluate(() => window.__serviceNavigation),
        sel = JSON.parse(new URL(url, origin).searchParams.get("selection"));
      assert.equal(sel.caregiver_language, "French");
      assert.deepEqual(sel.available_days, ["monday"]);
      assert.deepEqual(sel.recurrence_types, ["weekly"]);
      assert.equal(sel.duration, "2h");
      assert.equal(sel.childrenCount, 2);
      assert.ok(url.includes("/booking/"));
    },
  );
  await p.close();
  p = await open("fr", "range");
  await check(
    "published duration range is retained and never reinterpreted as fixed-price formats",
    async () => {
      const input = p.locator("[data-service-booking] input[type=range]");
      assert.equal(await input.getAttribute("min"), "2");
      assert.equal(await input.getAttribute("max"), "5");
      await input.fill("3.5");
      await p
        .locator("[data-service-booking]")
        .getByRole("button", {
          name: "Configurer ma réservation",
          exact: false,
        })
        .click();
      const url = await p.evaluate(() => window.__serviceNavigation);
      assert.equal(
        JSON.parse(new URL(url, origin).searchParams.get("selection")).duration,
        "3.5h",
      );
    },
  );
  await p.close();
  p = await open("fr", "plans");
  await check(
    "an actual priced plan applies only its native published configuration",
    async () => {
      const section = p.locator("[data-service-section=plans]");
      await section
        .locator("article")
        .getByRole("button", { name: "Choisir ce format", exact: true })
        .click();
      const booking = p.locator("[data-service-booking]");
      await booking
        .getByRole("button", {
          name: "Configurer ma réservation",
          exact: false,
        })
        .click();
      const url = await p.evaluate(() => window.__serviceNavigation);
      assert.equal(
        JSON.parse(new URL(url, origin).searchParams.get("selection")).duration,
        "4h",
      );
      assert.ok((await section.innerText()).includes("220 Dh"));
    },
  );
  await p.close();
  p = await open("fr", "missing");
  await check(
    "missing fields do not manufacture availability, imagery, formats, people or service coverage",
    async () => {
      assert.ok(
        await p
          .locator("[data-service-booking] button")
          .filter({ hasText: "Disponibilité à confirmer" })
          .isDisabled(),
      );
      assert.equal(await p.locator("[data-service-formats]").count(), 0);
      assert.equal(
        await p.locator("[data-service-section=providers]").count(),
        0,
      );
      assert.equal(
        await p.locator("[data-service-section=coverage]").count(),
        0,
      );
      assert.equal(await p.locator("[data-service-reviews]").count(), 1);
      assert.equal(await p.locator("[data-gallery-stage] img").count(), 0);
    },
  );
  await p.close();
  p = await open("fr", "studio");
  await check(
    "authored Studio media and section titles remain connected to their original slots",
    async () => {
      assert.equal(
        await p.locator("[data-service-section=assistance] img").count(),
        1,
      );
      assert.equal(
        await p
          .locator("[data-service-section=assistance] img")
          .getAttribute("src"),
        "/angelcare-marketplace/families-world-r2/school.jpg",
      );
      assert.equal(
        await p
          .locator('img[alt="QA · authored description media"]')
          .getAttribute("src"),
        "/angelcare-marketplace/families-world-r2/school.jpg",
      );
      assert.equal(
        await p.locator("[data-editorial-role=desire] img").getAttribute("src"),
        "/angelcare-marketplace/families-world-r2/homework.jpg",
      );
      assert.equal(
        await p
          .getByRole("heading", {
            name: "QA · Studio section title",
            exact: true,
          })
          .count(),
        1,
      );
    },
  );
  await p.close();
  p = await open("fr", "hidden");
  await check(
    "explicit Studio section hiding stays authoritative",
    async () => {
      for (const role of ["reviews", "plans", "preparation"])
        assert.equal(
          await p.locator("[data-service-section=" + role + "]").count(),
          0,
        );
    },
  );
  await p.close();
  p = await open("fr", "responsive");
  await check(
    "Studio responsive section rules preserve desktop visibility and hide only the intended mobile section",
    async () => {
      assert.ok(
        await p.locator("[data-service-section=conditions]").isVisible(),
      );
      await p.setViewportSize({ width: 390, height: 900 });
      assert.ok(
        !(await p.locator("[data-service-section=conditions]").isVisible()),
      );
      assert.ok(
        await p.locator("[data-service-section=preparation]").isVisible(),
      );
    },
  );
  await p.close();
  p = await open("fr", "published", "&preview=1");
  await check("preview mode never sends a booking or a review", async () => {
    await p
      .locator("[data-service-booking]")
      .getByRole("button", { name: "Configurer ma réservation", exact: false })
      .click();
    assert.equal(await p.evaluate(() => window.__serviceNavigation), undefined);
    assert.ok(
      (
        await p.locator("[data-service-booking] [role=alert]").innerText()
      ).includes("aucune transaction envoyée"),
    );
  });
  await check("no component runtime errors", async () =>
    assert.deepEqual(errors, []),
  );
  fs.writeFileSync(
    path.join(evidence, "results.json"),
    JSON.stringify(
      {
        checksPassed: checks,
        errors,
        posts,
        scope:
          "Isolated real components with local API fixtures only; no live transaction, build or deployment.",
      },
      null,
      2,
    ),
  );
  console.log("SERVICE_BROWSER_CHECKS=" + checks + " EVIDENCE=" + evidence);
})()
  .catch(async (error) => {
    console.error(error);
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
    if (browser) await browser.close();
    server.close();
  });
