import React from "react";
import { createRoot } from "react-dom/client";
import { ServiceConfiguratorBody } from "../../angelcare-marketplace/customer-experience/approved-service-configurator/ServiceConfiguratorBody";
import { fixture } from "./fixture";
const search = new URLSearchParams(location.search),
  locale = (search.get("locale") || "fr") as "fr" | "en" | "ar";
document.documentElement.lang = locale;
const props = fixture(locale, search.get("mode") || "published");
createRoot(document.getElementById("root")!).render(
  <ServiceConfiguratorBody {...props} />,
);
