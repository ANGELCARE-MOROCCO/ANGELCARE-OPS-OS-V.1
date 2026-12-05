import React from "react";
import { createRoot } from "react-dom/client";
import { B2BCommerceExperience } from "../../angelcare-marketplace/b2b-commerce-experience/B2BCommerceExperience";
import { B2BConfiguratorBody } from "../../angelcare-marketplace/customer-experience/approved-b2b-configurator/B2BConfiguratorBody";
import { fixture } from "./fixture";
const p = new URLSearchParams(location.search),
  l = (p.get("locale") || "fr") as "fr" | "en" | "ar",
  f = fixture(l, p.get("mode") || "published");
document.documentElement.lang = l;
createRoot(document.getElementById("root")!).render(
  p.has("request") ? (
    <B2BConfiguratorBody data={f.data} view={f.view} />
  ) : (
    <B2BCommerceExperience view={f.view} previewOnly={p.has("preview")} />
  ),
);
