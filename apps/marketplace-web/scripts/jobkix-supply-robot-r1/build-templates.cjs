"use strict";
const fs = require("fs"),
  path = require("path"),
  os = require("os"),
  crypto = require("crypto"),
  esbuild = require("esbuild");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "jobkix-templates-")),
  out = path.resolve(
    __dirname,
    "../../deployment/jobkix-robot/recipe-contract",
  );
try {
  esbuild.buildSync({
    entryPoints: [
      path.resolve(
        __dirname,
        "../../angelcare-marketplace/jobkix/supply/robot/csv.ts",
      ),
    ],
    bundle: true,
    platform: "node",
    format: "cjs",
    outfile: path.join(tmp, "csv.cjs"),
  });
  const { recipeDownload } = require(path.join(tmp, "csv.cjs")),
    hashes = {};
  for (const kind of ["template", "example", "dictionary", "instructions"]) {
    const file = recipeDownload(kind);
    hashes[file.filename] = crypto
      .createHash("sha256")
      .update(file.content)
      .digest("hex");
    const target = path.join(out, file.filename);
    if (process.argv.includes("--check")) {
      if (
        !fs.existsSync(target) ||
        fs.readFileSync(target, "utf8") !== file.content
      )
        throw Error("TEMPLATE_DRIFT " + file.filename);
    } else {
      fs.mkdirSync(out, { recursive: true });
      fs.writeFileSync(target, file.content);
    }
  }
  const manifest = JSON.stringify(hashes, null, 2) + "\n",
    target = path.join(out, "SHA256.json");
  if (process.argv.includes("--check")) {
    if (fs.readFileSync(target, "utf8") !== manifest)
      throw Error("TEMPLATE_MANIFEST_DRIFT");
  } else fs.writeFileSync(target, manifest);
  console.log("ATOMIC_RECIPE_DOWNLOADS=PASS");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
