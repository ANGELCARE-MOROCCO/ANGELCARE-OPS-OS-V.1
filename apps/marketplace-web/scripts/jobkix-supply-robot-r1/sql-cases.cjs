"use strict";
const assert = require("node:assert/strict"),
  crypto = require("node:crypto");
module.exports = async ({ db, test, actor, src, recipe, command, scalar }) => {
  const offer = crypto.randomUUID(),
    url = "https://careers.example.edu/detail/one",
    normalized = {
      settingId: "nurseries",
      occupationId: "early-childhood-educator",
      countryEvidence: "source",
      applicationUrl: "https://careers.example.edu/apply/one",
      duties: ["Support children in their daily development"],
      requirements: ["Early childhood qualification"],
    };
  await db.query(
    "update jobkix_supply_sources set config=config||$2 where id=$1",
    [src, { officialApplyHosts: ["careers.example.edu"] }],
  );
  await db.query(
    "insert into jobkix_supply_vacancies(id,source_id,fingerprint,title,company,country,city,canonical_url,description,normalized,quality_score,state,last_seen) values($1,$2,$3,'Early childhood educator','Fixture Nursery','MA','Rabat',$4,$5,$6,95,'needs_review',now())",
    [
      offer,
      src,
      "e".repeat(64),
      url,
      "Source description of child development duties and nursery care. ".repeat(
        5,
      ),
      normalized,
    ],
  );
  const publish = (
    id,
    version,
    key = crypto.randomUUID(),
    proposalId = null,
    proposalVersion = null,
  ) =>
    scalar("select jobkix_robot_approve_publish($1,$2,$3,$4,$5,$6)", [
      id,
      version,
      actor,
      key,
      proposalId,
      proposalVersion,
    ]);
  await test("human approval and publication commit together with immutable history", async () => {
    const key = crypto.randomUUID(),
      r = await publish(offer, 1, key);
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.equal(
      await scalar("select state from jobkix_supply_vacancies where id=$1", [
        offer,
      ]),
      "published",
    );
    assert.equal(
      Number(
        await scalar(
          "select count(*) from jobkix_robot_publication_history where vacancy_id=$1",
          [offer],
        ),
      ),
      1,
    );
    assert((await publish(offer, 1, key)).replayed);
  });
  await test("legacy refresh stages material changes without mutating live content", async () => {
    await db.query(
      "update jobkix_supply_vacancies set title='Proposed refreshed nursery educator',version=version+1,last_seen=now() where id=$1",
      [offer],
    );
    assert.equal(
      await scalar("select title from jobkix_supply_vacancies where id=$1", [
        offer,
      ]),
      "Early childhood educator",
    );
    assert.equal(
      Number(
        await scalar(
          "select count(*) from jobkix_robot_proposals where vacancy_id=$1 and state='needs_review'",
          [offer],
        ),
      ),
      1,
    );
  });
  await test("stale proposal revision cannot be approved", async () => {
    const p = (
        await db.query(
          "select * from jobkix_robot_proposals where vacancy_id=$1 and state='needs_review'",
          [offer],
        )
      ).rows[0],
      version = await scalar(
        "select version from jobkix_supply_vacancies where id=$1",
        [offer],
      );
    const r = await publish(
      offer,
      version,
      crypto.randomUUID(),
      p.id,
      p.version - 1,
    );
    assert.equal(r.code, "VERSION_CONFLICT");
    assert.equal(
      await scalar("select title from jobkix_supply_vacancies where id=$1", [
        offer,
      ]),
      "Early childhood educator",
    );
  });
  await test("reviewed proposed content publishes one exact revision", async () => {
    const p = (
        await db.query(
          "select * from jobkix_robot_proposals where vacancy_id=$1 and state='needs_review'",
          [offer],
        )
      ).rows[0],
      version = await scalar(
        "select version from jobkix_supply_vacancies where id=$1",
        [offer],
      );
    const r = await publish(
      offer,
      version,
      crypto.randomUUID(),
      p.id,
      p.version,
    );
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.equal(
      await scalar("select title from jobkix_supply_vacancies where id=$1", [
        offer,
      ]),
      "Proposed refreshed nursery educator",
    );
    assert.equal(
      Number(
        await scalar(
          "select count(*) from jobkix_robot_publication_history where vacancy_id=$1",
          [offer],
        ),
      ),
      2,
    );
  });
  const invalid = crypto.randomUUID();
  await db.query(
    "insert into jobkix_supply_vacancies(id,source_id,fingerprint,title,company,country,canonical_url,description,normalized,quality_score,state,last_seen) values($1,$2,$3,'Unclassified opportunity','Fixture Nursery','MA',$4,'Sufficient source text',$5,95,'needs_review',now())",
    [invalid, src, "f".repeat(64), url + "/invalid", {}],
  );
  await test("failed publication rolls approval back to human review", async () => {
    const r = await publish(invalid, 1);
    assert.equal(r.ok, false);
    assert.equal(
      await scalar("select state from jobkix_supply_vacancies where id=$1", [
        invalid,
      ]),
      "needs_review",
    );
    assert.equal(
      await scalar("select version from jobkix_supply_vacancies where id=$1", [
        invalid,
      ]),
      1,
    );
    assert.equal(
      Number(
        await scalar(
          "select count(*) from jobkix_robot_publications where vacancy_id=$1",
          [invalid],
        ),
      ),
      0,
    );
  });
  await test("audit failure rolls the entire recipe import back", async () => {
    const count = await scalar("select count(*) from jobkix_robot_recipes");
    await db.exec(
      "create function robot_fail_audit() returns trigger language plpgsql as $$begin raise exception 'FIXTURE_ATOMIC_IMPORT_FAILURE';end$$;create trigger robot_fail before insert on jobkix_supply_events for each row execute function robot_fail_audit()",
    );
    await assert.rejects(
      command("recipe.save", {
        name: "Rollback fixture",
        definition: {
          schema: "jobkix.robot.recipe/1",
          key: "rollback.fixture",
          rows: [],
        },
        hash: "f".repeat(64),
      }),
      /FIXTURE_ATOMIC_IMPORT_FAILURE/,
    );
    await db.exec(
      "drop trigger robot_fail on jobkix_supply_events;drop function robot_fail_audit()",
    );
    assert.equal(
      await scalar("select count(*) from jobkix_robot_recipes"),
      count,
    );
  });
  await test("schedule failures stop at the configured recovery policy with an audit receipt", async () => {
    const due = "2000-01-01T00:00:00Z";
    const schedule = await command("schedule.save", {
      sourceId: src,
      recipeId: recipe.id,
      revision: 1,
      name: "Recovery fixture",
      enabled: true,
      spec: { retryLimit: 0 },
      variables: {},
      controls: {},
      priority: 50,
      nextDueAt: due,
    });
    const result = await scalar(
      "select jobkix_robot_schedule_failure($1,$2,$3)",
      [schedule.id, due, "SOURCE_UNAUTHORIZED"],
    );
    assert.equal(result.blocked, true);
    assert.equal(
      await scalar("select enabled from jobkix_robot_schedules where id=$1", [
        schedule.id,
      ]),
      false,
    );
    assert.equal(
      await scalar(
        "select failure_streak from jobkix_robot_schedules where id=$1",
        [schedule.id],
      ),
      1,
    );
  });
  await test("source-version change requires fresh verification before launching", async () => {
    await db.query(
      "update jobkix_supply_sources set version=version+1 where id=$1",
      [src],
    );
    await assert.rejects(
      command("mission.launch", {
        sourceId: src,
        recipeId: recipe.id,
        revision: 1,
        controls: {},
      }),
      /VERIFICATION_REQUIRED/,
    );
  });
  await test("zero accepted records cannot create a verification receipt", async () => {
    const definition = {
        schema: "jobkix.robot.recipe/1",
        key: "empty.fixture",
        rows: [
          {
            id: "recipe",
            type: "recipe",
            parent: null,
            position: 0,
            data: { name: "Empty verification" },
          },
        ],
      },
      r = await command("recipe.save", {
        name: "Empty verification",
        definition,
        hash: "3".repeat(64),
      }),
      m = await command("mission.launch", {
        sourceId: src,
        recipeId: r.id,
        revision: 1,
        test: true,
        controls: {},
      }),
      claim = (
        await db.query("select * from jobkix_robot_claim($1)", ["zero-verify"])
      ).rows[0];
    assert.equal(claim.id, m.id);
    await scalar("select jobkix_robot_worker('finish',$1,'zero-verify')", [
      {
        missionId: m.id,
        fence: claim.robot_fence,
        state: "completed",
        assertionsPassed: true,
        checkpoint: {},
        progress: { records: 1 },
      },
    ]);
    assert.equal(
      await scalar(
        "select verified_at from jobkix_robot_recipe_versions where recipe_id=$1",
        [r.id],
      ),
      null,
    );
  });
  await test("source revocation blocks active result writes", async () => {
    const m = await command("mission.launch", {
        sourceId: src,
        recipeId: recipe.id,
        revision: 1,
        test: true,
        controls: {},
      }),
      claim = (
        await db.query("select * from jobkix_robot_claim($1)", ["robot-revoke"])
      ).rows[0];
    assert.equal(claim.id, m.id);
    await db.query(
      "update jobkix_supply_sources set approved=false where id=$1",
      [src],
    );
    const hb = await scalar(
      "select jobkix_robot_worker('heartbeat',$1,'robot-revoke')",
      [{ missionId: m.id, fence: claim.robot_fence }],
    );
    assert.equal(hb.state, "blocked");
    await assert.rejects(
      scalar("select jobkix_robot_worker('batch',$1,'robot-revoke')", [
        {
          missionId: m.id,
          fence: claim.robot_fence,
          key: crypto.randomUUID(),
          items: [],
        },
      ]),
      /SOURCE_UNAUTHORIZED/,
    );
  });
};
