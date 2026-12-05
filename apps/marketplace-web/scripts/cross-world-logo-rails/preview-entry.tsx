import React from "react";
import { createRoot } from "react-dom/client";
import { KidFlixLogoPlacement } from "../../angelcare-marketplace/reference-logo-rails/KidFlixLogoPlacement";
import { JobKixLogoPlacement } from "../../angelcare-marketplace/reference-logo-rails/JobKixLogoPlacement";
import { ImageryProvider } from "../../angelcare-marketplace/kidflix/imagery/Runtime";
import { KidFlixFooter } from "../../angelcare-marketplace/kidflix/personal/KidFlixFooter";
import k from "../../angelcare-marketplace/kidflix/kidflix.module.css";
import w from "../../angelcare-marketplace/kidflix/world/shell.module.css";
import j from "../../angelcare-marketplace/jobkix/jobkix.module.css";
import JobFooter from "qa-job-footer";
const [world, locale] = location.pathname.split("/").slice(1, 3),
  kid = world === "kidflix";
document.documentElement.lang = locale;
document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
const content = (
  <>
    <main style={{ padding: 8, font: "bold 18px Arial", color: "#102653" }}>
      {" "}
      {kid ? "KidFlix" : "JobKix"} · {locale}
    </main>
    {kid ? (
      <KidFlixLogoPlacement locale={locale as any} />
    ) : (
      <JobKixLogoPlacement locale={locale as any} />
    )}
    <div data-native-footer>
      {kid ? (
        <KidFlixFooter locale={locale as any} />
      ) : (
        <JobFooter locale={locale} />
      )}
    </div>
  </>
);
createRoot(document.getElementById("root")!).render(
  <div className={kid ? `${k.root} ${w.root}` : j.root}>
    {kid ? <ImageryProvider>{content}</ImageryProvider> : content}
  </div>,
);
