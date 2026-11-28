const fs = require("fs"),
  path = require("path"),
  http = require("http"),
  esbuild = require(process.env.KIDFLIX_QA_ESBUILD || "esbuild");
const dir = __dirname,
  out = dir + "/preview";
fs.mkdirSync(out, { recursive: true });
esbuild.buildSync({
  entryPoints: [dir + "/preview-entry.tsx"],
  bundle: true,
  outdir: out,
  jsx: "automatic",
  nodePaths: [process.env.KIDFLIX_QA_NODE_MODULES || dir + "/node_modules"],
  plugins: undefined,
  alias: {
    react: require.resolve("react"),
    "react/jsx-runtime": require.resolve("react/jsx-runtime"),
    "react/jsx-dev-runtime": require.resolve("react/jsx-dev-runtime"),
    "react-dom": require.resolve("react-dom"),
    "react-dom/client": require.resolve("react-dom/client"),
    "next/link": dir + "/next-stub.tsx",
    "next/navigation": dir + "/next-stub.tsx",
    "next/dynamic": dir + "/next-dynamic-stub.tsx",
  },
  external: ["/kidflix/*"],
  loader: { ".css": "css" },
});
fs.writeFileSync(
  out + "/index.html",
  '<!doctype html><html><head><meta charset="utf-8"><title>KidFlix R2 QA</title><link rel="stylesheet" href="preview-entry.css"><style>body{margin:0;background:#f5f8fc;font-family:Arial,sans-serif}</style></head><body><div id="root"></div><script src="preview-entry.js"></script></body></html>',
);
fs.writeFileSync(
  out + "/cover.png",
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZtxkAAAAASUVORK5CYII=",
    "base64",
  ),
);
fs.writeFileSync(
  out + "/experience.html",
  '<!doctype html><html><head><style>body{font:20px Arial;background:#fff;color:#1e3757;padding:30px}section{margin:auto;max-width:520px;padding:50px;border:9px solid #eb5d9f;border-radius:18px;text-align:center}h1{font-size:100px;margin:0;color:#2872df}button{border:0;padding:15px;border-radius:12px;background:#eaf2fe;color:#1c4a82}</style></head><body><section><small>Fixture de contrôle · 26 cartes</small><h1>A a</h1><h2>Avion</h2><button onclick="this.parentNode.querySelector(\'h1\').textContent=\'B b\';this.parentNode.querySelector(\'h2\').textContent=\'Ballon\'">Carte suivante →</button></section><script>const channel=new URLSearchParams(location.hash.slice(1)).get("kfchannel");parent.postMessage({contract:"kidflix.interactive.bridge.1",channel,action:"host.loaded",data:{assetsReady:true}},"*");</script></body></html>',
);
http
  .createServer((req, res) => {
    const name = new URL(req.url, "http://localhost").pathname;
    const file = out + (name === "/" ? "/index.html" : name);
    if (!fs.existsSync(file)) {
      res.writeHead(404);
      return res.end();
    }
    res.setHeader(
      "Content-Type",
      name.endsWith(".js")
        ? "text/javascript"
        : name.endsWith(".css")
          ? "text/css"
          : name.endsWith(".png")
            ? "image/png"
            : "text/html",
    );
    res.end(fs.readFileSync(file));
  })
  .listen(4088, "0.0.0.0", () =>
    console.log("QA_PREVIEW http://127.0.0.1:4088"),
  );
