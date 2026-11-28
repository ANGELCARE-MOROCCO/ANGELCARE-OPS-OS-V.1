"use strict";
const { PGlite } = require("@electric-sql/pglite"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path");
const root = path.resolve(
  __dirname,
  "../../angelcare-marketplace/digital-customer-experience/database",
);
(async () => {
  const db = new PGlite();
  let passed = 0;
  const test = async (name, fn) => {
    await fn();
    console.log("PASS " + name);
    passed++;
  };
  await db.exec(`create role anon;create role authenticated;create role service_role;
 create table ac_dce_records(id uuid primary key,kind text,revision int,lifecycle text,data jsonb,updated_by text,published_release_id uuid,tenant_id text,territory_id text);
 create table ac_dce_commands(request_id uuid,actor_id text,input_hash text,response jsonb,created_at timestamptz,primary key(actor_id,request_id));
 create table ac_dce_releases(id uuid primary key default gen_random_uuid(),record_id uuid,revision int,snapshot jsonb,manifest jsonb,validation jsonb,state text,scheduled_at timestamptz,published_at timestamptz,actor_id text,tenant_id text,territory_id text,created_at timestamptz default now(),error text);
 create table ac_dce_editions(record_id uuid,locale text,state text,definition_hash text,definition jsonb,reviewed_by text,approved_by text,active_release_id uuid,revision int default 1,updated_at timestamptz default now(),tenant_id text,territory_id text,primary key(record_id,locale));
 create table ac_dce_work_items(record_id uuid,kind text,status text,data jsonb,tenant_id text,territory_id text,updated_at timestamptz default now(),id uuid default gen_random_uuid());
 create table ac_dce_events(channel text,action text,record_id uuid,actor_id text,request_id uuid,data jsonb,tenant_id text,territory_id text);`);
  const legacy = fs.readFileSync(
    path.join(root, "11_DCE_AUTONOMOUS_R5.sql"),
    "utf8",
  );
  await db.exec(
    legacy.slice(
      legacy.indexOf("create or replace function public.ac_dce_r5_edition("),
      legacy.indexOf("create or replace function public.ac_dce_r5_inventory("),
    ),
  );
  const creation = fs.readFileSync(
    path.join(root, "INSTALL_CREATION_STUDIO_R1.sql"),
    "utf8",
  );
  await db.exec(creation);
  const sql = fs.readFileSync(
    path.join(root, "INSTALL_DOSSIER_WORKSPACE_R7.sql"),
    "utf8",
  );
  await test("additive migration installs and can be reapplied", async () => {
    await db.exec(sql);
    await db.exec(sql);
  });
  const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    locales = ["fr", "en", "ar"],
    hash = "a".repeat(64);
  const items = locales.map((locale) => ({
    locale,
    definition: { title: "Animals " + locale, config: { preserved: true } },
    definitionHash: hash,
    manifest: { editionLocale: locale, editionHash: hash },
    validation: { valid: true, checkedAt: "2026-11-28T00:00:00Z" },
  }));
  const reset = async () => {
    await db.exec(
      "truncate ac_dce_records,ac_dce_commands,ac_dce_releases,ac_dce_editions,ac_dce_events,ac_dce_work_items",
    );
    await db.query(
      "insert into ac_dce_records values($1,'experience',12,'draft','{}','author',null,'tenant','territory')",
      [id],
    );
  };
  const run = (action = "direct_publish", options = {}) =>
    db
      .query(
        "select ac_dce_dossier_editions($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) result",
        [
          options.actor || "publisher",
          options.tenant || "tenant",
          "territory",
          options.request || crypto.randomUUID(),
          options.hash || "input-hash",
          id,
          options.revision || 12,
          action,
          JSON.stringify(options.items || items),
          options.schedule || null,
        ],
      )
      .then((r) => r.rows[0].result);
  const count = async (table) =>
    (await db.query("select count(*)::int n from " + table)).rows[0].n;
  await test("all three language releases activate together with independent immutable snapshots", async () => {
    await reset();
    const result = await run();
    assert.equal(result.atomic, true);
    assert.equal(result.results.length, 3);
    assert.equal(await count("ac_dce_releases"), 3);
    assert.equal(
      (
        await db.query(
          "select count(distinct active_release_id)::int n from ac_dce_editions",
        )
      ).rows[0].n,
      3,
    );
    assert.equal(
      (await db.query("select revision from ac_dce_records")).rows[0].revision,
      12,
    );
  });
  await test("second-language failure rolls back the first language, approvals, releases and every child receipt", async () => {
    await reset();
    const bad = structuredClone(items);
    bad[1].validation.valid = false;
    await assert.rejects(run("direct_publish", { items: bad }), /READINESS/);
    assert.equal(await count("ac_dce_releases"), 0);
    assert.equal(await count("ac_dce_editions"), 0);
    assert.equal(await count("ac_dce_commands"), 0);
    assert.equal(await count("ac_dce_events"), 0);
  });
  await test("retry returns the same receipt despite new validation timestamps", async () => {
    await reset();
    const request = crypto.randomUUID(),
      one = await run("direct_publish", { request });
    const again = structuredClone(items);
    again.forEach((i) => (i.validation.checkedAt = "2026-11-28T05:00:00Z"));
    assert.deepEqual(
      await run("direct_publish", { request, items: again }),
      one,
    );
    assert.equal(await count("ac_dce_releases"), 3);
    await assert.rejects(
      run("direct_publish", { request, hash: "changed-command" }),
      /IDEMPOTENCY/,
    );
  });
  await test("scope and stale revisions cannot publish", async () => {
    await reset();
    await assert.rejects(
      run("direct_publish", { tenant: "other" }),
      /NOT_FOUND/,
    );
    await assert.rejects(run("direct_publish", { revision: 11 }), /CONFLICT/);
    assert.equal(await count("ac_dce_releases"), 0);
  });
  await test("duplicate and unsupported locales are rejected", async () => {
    await reset();
    await assert.rejects(
      run("direct_publish", { items: [items[0], items[0]] }),
      /DISTINCT/,
    );
    await assert.rejects(
      run("direct_publish", { items: [{ ...items[0], locale: "xx" }] }),
      /DISTINCT/,
    );
  });
  await test("independent editorial review cannot be bypassed by grouped direct publication", async () => {
    await reset();
    await db.exec(
      "insert into ac_dce_work_items(kind,status,data,tenant_id,territory_id)values('editorial_policy','active','{\"independentReview\":true}','tenant','territory')",
    );
    await assert.rejects(run(), /INDEPENDENT_REVIEW/);
    assert.equal(await count("ac_dce_releases"), 0);
    assert.equal(await count("ac_dce_editions"), 0);
  });
  await test("review by author and approval by independent reviewer allow grouped release", async () => {
    await reset();
    await db.exec(
      "insert into ac_dce_work_items(kind,status,data,tenant_id,territory_id)values('editorial_policy','active','{\"independentReview\":true}','tenant','territory')",
    );
    await run("review", { actor: "author" });
    await run("approve", { actor: "independent-reviewer" });
    await run("release");
    assert.equal(await count("ac_dce_releases"), 3);
  });
  await test("blocking editorial task prevents every selected approval", async () => {
    await reset();
    await run("review");
    await db.query(
      "insert into ac_dce_work_items(record_id,kind,status,data)values($1,'task','open','{\"blocking\":true,\"locale\":\"en\"}')",
      [id],
    );
    await assert.rejects(
      run("approve", { actor: "reviewer" }),
      /EDITORIAL_TASKS/,
    );
    assert.equal(
      (
        await db.query(
          "select count(*)::int n from ac_dce_editions where state='review'",
        )
      ).rows[0].n,
      3,
    );
  });
  await test("scheduling retains the active releases and creates three scheduled versions", async () => {
    await reset();
    await run();
    const before = (
      await db.query(
        "select locale,active_release_id from ac_dce_editions order by locale",
      )
    ).rows;
    await run("schedule", { schedule: "2099-11-28T09:00:00Z" });
    assert.deepEqual(
      (
        await db.query(
          "select locale,active_release_id from ac_dce_editions order by locale",
        )
      ).rows,
      before,
    );
    assert.equal(
      (
        await db.query(
          "select count(*)::int n from ac_dce_releases where state='scheduled'",
        )
      ).rows[0].n,
      3,
    );
  });
  await test("unselected editions retain their original active release", async () => {
    await reset();
    await run();
    const before = (
      await db.query(
        "select active_release_id from ac_dce_editions where locale='ar'",
      )
    ).rows[0].active_release_id;
    await run("release", { items: items.slice(0, 2) });
    assert.equal(
      (
        await db.query(
          "select active_release_id from ac_dce_editions where locale='ar'",
        )
      ).rows[0].active_release_id,
      before,
    );
  });
  await test("public and authenticated roles cannot execute publication RPCs", async () => {
    const r = (
      await db.query(
        "select has_function_privilege('anon','ac_dce_dossier_editions(text,text,text,uuid,text,uuid,int,text,jsonb,timestamptz)','execute') anon,has_function_privilege('authenticated','ac_dce_dossier_editions(text,text,text,uuid,text,uuid,int,text,jsonb,timestamptz)','execute') authenticated",
      )
    ).rows[0];
    assert.equal(r.anon, false);
    assert.equal(r.authenticated, false);
  });
  console.log("DOSSIER_SQL_CHECKS=" + passed);
  await db.close();
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
