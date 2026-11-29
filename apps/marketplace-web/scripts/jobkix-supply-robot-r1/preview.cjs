"use strict";
const fs = require("fs"),
  path = require("path"),
  http = require("http"),
  esbuild = require("esbuild");
const out = path.join(__dirname, ".preview");
fs.mkdirSync(out, { recursive: true });
esbuild.buildSync({
  entryPoints: [path.join(__dirname, "preview-entry.tsx")],
  bundle: true,
  nodePaths: (process.env.NODE_PATH || process.env.JOBKIX_QA_NODE_MODULES || "")
    .split(path.delimiter)
    .filter(Boolean),
  outdir: out,
  jsx: "automatic",
  alias: {
    react: require.resolve("react"),
    "react/jsx-runtime": require.resolve("react/jsx-runtime"),
    "react-dom/client": require.resolve("react-dom/client"),
    "next/link": path.resolve(
      __dirname,
      "../jobkix-opportunity-r8/next-stub.tsx",
    ),
    "next/navigation": path.resolve(
      __dirname,
      "../jobkix-opportunity-r8/next-stub.tsx",
    ),
  },
  loader: { ".css": "css" },
});
fs.writeFileSync(
  path.join(out, "index.html"),
  '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>JobKix Robot R1 · fixture acceptance</title><link rel="stylesheet" href="/preview-entry.css"><style>body{margin:0;background:white;font-family:Arial,sans-serif}*{box-sizing:border-box}</style></head><body><div id="root"></div><script src="/preview-entry.js"></script></body></html>',
);
http
  .createServer((req, res) => {
    const pathname = new URL(req.url, "http://localhost").pathname,
      file = path.resolve(
        out,
        "." + (pathname === "/" ? "/index.html" : pathname),
      );
    if (!file.startsWith(out + "/") || !fs.existsSync(file)) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.setHeader(
      "Content-Type",
      file.endsWith(".js")
        ? "text/javascript"
        : file.endsWith(".css")
          ? "text/css"
          : "text/html",
    );
    res.end(fs.readFileSync(file));
  })
  .listen(Number(process.env.ROBOT_QA_PORT || 4091), "127.0.0.1", () =>
    console.log("ROBOT_UI_FIXTURE_READY http://127.0.0.1:4091"),
  );
