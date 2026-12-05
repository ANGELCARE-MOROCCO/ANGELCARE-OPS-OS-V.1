const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path");
const { PGlite } = require("@electric-sql/pglite");
test("read-only prerequisite SQL is rerunnable and reports missing dependencies without writing", async () => {
  const sql = fs.readFileSync(
      path.join(
        __dirname,
        "../../docs/service-configurator-approved/VERIFY_SERVICE_REQUEST_PREREQUISITES_R1.sql",
      ),
      "utf8",
    ),
    db = await PGlite.create();
  try {
    await db.exec(
      "CREATE TABLE audit_sentinel(value text); INSERT INTO audit_sentinel VALUES ('unchanged');",
    );
    const missing = await db.exec(sql);
    assert.equal(
      missing[2].rows.every((row) => row.status === "MISSING"),
      true,
    );
    assert.equal(
      missing.find((x) => x.rows?.[0]?.required_rpc).rows[0]
        .service_role_can_execute,
      false,
    );
    const names = [
      ...sql.matchAll(/\('(angelcare_marketplace_[a-z_]+)'\)/g),
    ].map((m) => m[1]);
    for (const name of names)
      await db.exec(`CREATE TABLE public.${name}(id uuid);`);
    await db.exec(
      "CREATE ROLE service_role; CREATE FUNCTION public.angelcare_marketplace_receive_conversion(text,text,uuid,uuid,text,text) RETURNS jsonb LANGUAGE sql AS $$ SELECT '{}'::jsonb $$; GRANT EXECUTE ON FUNCTION public.angelcare_marketplace_receive_conversion(text,text,uuid,uuid,text,text) TO service_role;",
    );
    await db.exec(
      "ALTER TABLE public.angelcare_marketplace_experience_sessions ADD COLUMN visitor_reference_hash text, ADD COLUMN idempotency_key text, ADD UNIQUE(visitor_reference_hash,idempotency_key); CREATE FUNCTION public.qa_journey_trigger() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END $$; CREATE TRIGGER trg_ac_materialize_journey_from_conversion AFTER INSERT ON public.angelcare_marketplace_conversion_outcomes FOR EACH ROW EXECUTE FUNCTION public.qa_journey_trigger();",
    );
    for (let i = 0; i < 2; i++) {
      const installed = await db.exec(sql);
      assert.equal(
        installed[2].rows.every((row) => row.status === "PASS"),
        true,
      );
      assert.equal(
        installed.find((x) => x.rows?.[0]?.required_rpc).rows[0]
          .service_role_can_execute,
        true,
      );
      assert.equal(
        installed.find(
          (x) =>
            x.rows?.[0]?.prerequisite === "native_session_retry_uniqueness",
        ).rows[0].installed,
        true,
      );
      assert.equal(
        installed.find(
          (x) => x.rows?.[0]?.prerequisite === "journey_materialization",
        ).rows[0].enabled,
        true,
      );
    }
    assert.deepEqual((await db.query("SELECT * FROM audit_sentinel")).rows, [
      { value: "unchanged" },
    ]);
  } finally {
    await db.close();
  }
});
