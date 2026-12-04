// Isolated browser verification: real components and read-only empty/captured catalogue fixtures and opt-in simulated future releases.
import React from "react";
import { createRoot } from "react-dom/client";
import { KidFlixShell } from "../../angelcare-marketplace/kidflix/Shell";
import { KidFlixHome } from "../../angelcare-marketplace/kidflix/Home";
import { defaultHome, emptyCatalogue, normalizeEdition, type Locale, WORLDS } from "../../angelcare-marketplace/kidflix/catalogue";
import { pageSlots } from "../../angelcare-marketplace/kidflix/imagery/registry";
import { placement } from "../../angelcare-marketplace/kidflix/imagery/model";

const locale = (location.pathname.split("/")[2] || "fr") as Locale;
const query = new URLSearchParams(location.search);
fetch("/__qa/catalogue?locale=" + locale).then(r => r.json()).then(snapshot => {
  const config = defaultHome(locale);
  config.edition = normalizeEdition(config.edition, locale);
  if (query.has("hidden")) config.edition.hidden = [query.get("hidden")!];
  // QA-only simulated future publications never enter the production catalogue.
  let rows = query.has("future") ? WORLDS.map((world, i) => ({ id: "qa-future-"+i, releaseId: "qa-release-"+i, key: "qa-future-"+world.key, family: world.key, title: "QA · "+world.title[locale==='fr'?1:locale==='ar'?2:0], summary: "Isolated future-publication fixture", image: "/kidflix/home-publisher-r2/hero-02-cards.png", imageAlt: "QA", audience: "child", ageMin: 3, ageMax: 9, duration: 5, difficulty: "explore", subject: "QA", skills: [], formats: [], publishedAt: "2026-12-04", intent: [...world.intent], collection: [] })) : snapshot.rows;
  if (query.has("stress")) {
    const base = rows.find((row: any) => row.family === "visual-cards");
    rows = [...rows, ...Array.from({ length: 25 }, (_, i) => ({ ...base, id: "qa-overflow-"+i, key: "qa-overflow-"+i, title: "QA overflow fixture "+i }))];
  }
  (window as any).__homeQA = { slots: pageSlots("home"), placement, locale };
  createRoot(document.getElementById("root")!).render(<KidFlixShell locale={locale}><KidFlixHome locale={locale} config={config} catalogue={{ ...emptyCatalogue, ...snapshot, rows }} /></KidFlixShell>);
});
