const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("fs"),
  path = require("path");
const { PGlite } = require("@electric-sql/pglite");
test("actual migration and RPCs enforce publication, real aggregates, public fields, idempotency and target isolation", async () => {
  const db = await PGlite.create();
  try {
    await db.exec(
      "CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE TABLE public.angelcare_marketplace_catalog_items(id uuid PRIMARY KEY,status text,kind text,experience_schema_key text DEFAULT 'academy-course'); INSERT INTO public.angelcare_marketplace_catalog_items(id,status,kind) VALUES ('11111111-1111-4111-8111-111111111111','published','training'),('22222222-2222-4222-8222-222222222222','draft','training'),('33333333-3333-4333-8333-333333333333','published','product'),('44444444-4444-4444-8444-444444444444','published','training'),('55555555-5555-4555-8555-555555555555','published','kit');",
    );
    const migration = fs.readFileSync(
      path.join(
        __dirname,
        "../../docs/course-approved/INSTALL_COURSE_REVIEWS_R1.sql",
      ),
      "utf8",
    );
    await db.exec(migration);
    await db.exec(migration);
    const target = "11111111-1111-4111-8111-111111111111",
      key = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      visitor = "b".repeat(64);
    const submit = async (
      item,
      request,
      rating = 4,
      name = "Reader",
      body = "Actual isolated database test comment.",
    ) =>
      (
        await db.query(
          "SELECT public.ac_course_review_submit_r1($1,$2,$3,$4,$5,$6,$7) AS data",
          [item, request, visitor, name, rating, body, "fr"],
        )
      ).rows[0].data;
    const read = async (item = target, page = 1, sort = "newest", star = 0) =>
      (
        await db.query(
          "SELECT public.ac_course_reviews_read_r1($1,$2,$3,$4) AS data",
          [item, page, sort, star],
        )
      ).rows[0].data;
    assert.equal((await read()).count, 0);
    const receipt = await submit(target, key);
    assert.equal(receipt.recorded, true);
    assert.equal((await submit(target, key)).id, receipt.id);
    assert.equal((await read()).count, 1);
    await assert.rejects(
      () => submit("44444444-4444-4444-8444-444444444444", key),
      /REVIEW_REQUEST_CONFLICT/,
    );
    await assert.rejects(
      () => submit(target, key, 5),
      /REVIEW_REQUEST_CONFLICT/,
    );
    await submit(
      target,
      "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      5,
      "Second",
      "Another real test comment.",
    );
    let result = await read();
    assert.equal(Number(result.rating), 4.5);
    assert.equal(result.count, 2);
    assert.deepEqual(result.distribution, [1, 1, 0, 0, 0]);
    assert.equal(result.rows.length, 2);
    assert.ok(!JSON.stringify(result).includes("visitor_hash"));
    assert.ok(!JSON.stringify(result).includes(visitor));
    assert.equal((await read(target, 1, "highest")).rows[0].rating, 5);
    assert.equal((await read(target, 1, "newest", 4)).total, 1);
    await db.exec(
      "UPDATE public.angelcare_marketplace_course_reviews_r1 SET status='hidden' WHERE rating=5",
    );
    assert.equal((await read()).count, 1);
    assert.equal((await read("44444444-4444-4444-8444-444444444444")).count, 0);
    for (const item of [
      "22222222-2222-4222-8222-222222222222",
      "33333333-3333-4333-8333-333333333333",
      "55555555-5555-4555-8555-555555555555",
    ]) {
      await assert.rejects(() => read(item), /REVIEW_TARGET_NOT_FOUND/);
      await assert.rejects(
        () => submit(item, crypto.randomUUID()),
        /REVIEW_TARGET_NOT_FOUND/,
      );
    }
    for (const score of [0, 6])
      await assert.rejects(() => submit(target, crypto.randomUUID(), score));
    await db.exec(
      "UPDATE public.angelcare_marketplace_catalog_items SET experience_schema_key='preschool-admission' WHERE id='44444444-4444-4444-8444-444444444444'",
    );
    await assert.rejects(
      () => read("44444444-4444-4444-8444-444444444444"),
      /REVIEW_TARGET_NOT_FOUND/,
    );
    const role = (
      await db.query(
        "SELECT has_function_privilege('anon','public.ac_course_reviews_read_r1(uuid,integer,text,integer)','EXECUTE') AS anon,has_function_privilege('authenticated','public.ac_course_review_submit_r1(uuid,uuid,text,text,integer,text,text)','EXECUTE') AS auth,has_function_privilege('service_role','public.ac_course_review_submit_r1(uuid,uuid,text,text,integer,text,text)','EXECUTE') AS service",
      )
    ).rows[0];
    assert.deepEqual(role, { anon: false, auth: false, service: true });
  } finally {
    await db.close();
  }
});
