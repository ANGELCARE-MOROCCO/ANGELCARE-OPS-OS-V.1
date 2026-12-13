// Real installed Next/Supabase types; existing native adapters retain their public contracts.
const fs = require("node:fs"),
  path = require("node:path"),
  ts = require("typescript"),
  app = path.resolve(__dirname, "../.."),
  owned = path.join(app, "angelcare-marketplace/public-indexing");
const names = fs
    .readdirSync(owned)
    .filter((n) => n.endsWith(".ts"))
    .map((n) => path.join(owned, n)),
  contract = path.join(__dirname, "contracts.d.ts"),
  options = {
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
    moduleResolution: ts.ModuleResolutionKind.Node10,
    esModuleInterop: true,
    lib: ["lib.es2022.d.ts", "lib.dom.d.ts"],
    types: ["node"],
    typeRoots: [path.join(app, "node_modules/@types")],
  },
  host = ts.createCompilerHost(options);
host.resolveModuleNames = (modules, containing) =>
  modules.map((name) => {
    const local = path.resolve(path.dirname(containing), name) + ".ts";
    if (
      (containing.startsWith(owned) &&
        name.startsWith(".") &&
        !local.startsWith(owned) &&
        !local.includes("/localization-intelligence/publisher/policy.ts")) ||
      name === "@/lib/supabase/server"
    )
      return { resolvedFileName: contract, extension: ts.Extension.Dts };
    return ts.resolveModuleName(name, containing, options, host).resolvedModule;
  });
const errors = ts.getPreEmitDiagnostics(ts.createProgram(names, options, host));
if (errors.length) {
  console.error(
    ts.formatDiagnosticsWithColorAndContext(errors, {
      getCurrentDirectory: () => app,
      getCanonicalFileName: (x) => x,
      getNewLine: () => "\n",
    }),
  );
  process.exit(1);
}
console.log("PUBLIC_INDEXING_NEXT_SUPABASE_TYPES=PASS");
