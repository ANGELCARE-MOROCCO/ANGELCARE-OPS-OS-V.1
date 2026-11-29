"use strict";
const fs = require("fs"),
  path = require("path"),
  crypto = require("crypto");
const root = path.resolve(
  __dirname,
  "../../angelcare-marketplace/jobkix/migrations",
);
const names = [
  "034_opportunity_experience_r8.sql",
  "035_opportunity_portal_metrics_r8.sql",
  "036_account_pathway_alignment_r8.sql",
  "037_supply_robot_r1.sql",
];
const actual = fs
  .readdirSync(root)
  .filter((n) => /^03[4567]_/.test(n) && !/rollback/i.test(n))
  .sort();
if (actual.length !== 4) throw Error("CANONICAL_INSTALLER_INPUT_MISMATCH");
const prerequisites =
  "do $$begin if to_regprocedure('public.jobkix_supply_r4_decide(uuid,integer,text,text,uuid,boolean)') is null then raise exception 'JOBKIX_SUPPLY_R4_PREREQUISITE_REQUIRED';end if;end$$;";
const output =
  "-- JobKix Supply Robot R1 · apply as postgres / supabase_admin\n-- Single transaction; existing data is preserved. Requires canonical JobKix through R4.\nbegin;\n" +
  prerequisites +
  "\n" +
  actual
    .map(
      (n) =>
        "\n-- CANONICAL: " +
        n +
        "\n" +
        fs
          .readFileSync(path.join(root, n), "utf8")
          .replace(/^\s*(begin|commit);\s*$/gim, ""),
    )
    .join("\n") +
  "\ncommit;\n";
const target = path.resolve(
  __dirname,
  "../../deployment/jobkix-robot/JOBKIX_SUPPLY_ROBOT_R1_INSTALL.sql",
);
if (require.main === module) {
  if (process.argv.includes("--check")) {
    if (!fs.existsSync(target) || fs.readFileSync(target, "utf8") !== output)
      throw Error("INSTALLER_DRIFT");
    console.log("ROBOT_SQL_INSTALLER=PASS");
  } else {
    fs.writeFileSync(target, output);
    console.log(
      "INSTALLER_SHA256=" +
        crypto.createHash("sha256").update(output).digest("hex"),
    );
  }
}
module.exports = { output, target };
