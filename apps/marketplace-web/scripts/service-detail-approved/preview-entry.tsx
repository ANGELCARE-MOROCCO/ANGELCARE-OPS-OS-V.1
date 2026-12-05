import React from "react";
import { createRoot } from "react-dom/client";
import { ServiceCommerceExperience } from "../../angelcare-marketplace/service-commerce-experience/ServiceCommerceExperience";
import { fixture } from "./fixture";
const p = new URLSearchParams(location.search),
  locale = (p.get("locale") || "fr") as "fr" | "en" | "ar",
  mode = p.get("mode") || "published";
createRoot(document.getElementById("root")!).render(
  <ServiceCommerceExperience
    view={fixture(locale, mode)}
    previewOnly={p.has("preview")}
  />,
);
