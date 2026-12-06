"use strict";
const { chromium } = require("playwright"),
  assert = require("assert/strict"),
  fs = require("fs"),
  path = require("path"),
  { spawn } = require("child_process");
(async () => {
  const server = spawn(
    process.execPath,
    [path.join(__dirname, "preview.cjs")],
    { stdio: ["ignore", "pipe", "inherit"] },
  );
  let browser;
  const dir = path.join(__dirname, "evidence");
  fs.mkdirSync(dir, { recursive: true });
  let count = 0;
  const errors = [];
  const test = async (name, fn) => {
    await fn();
    count++;
    console.log("PASS " + name);
  };
  try {
    await new Promise((resolve, reject) => {
      server.stdout.on("data", (d) => {
        if (String(d).includes("ROBOT_UI_FIXTURE_READY")) resolve();
      });
      server.on("exit", (c) => reject(Error("PREVIEW_EXIT " + c)));
    });
    browser = await chromium.launch({
      executablePath: process.env.JOBKIX_QA_CHROME || "/tmp/chromium",
      headless: true,
      args: ["--no-sandbox"],
    });
    const page = await browser.newPage({
      viewport: { width: 1600, height: 1000 },
    });
    page.setDefaultTimeout(8000);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("dialog", (d) => d.accept());
    await test("workspace renders global totals and both operation groups", async () => {
      await page.goto("http://127.0.0.1:4091/");
      await page
        .getByRole("heading", { name: "Supply & Publication" })
        .waitFor();
      await page.getByText("386", { exact: true }).waitFor();
      assert.equal(await page.getByRole("navigation",{name:"Supply & publication",exact:true}).getByRole("link").count(),12);
      const connectors=page.getByRole("navigation",{name:"Connectors and imports",exact:true});
      assert.equal(await connectors.getByRole("link").count(),8);
      await connectors.getByRole("link",{name:"API & connectors",exact:true}).click();
      await page.getByRole("heading",{name:"Sources & collection engines",exact:true}).waitFor();
      assert.equal(await page.locator("[data-jobkix-publication-r30]").count(),1);
      await page.getByRole("link",{name:"Command centre",exact:true}).click();
      await page.screenshot({
        path: path.join(dir, "01-command-centre.png"),
        fullPage: true,
      });
    });
    await test("saved recipes open the full native studio with preserved mappings", async () => {
      await page.getByRole("link", { name: "Recipes", exact: true }).click();
      await page
        .getByRole("button", { name: "Open studio", exact: true })
        .click();
      await page
        .getByRole("dialog")
        .getByLabel("Recipe name", { exact: true })
        .waitFor();
      assert.equal(
        await page
          .getByRole("dialog")
          .getByLabel("Recipe name", { exact: true })
          .inputValue(),
        "Global early-years opportunities",
      );
      assert(
        await page
          .getByRole("dialog")
          .getByText("Every result page", { exact: true })
          .isVisible(),
      );
      await page.screenshot({
        path: path.join(dir, "02-recipe-studio.png"),
        fullPage: true,
      });
    });
    await test("draft saves preserve the entire recipe and use a request key", async () => {
      const dialog = page.getByRole("dialog");
      await dialog
        .getByLabel("Recipe name", { exact: true })
        .fill("Reviewed global collection");
      await dialog
        .getByRole("button", { name: "Save recipe", exact: true })
        .click();
      await dialog
        .getByText("Draft revision saved.", { exact: false })
        .waitFor();
      const request = await page.evaluate(() =>
        window.__QA.calls.findLast((c) => c.action === "recipe.save"),
      );
      assert(request.key);
      assert.equal(request.definition.rows.length, 7);
      assert.equal(request.version, 1);
    });
    await test("immutable version comparison is available without a reload", async () => {
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("tab", { name: "Versions", exact: true }).click();
      await dialog
        .getByRole("heading", { name: "Immutable recipe revisions" })
        .waitFor();
      assert(
        (await dialog
          .getByRole("button", { name: "Restore as draft" })
          .count()) >= 2,
      );
      await dialog.getByRole("button", { name: "Close workspace" }).click();
    });
    await test("atomic CSV importer rejects incomplete recipes without a commit", async () => {
      await page
        .getByRole("button", { name: "Import recipe", exact: true })
        .click();
      const dialog = page.getByRole("dialog");
      await dialog.getByText("Inspect or paste CSV", { exact: true }).click();
      await dialog.locator("textarea").fill("bad_header\ninvalid");
      await dialog.getByRole("button", { name: "Validate & preview" }).click();
      await dialog.getByText("CSV_HEADER_INVALID", { exact: false }).waitFor();
      assert(
        await dialog
          .getByRole("button", { name: "Import atomically as draft" })
          .isDisabled(),
      );
      assert.equal(
        await page.evaluate(
          () =>
            window.__QA.calls.filter((c) => c.action === "csv.commit").length,
        ),
        0,
      );
      await dialog.getByRole("button", { name: "Close workspace" }).click();
    });
    await test("mission preview binds the current saved revision and selects technical qualification when needed", async () => {
      await page
        .getByRole("button", { name: "New mission", exact: true })
        .click();
      const launcher = page.getByRole("dialog");
      await launcher.getByRole("heading",{name:"Intelligent mission launcher"}).waitFor();
      await launcher.getByRole("button",{name:"Advanced settings",exact:true}).click();
      const dialog = page.getByRole("dialog");
      await dialog
        .getByLabel("Saved recipe", { exact: true })
        .selectOption({ label: "Reviewed global collection" });
      const revision = dialog.getByLabel("Pinned revision", { exact: true });
      await revision.locator('option[value="2"]').waitFor({state:"attached"});
      await revision.selectOption("2");
      const source = dialog.getByLabel("Approved source", { exact: true });
      await source.selectOption({ label: "Public careers collection" });
      const launch = dialog.getByRole("button", { name: "Launch verification", exact: true });
      await launch.waitFor();
      assert.equal(await revision.inputValue(),"2");
      assert(await launch.isDisabled());
      await dialog
        .getByRole("button", { name: "Preview effective plan" })
        .click();
      const review=dialog.getByRole("checkbox",{name:"I reviewed the source, inputs and effective controls."});
      await review.waitFor();
      assert(await launch.isDisabled());
      const plan=await page.evaluate(()=>window.__QA.calls.findLast(c=>c.action==="mission.preview"));
      assert.equal(plan.revision,2);
      assert.equal(plan.sourceId,"90000000-0000-4000-8000-000000000002");
      assert.equal(plan.test,true);
      assert(plan.key);
      await review.check();
      assert(await launch.isEnabled());
      await page.screenshot({
        path: path.join(dir, "03-mission-plan.png"),
        fullPage: true,
      });
      await dialog.getByRole("button", { name: "Close workspace" }).click();
    });
    await test("R29 launcher submits an existing source to a persistent portfolio", async () => {
      await page.getByRole("button",{name:"New mission",exact:true}).click();
      const dialog=page.getByRole("dialog");
      await dialog.getByRole("heading",{name:"Intelligent mission launcher"}).waitFor();
      const launch=dialog.getByRole("button",{name:"Launch mission",exact:true});
      assert(await launch.isDisabled());
      await dialog.getByRole("checkbox",{name:/Public careers collection/}).check();
      assert(await launch.isEnabled());
      await launch.click();
      await dialog.getByText(/Persistent portfolio/).waitFor();
      const body=await page.evaluate(()=>window.__QA.calls.findLast(x=>x.action==="library.launch.r29"));
      assert.equal(body.strategy,"auto");
      assert.deepEqual(body.sourceIds,["90000000-0000-4000-8000-000000000002"]);
      assert.deepEqual(body.urls,[]);
      assert.equal(body.recurrence,0);
      await dialog.getByRole("progressbar",{name:"Portfolio dispatch"}).waitFor();
      await dialog.getByRole("button",{name:"Close workspace"}).click();
    });
    await test("global control panel exposes unlimited cumulative budgets explicitly", async () => {
      await page.getByRole("link", { name: "Controls", exact: true }).click();
      await page
        .getByRole("heading", { name: "Execution control panel" })
        .waitFor();
      await page.getByRole("button", { name: "Budgets", exact: true }).click();
      const nullInputs = await page
        .locator("input[type=number]")
        .evaluateAll((nodes) => nodes.filter((n) => n.value === "").length);
      assert(nullInputs >= 3);
      await page.screenshot({
        path: path.join(dir, "04-controls.png"),
        fullPage: true,
      });
    });
    await test("review dossier exposes source confirmation, native preview and exact approval", async () => {
      await page.getByRole("link", { name: "Publication desk", exact: true }).click();
      await page.getByRole("heading",{name:"Commercial reconciliation"}).waitFor();
      await page.getByText("Early Years Educator",{exact:true}).waitFor();
      await page.getByRole("link", { name: "Collection", exact: true }).click();
      await page
        .getByRole("button", { name: "360", exact: true })
        .click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("title", { exact: true }).waitFor();
      assert(
        await dialog
          .getByRole("button", { name: "Save preparation", exact: true })
          .isDisabled(),
      );
      await dialog
        .getByRole("button", { name: "Storefront preview", exact: true })
        .click();
      await page.screenshot({
        path: path.join(dir, "05-review-preview.png"),
        fullPage: true,
      });
      await dialog
        .getByRole("button", { name: "Publish", exact: true })
        .click();
      await dialog
        .getByText("Published on JobKix.", { exact: true })
        .waitFor();
      assert.equal(
        await page.evaluate(
          () =>
            window.__QA.calls.filter((c) => c.action === "approve_publish")
              .length,
        ),
        1,
      );
      await dialog.getByRole("button", { name: "Close workspace" }).click();
    });
    await test("read-only operators cannot launch, import or edit controls", async () => {
      await page.goto("http://127.0.0.1:4091/?readonly=1");
      await page
        .getByRole("heading", { name: "Supply & Publication" })
        .waitFor();
      assert(
        await page
          .getByRole("button", { name: "New mission", exact: true })
          .isDisabled(),
      );
      assert(
        await page
          .getByRole("button", { name: "Import recipe", exact: true })
          .isDisabled(),
      );
    });
    await test("French labels remain native and readable", async () => {
      await page.goto("http://127.0.0.1:4091/?locale=fr");
      await page
        .getByRole("heading", { name: "Collecte et publication" })
        .waitFor();
      assert(
        await page
          .getByRole("link", { name: "Bureau de publication", exact: true })
          .isVisible(),
      );
    });
    await test("Arabic direction, western digits and mobile layout remain usable", async () => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("http://127.0.0.1:4091/?locale=ar");
      await page
        .getByRole("heading", { name: "تجميع الوظائف ونشرها" })
        .waitFor();
      assert.equal(
        await page.locator("[data-jobkix-robot-r1]").getAttribute("dir"),
        "rtl",
      );
      await page.getByText("386", { exact: true }).waitFor();
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 2,
        ),
      );
      await page.screenshot({
        path: path.join(dir, "06-mobile-rtl.png"),
        fullPage: true,
      });
    });
    await test("imported atomic identifiers never collide with the editor identity panel", async () => {
      await page.setViewportSize({ width: 1600, height: 1000 });
      await page.goto("http://127.0.0.1:4091/?rootAlias=1&view=recipes");
      await page
        .getByRole("button", { name: "Open studio", exact: true })
        .click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Recipe name", { exact: true }).waitFor();
      await dialog.getByRole("button", { name: /Open listings/ }).click();
      await dialog.getByLabel("Action", { exact: true }).waitFor();
      await dialog.getByRole("button", { name: /Recipe identity/ }).click();
      await dialog.getByLabel("Recipe name", { exact: true }).waitFor();
      await dialog.getByRole("button", { name: "Close workspace" }).click();
    });
    assert.deepEqual(errors, []);
    console.log("ROBOT_UI_BROWSER_ACCEPTANCE=" + count);
  } finally {
    await browser?.close();
    server.kill("SIGTERM");
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
