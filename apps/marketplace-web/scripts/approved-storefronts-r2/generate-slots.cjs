// Source-derived exact image placements. No database writes or wildcard ownership.
const fs = require("fs"),
  path = require("path"),
  os = require("os"),
  esbuild = require("esbuild");
const app = path.resolve(__dirname, "../.."),
  out = fs.mkdtempSync(path.join(os.tmpdir(), "storefront-slots-"));
try {
  for (const name of ["content", "discovery", "model"])
    esbuild.buildSync({
      entryPoints: [
        path.join(
          app,
          "angelcare-marketplace/approved-storefronts-r2/" + name + ".ts",
        ),
      ],
      outfile: path.join(out, name + ".cjs"),
      bundle: true,
      platform: "node",
      format: "cjs",
      logLevel: "silent",
    });
  const { PROFILES } = require(path.join(out, "content.cjs")),
    { gateways, stories } = require(path.join(out, "discovery.cjs")),
    { illustration } = require(path.join(out, "model.cjs")),
    slots = [];
  for (const p of Object.values(PROFILES)) {
    const put = (slot, image, section, label) =>
      slots.push({
        id: p.key + ".approved-r2." + slot,
        section: "Vitrine R2 · " + section,
        label,
        sequence: true,
        owner: "editable",
        source: illustration(p.key, image),
      });
    put("hero", p.base.photo, "Hero", p.title.fr);
    for (const c of p.campaigns)
      put("campaign-" + c.key, c.image, "Campagne", c.title.fr);
    for (const m of p.modules) {
      if (m.type === "audiences")
        gateways(p, m.id, true).forEach((v, i) =>
          put(m.id + "-audience-" + i, v.photo, m.id, v.label.fr),
        );
      if (m.type === "story")
        stories(p).forEach((v, i) =>
          put("story-" + i, v.photo, m.id, v.label.fr),
        );
      if (m.type === "modules")
        gateways(p, m.id).forEach((v, i) =>
          put(m.id + "-module-" + i, v.photo, m.id, v.label.fr),
        );
      if (m.type === "preview")
        put(
          "preview",
          "desk",
          "Aperçu",
          "Fonctionnement · illustration éditoriale",
        );
      if (m.type === "related") {
        const worlds = m.group?.startsWith("kits:")
          ? ["kits"]
          : p.key === "quality-check"
            ? ["academy", "partner-os"]
            : p.key === "professionals"
              ? ["academy", "professionals"]
              : ["development", "kits", "academy"];
        worlds
          .filter((w) => w !== p.key || p.key === "professionals")
          .forEach((w) =>
            put(
              "related-" + w,
              w === "academy" ? "academy" : p.base.secondaryPhoto,
              "À découvrir",
              w,
            ),
          );
      }
    }
  }
  const unique = [...new Map(slots.map((s) => [s.id, s])).values()];
  for (const slot of unique)
    if (!fs.existsSync(path.join(app, "public", slot.source)))
      throw Error("Missing editorial image: " + slot.source);
  const target = path.join(
      app,
      "angelcare-marketplace/marketplace-imagery/approved-r2-slots.json",
    ),
    json = JSON.stringify(unique, null, 2) + "\n";
  if (process.argv.includes("--check")) {
    if (fs.readFileSync(target, "utf8") !== json)
      throw Error("Imagery registry is stale");
  } else fs.writeFileSync(target, json);
  console.log("APPROVED_R2_REGISTERED_IMAGES=" + unique.length);
} finally {
  fs.rmSync(out, { recursive: true, force: true });
}
