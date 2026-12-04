// Isolated browser verification: real components and read-only captured public catalogue fixtures.
import React from "react";
import { createRoot } from "react-dom/client";
import { KidFlixShell } from "../../angelcare-marketplace/kidflix/Shell";
import { KidFlixHome } from "../../angelcare-marketplace/kidflix/Home";
import { defaultHome, emptyCatalogue, normalizeEdition, type Locale } from "../../angelcare-marketplace/kidflix/catalogue";
import { pageSlots } from "../../angelcare-marketplace/kidflix/imagery/registry";
import { placement } from "../../angelcare-marketplace/kidflix/imagery/model";

const locale = (location.pathname.split("/")[2] || "fr") as Locale;
const query = new URLSearchParams(location.search);
fetch("/__qa/catalogue?locale=" + locale).then(r => r.json()).then(snapshot => {
  const config = defaultHome(locale);
  config.edition = normalizeEdition(config.edition, locale);
  if (query.has("hidden")) config.edition.hidden = [query.get("hidden")!];
  let rows = snapshot.rows;
  if (query.has("stress")) {
    const animal = rows.find((r: any) => r.family === "visual-cards");
    rows = [...rows, ...Array.from({ length: 25 }, (_, i) => ({ ...animal, id: "qa-" + i, key: "qa-overflow-" + i, title: "QA overflow fixture " + i, collection: ["home:animals"] }))];
  }
  (window as any).__homeQA = { slots: pageSlots("home"), placement, locale };
  createRoot(document.getElementById("root")!).render(<KidFlixShell locale={locale}><KidFlixHome locale={locale} config={config} catalogue={{ ...emptyCatalogue, ...snapshot, rows }} /></KidFlixShell>);
});
