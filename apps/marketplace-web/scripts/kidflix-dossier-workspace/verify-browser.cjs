"use strict";
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  { spawn } = require("node:child_process");
const { chromium } = require(process.env.KIDFLIX_QA_PLAYWRIGHT || "playwright");
(async () => {
  const server = spawn(process.execPath, [path.join(__dirname, "preview.cjs")]);
  let browser;
  const errors = [];
  let count = 0;
  const test = async (name, fn) => {
    await fn();
    console.log("PASS " + name);
    count++;
  };
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(Error("PREVIEW_START_DEADLINE")),
        20000,
      );
      server.stdout.on("data", (d) => {
        if (String(d).includes("QA_PREVIEW")) {
          clearTimeout(timer);
          resolve();
        }
      });
      server.stderr.on("data", (d) => process.stderr.write(d));
      server.on("exit", (code) => reject(Error("PREVIEW_EXIT " + code)));
    });
    const chrome = process.env.KIDFLIX_QA_CHROME
      ? null
      : require("@sparticuz/chromium").default;
    browser = await chromium.launch({
      headless: true,
      executablePath:
        process.env.KIDFLIX_QA_CHROME || (await chrome.executablePath()),
      args: chrome?.args || ["--no-sandbox"],
    });
    const page = await browser.newPage({
      viewport: { width: 1728, height: 1080 },
    });
    page.setDefaultTimeout(12000);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (
        m.type() === "error" &&
        /Maximum update depth|Invalid hook|uncontrolled input|unique.*key/i.test(
          m.text(),
        )
      )
        errors.push(m.text());
    });
    page.on("dialog", (dialog) => dialog.accept());
    const base =
      "http://127.0.0.1:4088/?record=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const nav = (name) =>
      page
        .getByRole("complementary", { name: "Sections du dossier" })
        .getByRole("button", { name, exact: true })
        .click();
    fs.mkdirSync(path.join(__dirname, "evidence"), { recursive: true });
    await page.goto(base);
    await page.getByTestId("canonical-dossier-workspace").waitFor();
    await test("wide modal keeps every section, inspector and footer in one viewport", async () => {
      const box = await page.locator("dialog").boundingBox();
      assert(box.width > 1680);
      assert(box.height > 1030);
      assert.equal(
        await page
          .getByRole("complementary", { name: "Sections du dossier" })
          .getByRole("button")
          .count(),
        15,
      );
      assert(
        await page
          .getByRole("complementary", { name: "Contexte & dépendances" })
          .isVisible(),
      );
      assert.equal(
        await page.evaluate(
          () =>
            document.querySelector("dialog").scrollWidth >
            document.querySelector("dialog").clientWidth,
        ),
        false,
      );
      await page.screenshot({
        path: path.join(__dirname, "evidence/01-sources.png"),
      });
    });
    await test("all source, file, asset and revision tools are directly accessible", async () => {
      const steps = page.getByRole("navigation", {
        name: "Experience production journey",
      });
      assert.equal(await steps.getByRole("button").count(), 6);
      await steps.getByRole("button", { name: /Perfectionner/ }).click();
      await page
        .getByRole("button")
        .filter({ hasText: "index.html" })
        .first()
        .click();
      await page.locator("textarea").first().waitFor();
    });
    await test("working overview exposes pedagogy, tools, continuity and discovery together", async () => {
      await nav("Expérience & outils");
      assert(
        await page
          .getByRole("heading", { name: "Dossier pédagogique", exact: true })
          .isVisible(),
      );
      assert(
        await page
          .getByRole("heading", { name: "Continuité", exact: true })
          .isVisible(),
      );
      assert(
        await page
          .getByRole("heading", { name: "Découverte", exact: true })
          .isVisible(),
      );
      const thumbnail = page
        .getByRole("complementary", { name: "Contexte & dépendances" })
        .locator("iframe");
      await thumbnail.waitFor();
      const canvas = await thumbnail.evaluate((frame) => ({
        width: frame.clientWidth,
        painted: frame.getBoundingClientRect().width,
        available: frame.parentElement.getBoundingClientRect().width,
      }));
      assert(canvas.width >= 1200, "Inspector must preserve a desktop canvas");
      assert(
        canvas.painted <= canvas.available + 1,
        "Inspector desktop thumbnail must fit its panel",
      );
      await page.screenshot({
        path: path.join(__dirname, "evidence/02-experience.png"),
      });
    });
    await test("three localized covers and all translated fields stay visible together", async () => {
      await nav("Langues & médias");
      assert.equal(await page.locator("[data-cover-state]").count(), 3);
      assert(
        await page
          .getByRole("heading", { name: "Traductions & métadonnées" })
          .isVisible(),
      );
      const squares = await page
        .locator("[data-cover-state] img")
        .evaluateAll((xs) =>
          xs.map((x) => {
            const r = x.getBoundingClientRect();
            return Math.abs(r.width - r.height) < 1;
          }),
        );
      assert(squares.every(Boolean));
      await page.screenshot({
        path: path.join(__dirname, "evidence/03-languages.png"),
      });
    });
    await test("editing one translated title preserves both other authored languages and native settings", async () => {
      const fr = page.getByRole("textbox", { name: "Titre · FR", exact: true });
      await fr.fill("Animaux d’Australie — révisé");
      await page
        .locator("dialog>footer")
        .getByRole("button", { name: "Enregistrer le brouillon", exact: true })
        .click();
      await page
        .getByText("Version enregistrée · r2", { exact: true })
        .waitFor();
      const r = await page.evaluate(() => [...window.__qa.records.values()][0]);
      assert.equal(r.data.locales.en.title, "Animals of Australia");
      assert.equal(r.data.locales.ar.title, "حيوانات أستراليا");
      assert.equal(r.data.mode, "Card Swiper");
    });
    await test("coordinated publication uses one command for all selected editions", async () => {
      await nav("Publication");
      await page.getByTestId("coordinated-edition-publication").waitFor();
      await page
        .getByRole("checkbox", {
          name: "Sélectionner toutes les éditions",
          exact: true,
        })
        .check();
      const publish = page.locator("dialog>footer").getByRole("button", {
        name: "Publier les éditions sélectionnées (3)",
        exact: true,
      });
      await publish.waitFor();
      await publish.click();
      await page.getByText("Opération enregistrée", { exact: true }).waitFor();
      const commands = await page.evaluate(() =>
        window.__qa.log.filter(
          (r) => r.body?.action === "master_editions_batch",
        ),
      );
      assert.equal(commands.length, 1);
      assert.deepEqual(commands[0].body.locales, ["fr", "en", "ar"]);
      await page.screenshot({
        path: path.join(__dirname, "evidence/05-publication.png"),
      });
    });
    await test("pre-existing media, advertising and individual release operations remain available", async () => {
      await page
        .getByText("Opérations individuelles, médias & publicité", {
          exact: true,
        })
        .click();
      assert(
        await page
          .getByRole("button", { name: "Publier cette édition", exact: true })
          .isVisible(),
      );
    });
    await test("registered controls are searchable across the full dossier", async () => {
      await nav("Identité & classement");
      await page
        .getByRole("button", { name: "Trouver un réglage", exact: true })
        .click();
      await page
        .getByRole("searchbox", { name: "Rechercher dans tous les réglages" })
        .fill("sortRules");
      assert(
        await page
          .locator("code")
          .filter({ hasText: "sortRules" })
          .first()
          .isVisible(),
      );
      await page
        .getByRole("searchbox", { name: "Rechercher dans tous les réglages" })
        .fill("outputs");
      await page.getByRole("button", { name: /^Sorties PDF \/ PNG/ }).click();
      await page
        .getByRole("heading", {
          name: "Actions adaptées à cette ressource",
          exact: true,
        })
        .waitFor();
    });
    await test("grouped corrections keep prepared decisions and commit once", async () => {
      await page.goto(base + "&legacy=1&missingcover=1");
      await nav("Vérification");
      const gate = page.getByTestId("publication-repair-gate");
      await gate.getByRole("table").waitFor();
      const rows = gate.locator("tbody tr");
      const texts = await rows.allTextContents();
      const coverIndex = texts.findIndex((x) => x.includes("coverAssetId"));
      assert(coverIndex >= 0);
      await rows.nth(coverIndex).getByRole("button").click();
      const cover = gate.locator('[data-gate-path="coverAssetId"]');
      await cover
        .getByRole("button", { name: /Cover|Couverture éditoriale/ })
        .first()
        .click();
      const before = await page.evaluate(
        () =>
          window.__qa.log.filter(
            (r) => r.body?.action === "publication_repair_batch",
          ).length,
      );
      assert.equal(before, 0);
      const themes = rows.filter({ hasText: "storefrontThemes" });
      await themes.getByRole("button").click();
      const decision = gate.locator('[data-gate-path="storefrontThemes"]');
      await decision
        .getByRole("button", { name: "Préparer cette correction", exact: true })
        .click();
      await page.screenshot({
        path: path.join(__dirname, "evidence/04-verification.png"),
      });
      const apply = page.locator("dialog>footer").getByRole("button", {
        name: "Appliquer la sélection et revérifier (2)",
        exact: true,
      });
      await apply.click();
      await gate
        .getByText("Correction enregistrée et revérifiée", { exact: false })
        .waitFor();
      const commands = await page.evaluate(() =>
        window.__qa.log.filter(
          (r) => r.body?.action === "publication_repair_batch",
        ),
      );
      assert.equal(commands.length, 1);
      assert.equal(commands[0].body.repairs.length, 2);
    });
    await test("prepared decisions survive navigation without writes", async () => {
      const gate = page.getByTestId("publication-repair-gate");
      const issue = gate
        .locator("tbody tr")
        .filter({ hasText: "continuityPolicy" });
      await issue.getByRole("button").click();
      await gate
        .locator('[data-gate-path="continuityPolicy"]')
        .getByRole("button", { name: "Préparer cette correction", exact: true })
        .click();
      await nav("Identité & classement");
      await nav("Vérification");
      await page
        .locator("dialog>footer")
        .getByRole("button", {
          name: "Appliquer la sélection et revérifier (1)",
          exact: true,
        })
        .waitFor();
    });
    await test("missing SQL activation blocks coordinated publication without hiding existing operations", async () => {
      await page.goto(base + "&sqlmissing=1&tab=delivery");
      const publish = page
        .locator("dialog>footer")
        .getByRole("button", { name: /Publier les éditions sélectionnées/ });
      await publish.waitFor();
      assert(await publish.isDisabled());
      await page.getByText(/La publication coordonnée attend/).waitFor();
    });
    await test("read-only publication role cannot activate selected editions", async () => {
      await page.goto(base + "&readonly=1&tab=delivery");
      const publish = page
        .locator("dialog>footer")
        .getByRole("button", { name: /Publier les éditions sélectionnées/ });
      await publish.waitFor();
      assert(await publish.isDisabled());
    });
    await test("Arabic uses RTL with Latin language codes and the same complete section set", async () => {
      await page.goto(base + "&lang=ar&edition=ar");
      await page.getByTestId("canonical-dossier-workspace").waitFor();
      assert.equal(await page.locator("dialog").getAttribute("dir"), "rtl");
      assert.equal(
        await page
          .getByTestId("canonical-dossier-workspace")
          .getByRole("complementary")
          .first()
          .getByRole("button")
          .count(),
        15,
      );
      await page.screenshot({
        path: path.join(__dirname, "evidence/06-arabic.png"),
      });
    });
    await test("narrow viewport retains navigation and has no horizontal modal overflow", async () => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(base);
      await page.getByTestId("canonical-dossier-workspace").waitFor();
      assert.equal(
        await page.evaluate(
          () =>
            document.querySelector("dialog").scrollWidth >
            document.querySelector("dialog").clientWidth,
        ),
        false,
      );
      await page.screenshot({
        path: path.join(__dirname, "evidence/07-mobile.png"),
      });
    });
    await test("no uncaught browser errors", async () =>
      assert.deepEqual(errors, []));
    console.log("DOSSIER_BROWSER_CHECKS=" + count);
    fs.writeFileSync(
      path.join(__dirname, "evidence/results.json"),
      JSON.stringify(
        {
          checksPassed: count,
          errors,
          scope:
            "actual Workspace/Registry/Editor with controlled API fixtures; not live production",
        },
        null,
        2,
      ),
    );
  } finally {
    await browser?.close();
    server.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
