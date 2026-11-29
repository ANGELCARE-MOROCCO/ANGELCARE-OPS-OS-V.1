"use strict";
const core = require("./recipe.cjs");
let input = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (s) => {
  input += s;
  if (Buffer.byteLength(input) > 4_000_000) {
    process.stderr.write("PAYLOAD_TOO_LARGE");
    process.exit(2);
  }
});
process.stdin.on("end", () => {
  try {
    const data = JSON.parse(input);
    const output =
      data.action === "block"
        ? {
            inputs: core.bindBlock(
              core.requireRecipe(data.recipe),
              data.id,
              data.value,
            ),
          }
        : data.action === "settings"
          ? { settings: core.settings(data.value) }
          : data.action === "variables"
            ? {
                variables: core.bindVariables(
                  core.requireRecipe(data.recipe),
                  data.value,
                ),
              }
            : core.validateRecipe(data);
    process.stdout.write(JSON.stringify(output));
  } catch (e) {
    process.stdout.write(
      JSON.stringify({
        issues: e.issues?.length
          ? e.issues
          : [{ code: e.code || "INVALID_INPUT", message: e.message }],
      }),
    );
    process.exitCode = 1;
  }
});
