"use strict";
const assert = require("assert/strict"),
  fs = require("fs"),
  path = require("path"),
  os = require("os"),
  esbuild = require("esbuild");
const core = require("../../angelcare-marketplace/jobkix/supply/robot/recipe.cjs");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jobkix-robot-contract-"));
for (const file of ["csv", "schedule"])
  esbuild.buildSync({
    entryPoints: [
      path.resolve(
        __dirname,
        "../../angelcare-marketplace/jobkix/supply/robot/" + file + ".ts",
      ),
    ],
    bundle: true,
    platform: "node",
    format: "cjs",
    outfile: path.join(dir, file + ".cjs"),
  });
const csv = require(path.join(dir, "csv.cjs")),
  schedule = require(path.join(dir, "schedule.cjs"));
let count = 0;
const test = (name, fn) => {
  fn();
  count++;
  console.log("PASS " + name);
};
const recipe = () => core.exampleRecipe(),
  invalid = (change, code) => {
    const r = recipe();
    change(r);
    assert(
      core.validateRecipe(r).issues.some((i) => i.code === code),
      code,
    );
  };
try {
  test("machine CSV round-trips a complete recipe without losing any row", () => {
    const r = recipe(),
      result = csv.importRecipe("\uFEFF" + csv.exportRecipe(r));
    assert.deepEqual(result.issues, []);
    assert.equal(core.canonical(result.recipe), core.canonical(r));
  });
  test("quoted newlines, commas, Arabic and literal quotes remain intact", () => {
    const r = recipe();
    r.rows[0].data.description = 'Arabic العربية, French «école»\n"quoted"';
    assert.equal(
      csv.importRecipe(csv.exportRecipe(r)).recipe.rows[0].data.description,
      r.rows[0].data.description,
    );
  });
  test("incorrect headers reject the entire recipe", () =>
    assert.throws(() => csv.importRecipe("wrong\nvalue"), /Required header/));
  test("truncated quoted input cannot partially import", () =>
    assert.throws(
      () => csv.importRecipe('"unterminated'),
      /Unclosed quoted cell/,
    ));
  test("unsupported schema is rejected", () =>
    invalid((r) => (r.schema = "other/2"), "SCHEMA_UNSUPPORTED"));
  test("duplicate atomic identifiers are rejected", () =>
    invalid((r) => r.rows.push({ ...r.rows[1] }), "ROW_ID_DUPLICATE"));
  test("dangling parents are rejected", () =>
    invalid((r) => (r.rows[2].parent = "missing"), "REFERENCE_MISSING"));
  test("parent cycles are rejected", () =>
    invalid((r) => (r.rows[2].parent = "offers"), "WORKFLOW_CYCLE"));
  test("unknown actions are rejected rather than interpreted", () =>
    invalid(
      (r) => (r.rows[1].data.action = "evaluate_javascript"),
      "ACTION_UNSUPPORTED",
    ));
  test("unrecognised configuration cannot become executable code", () =>
    invalid(
      (r) => (r.rows[1].data.javascript = 'fetch("https://invalid")'),
      "COLUMN_UNSUPPORTED",
    ));
  test("credential literals cannot be persisted in variable definitions", () =>
    invalid(
      (r) =>
        r.rows.push({
          id: "private",
          type: "variable",
          parent: null,
          position: 0,
          data: { name: "password", type: "string", default: "do not store" },
        }),
      "SECRET_LITERAL_FORBIDDEN",
    ));
  test("unknown destinations are rejected", () =>
    invalid(
      (r) => (r.rows[5].data.destination = "inventedField"),
      "FIELD_INVALID",
    ));
  test("sibling action order is unambiguous", () =>
    invalid((r) => (r.rows[2].position = 0), "ORDER_CONFLICT"));
  test("imported schedules cannot enable themselves", () =>
    invalid(
      (r) =>
        r.rows.push({
          id: "schedule",
          type: "schedule",
          parent: null,
          position: 0,
          data: { cadence: "daily", enabled: true },
        }),
      "SCHEDULE_MUST_START_DISABLED",
    ));
  test("dictionary transforms require an explicit dictionary", () =>
    invalid(
      (r) => (r.rows[5].data.transforms = ["dictionary"]),
      "DICTIONARY_REQUIRED",
    ));
  test("static mode rejects interactive actions before execution", () =>
    invalid((r) => {
      r.rows[0].data.mode = "http";
      r.rows[1].data = {
        action: "click",
        target: { kind: "css", value: "button" },
      };
    }, "MODE_CAPABILITY_INVALID"));
  test("arbitrary public source domains are supported", () => {
    for (const host of [
      "www.indeed.com",
      "www.glassdoor.com",
      "www.google.com",
      "careers.example.edu",
    ]) {
      const r = recipe();
      r.rows[0].data.allowedDomains = [host];
      r.rows[0].data.startUrls = ["https://" + host + "/jobs"];
      assert.equal(core.validateRecipe(r).issues.length, 0);
    }
  });
  test("unknown search variables reject instead of disappearing", () =>
    assert.throws(
      () => core.bindVariables(recipe(), { search: "teacher" }),
      /search/,
    ));
  test("typed search arrays preserve every configured location", () => {
    const r = recipe();
    r.rows.push({
      id: "locations",
      type: "variable",
      parent: null,
      position: 0,
      data: { name: "locations", type: "string[]", required: true },
    });
    const input = ["Casablanca", "Paris", "Dubai"];
    assert.deepEqual(core.bindVariables(r, { locations: input }), {
      locations: input,
    });
    assert.throws(() => core.bindVariables(r, { locations: "Paris" }));
  });
  test("cumulative budgets default to no quota", () => {
    const s = core.defaults();
    assert.equal(s.maxPages, null);
    assert.equal(s.maxResults, null);
    assert.equal(s.maxMinutes, null);
  });
  test("invalid heartbeat and lease combinations are rejected", () =>
    assert.throws(
      () => core.settings({ leaseSeconds: 30, heartbeatSeconds: 30 }),
      /Lease/,
    ));
  test("administrator pool settings support disabling a lane", () =>
    assert.equal(
      core.settings({ browserSlots: 0, httpSlots: 2 }).browserSlots,
      0,
    ));
  test("non-finite and unknown settings are rejected", () => {
    assert.throws(() => core.settings({ browserSlots: Infinity }));
    assert.throws(() => core.settings({ invented: 1 }));
  });
  test("calendar preview uses the configured timezone", () => {
    const times = schedule.previewSchedule(
      { cadence: "daily", timezone: "Asia/Tokyo", localTime: "09:00" },
      new Date("2026-11-28T23:00:00Z"),
    );
    assert.equal(times[0], "2026-11-29T00:00:00.000Z");
    assert.equal(times.length, 10);
  });
  test("leap-day cron has no arbitrary one-year horizon", () =>
    assert.equal(
      schedule
        .nextDue(
          { cadence: "cron", timezone: "UTC", cron: "0 9 29 2 *" },
          new Date("2026-11-29T00:00:00Z"),
        )
        .toISOString(),
      "2028-02-29T09:00:00.000Z",
    ));
  test("DST missing local times are skipped and repeated times remain ordered", () => {
    const gap = schedule.nextDue(
      { cadence: "daily", timezone: "Europe/Paris", localTime: "02:30" },
      new Date("2026-03-29T00:00:00Z"),
    );
    assert.equal(gap.toISOString(), "2026-03-30T00:30:00.000Z");
    const fold = schedule.nextDue(
      { cadence: "daily", timezone: "Europe/Paris", localTime: "02:30" },
      new Date("2026-10-25T00:40:00Z"),
    );
    assert.equal(fold.toISOString(), "2026-10-25T01:30:00.000Z");
  });
  test("blackouts are respected without truncating future work", () => {
    const next = schedule.nextDue(
      {
        cadence: "interval",
        intervalMinutes: 1,
        blackouts: [
          { from: "2026-11-29T08:00:00Z", to: "2026-11-29T10:00:00Z" },
        ],
      },
      new Date("2026-11-29T08:00:00Z"),
    );
    assert(next >= new Date("2026-11-29T10:00:00Z"));
  });
  test("ended schedules do not invent another occurrence", () =>
    assert.equal(
      schedule.nextDue(
        { cadence: "daily", endsAt: "2026-11-28T00:00:00Z" },
        new Date("2026-11-29T00:00:00Z"),
      ),
      null,
    ));
  test("unlimited recurrence supports one-second configurable intervals", () =>
    assert.equal(
      schedule
        .nextDue(
          { cadence: "continuous", intervalMinutes: 1 / 60 },
          new Date("2026-11-29T08:00:00Z"),
        )
        .toISOString(),
      "2026-11-29T08:00:01.000Z",
    ));
  test("templates, instructions and dictionary expose one installed version", () => {
    assert.equal(
      csv.recipeDownload("template").content.trim(),
      core.registry.headers.join(","),
    );
    assert(
      csv.recipeDownload("instructions").content.includes(core.registry.schema),
    );
    assert.equal(
      JSON.parse(csv.recipeDownload("dictionary").content).protocol,
      core.registry.protocol,
    );
  });
  console.log("ROBOT_CONTRACT_ACCEPTANCE=" + count);
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
