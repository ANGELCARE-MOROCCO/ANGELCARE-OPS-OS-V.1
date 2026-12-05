const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("fs"),
  path = require("path"),
  crypto = require("crypto"),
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
  model = require("../../angelcare-marketplace/academy-commerce-experience/model.ts"),
  p = require("../../angelcare-marketplace/academy-commerce-experience/approved-detail/projection.ts"),
  intent = require("../../angelcare-marketplace/atomic-offer-experience/journey-intent.ts"),
  contract = require("../../angelcare-marketplace/atomic-dossier/contract.ts");
test("published source price, ranges, outcomes, inclusion and certification remain truthful", () => {
  const { view: v } = fixture();
  assert.equal(v.price, 4100);
  assert.equal(p.courseStages(v).length, 5);
  assert.equal(v.priceMode, "starting_from");
  assert.equal(v.outcomes.length, 4);
  assert.equal(v.curriculumKind, "axes");
  assert.equal(v.modules.length, 4);
  assert.ok(v.duration.includes("15"));
  assert.match(p.groupText(v), /3.*8/);
  assert.equal(v.credential, null);
  assert.match(p.certificationText(v), /Non prévue/);
  assert.equal(v.cohorts.length, 0);
  assert.equal(v.trainers.length, 0);
  assert.equal(v.rating, null);
  assert.ok(p.materialRows(v).some((r) => r.label.includes("refresh")));
});
test("review block remains available without ratings; Studio hide remains separate", () => {
  for (const l of ["fr", "en", "ar"]) {
    const v = fixture(l).view;
    assert.equal(model.visible(v, "reviews"), true);
    assert.equal(v.rating, null);
    assert.equal(v.reviewCount, null);
    assert.equal(model.visible(v, "faq"), true);
  }
  assert.equal(
    fixture("fr", "studio").view.sections.find((c) => c.role === "description")
      .hidden,
    true,
  );
});
test("draft lessons and trainer profiles do not leak; open and full sessions differ", () => {
  const v = fixture("fr", "structured").view;
  assert.equal(v.modules.length, 1);
  assert.equal(v.modules[0].lessons.length, 1);
  assert.equal(v.trainers.length, 1);
  assert.ok(!JSON.stringify(v).includes("QA PRIVATE"));
  assert.equal(model.cohortOpen(v.cohorts[0]), true);
  assert.equal(model.cohortOpen(v.cohorts[1]), false);
  assert.equal(
    model.cohortOpen({
      ...v.cohorts[0],
      closesAt: new Date(Date.now() - 1).toISOString(),
    }),
    false,
  );
});
test("all five Academy schemas retain native destinations and allowed intent", () => {
  for (const key of [
    "academy-course",
    "academy-cohort",
    "certification-pathway",
    "parent-workshop",
    "institutional-training",
  ]) {
    const { data } = fixture("fr", key);
    const clean = intent.atomicJourneyIntent(data.schema, {
      learnerType: "organization",
      organizationName: "QA School",
      learningGoal: "QA Goal",
      cohortId: "11111111-2222-4333-8444-555555555555",
      internal_secret: "never",
    });
    assert.equal(clean.organizationName, "QA School");
    assert.ok(!("internal_secret" in clean));
    const href = contract.nativeDetailPath(key, "fr", "course", "academy");
    assert.ok(
      href.includes(
        key === "institutional-training" ? "/quotation/" : "/enrollment/",
      ),
      href,
    );
  }
});
test("no invented range or certification when source fields are missing", () => {
  const v = fixture("en", "missing").view;
  assert.equal(p.groupText(v), "");
  assert.equal(p.courseFacts(v).length, 0);
  assert.equal(v.price, null);
  assert.equal(v.credential, null);
  assert.match(p.certificationText(v), /No certification published/);
});
test("native backends, route loaders, public shell and cards remain byte-identical", () => {
  for (const [file, sha] of Object.entries(
    require("./preserved-contract.json"),
  )) {
    assert.equal(
      crypto
        .createHash("sha256")
        .update(fs.readFileSync(path.join(__dirname, "../..", file)))
        .digest("hex"),
      sha,
      file,
    );
  }
});
