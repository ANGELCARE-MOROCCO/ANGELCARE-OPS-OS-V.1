import React from "react";
import { createRoot } from "react-dom/client";
import {
  StorefrontLogoBoundary,
  StorefrontLogoPlacement,
} from "../../angelcare-marketplace/reference-logo-rails/StorefrontLogoPlacement";
import { CorporatePublicFooter } from "../../angelcare-marketplace/footer-studio/components/CorporatePublicFooter";
import { getPublicStorefrontNavigation } from "../../angelcare-marketplace/public-experience-authority/storefront-navigation";
const query = new URLSearchParams(location.search),
  rawLocale = location.pathname.split("/")[2],
  locale = (rawLocale === "en" || rawLocale === "ar" ? rawLocale : "fr") as
    "fr" | "en" | "ar";
document.documentElement.lang = locale;
createRoot(document.getElementById("root")!).render(
  <StorefrontLogoBoundary>
    <div>
      <section
        style={{
          padding: "12px 10px",
          borderBottom: "1px solid #d4e0ef",
          font: "bold 20px Arial",
          color: "#102653",
        }}
        data-last-content
      >
        Votre prochain parcours commence ici.
      </section>
      {query.has("nested") ? (
        <StorefrontLogoBoundary>
          <div data-nested-shell>
            <StorefrontLogoPlacement locale={locale} />
          </div>
        </StorefrontLogoBoundary>
      ) : null}
      <StorefrontLogoPlacement locale={locale} />
      <CorporatePublicFooter
        locale={locale}
        worlds={getPublicStorefrontNavigation(locale)}
        initialYear={2026}
      />
    </div>
  </StorefrontLogoBoundary>,
);
