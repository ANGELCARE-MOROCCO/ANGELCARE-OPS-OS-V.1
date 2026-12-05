import React from "react";
import { createRoot } from "react-dom/client";
import { ApprovedStorefront } from "../../angelcare-marketplace/approved-storefronts-r2/ApprovedStorefront";
import { ImageryContext } from "../../angelcare-marketplace/marketplace-imagery/Runtime";
import {
  emptyConfig,
  placement,
} from "../../angelcare-marketplace/marketplace-imagery/model";
import type { ApprovedKey } from "../../angelcare-marketplace/approved-storefronts-r2/model";
import { fixture } from "./fixture";
const q = new URLSearchParams(location.search),
  key = (q.get("world") || "kits") as ApprovedKey,
  l = (q.get("locale") || "fr") as "fr" | "en" | "ar",
  config = emptyConfig();
if (q.has("imagery"))
  config.slots[key + ".approved-r2.hero"] = {
    ...placement(),
    mode: "single",
    autoplay: false,
    images: [
      {
        id: "qa-scene",
        src: "/angelcare-marketplace/storefront-imagery-r3/kits/games.webp",
        mobile: "",
        assetId: "",
        mobileAssetId: "",
        enabled: true,
        alt: "QA Studio replacement",
        focal: { x: 50, y: 50 },
        mobileFocal: { x: 50, y: 50 },
        fit: "cover",
        zoom: 1,
        mobileZoom: 1,
        duration: 5000,
      },
    ],
  };
if (q.has("hidden"))
  config.slots[key + ".approved-r2.hero"] = { ...placement(), hidden: true };
document.documentElement.lang = l;
createRoot(document.getElementById("root")!).render(
  <ImageryContext.Provider
    value={{
      page: key,
      config,
      shared: emptyConfig(),
      editing: false,
      selected: "",
      previewScene: "",
      deliveryStatus: "ready",
      register: () => {},
    }}
  >
    <ApprovedStorefront
      {...fixture(key, l, q.get("mode") || "published")}
      linkedErrors={q.has("outage") ? ["academy"] : []}
    />
  </ImageryContext.Provider>,
);
