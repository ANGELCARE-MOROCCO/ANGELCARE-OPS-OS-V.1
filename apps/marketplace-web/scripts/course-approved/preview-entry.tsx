import React from "react";
import { createRoot } from "react-dom/client";
import { AcademyCommerceExperience } from "../../angelcare-marketplace/academy-commerce-experience/AcademyCommerceExperience";
import { AcademyConfiguratorBody } from "../../angelcare-marketplace/customer-experience/approved-academy-configurator/AcademyConfiguratorBody";
import { fixture } from "./fixture";
const q = new URLSearchParams(location.search),
  l = (q.get("locale") || "fr") as "fr" | "en" | "ar",
  f = fixture(l, q.get("mode") || "published");
document.documentElement.lang = l;
createRoot(document.getElementById("root")!).render(
  q.has("enrollment") ? (
    <AcademyConfiguratorBody data={f.data} view={f.view} />
  ) : (
    <AcademyCommerceExperience view={f.view} previewOnly={q.has("preview")} />
  ),
);
