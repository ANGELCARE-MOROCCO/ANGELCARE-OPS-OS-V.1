import React from "react";
import { createRoot } from "react-dom/client";
import { fixture } from "./fixture";
import { PortalFrame } from "../../angelcare-marketplace/customer-commerce/approved-portal/PortalFrame";
import { PortalOverview } from "../../angelcare-marketplace/customer-commerce/approved-portal/Overview";
import { PortalPortfolio } from "../../angelcare-marketplace/customer-commerce/approved-portal/Portfolio";
import { PortalWallet } from "../../angelcare-marketplace/customer-commerce/approved-portal/Wallet";
import { PortalFamily } from "../../angelcare-marketplace/customer-commerce/approved-portal/Family";
import { CustomerActionCenterWorkspace } from "../../angelcare-marketplace/customer-commerce/components/CustomerActionCenterWorkspace";
import { CustomerDocumentsWorkspace } from "../../angelcare-marketplace/customer-commerce/components/CustomerDocumentsWorkspace";
import { CustomerNotificationsWorkspace } from "../../angelcare-marketplace/customer-commerce/components/CustomerNotificationsWorkspace";
import { CustomerPaymentsWorkspace } from "../../angelcare-marketplace/customer-commerce/components/CustomerPaymentsWorkspace";
import { CustomerSavedWorkspace } from "../../angelcare-marketplace/customer-commerce/components/CustomerSavedWorkspace";
import { CustomerSettingsWorkspace } from "../../angelcare-marketplace/customer-commerce/components/CustomerSettingsWorkspace";
import { CustomerSupportWorkspace } from "../../angelcare-marketplace/customer-commerce/components/CustomerSupportWorkspace";
import { WalletTopUpStudio } from "../../angelcare-marketplace/customer-commerce/components/WalletTopUpStudio";
import { WalletTransactions } from "../../angelcare-marketplace/customer-commerce/components/WalletTransactions";
import { JourneyExperience } from "../../angelcare-marketplace/journey-control/components/JourneyExperience";
import { FamilyShell } from "../../angelcare-marketplace/family-experience/components/FamilyShell";
import { ChildProfileForm } from "../../angelcare-marketplace/family-experience/components/ChildProfileForm";
import { DiagnosticWizard } from "../../angelcare-marketplace/family-experience/components/DiagnosticWizard";
import { QuoteRequestForm } from "../../angelcare-marketplace/family-experience/components/QuoteRequestForm";
import { FamilyDashboard } from "../../angelcare-marketplace/family-experience/components/FamilyDashboard";
import { L } from "../../angelcare-marketplace/customer-commerce/approved-portal/model";
import old from "../../angelcare-marketplace/customer-commerce/customer-commerce.module.css";
const p = new URLSearchParams(location.search),
  l = (p.get("locale") || "fr") as "fr" | "en" | "ar",
  page = p.get("page") || "overview",
  f = fixture(l, p.has("empty"));
document.documentElement.lang = l;
const mapping = {
  orders: ["product_order", "kit_order"],
  bookings: ["family_booking", "recurring_service"],
  enrollments: ["academy_enrollment"],
  quotations: ["b2b_quotation"],
  subscriptions: ["partner_activation"],
  assessments: ["quality_assessment"],
} as Record<string, string[]>;
let content: React.ReactNode;
if (mapping[page] || page === "journeys") {
  const data = {
    ...f.portfolio,
    filter: (mapping[page]?.[0] || "all") as typeof f.portfolio.filter,
    filteredJourneys:
      page === "journeys"
        ? f.portfolio.journeys
        : f.portfolio.journeys.filter((j) =>
            mapping[page].includes(j.journey_type),
          ),
  };
  content = <PortalPortfolio data={data} />;
} else if (page === "wallet")
  content = <PortalWallet data={f.summary} locale={l} />;
else if (page === "family")
  content = <PortalFamily data={f.family} locale={l} />;
else if (page === "action-center")
  content = <CustomerActionCenterWorkspace data={f.portfolio} />;
else if (page === "documents")
  content = (
    <CustomerDocumentsWorkspace journeys={f.portfolio.journeys} locale={l} />
  );
else if (page === "notifications")
  content = (
    <CustomerNotificationsWorkspace
      journeys={f.portfolio.journeys}
      locale={l}
    />
  );
else if (page === "payments")
  content = <CustomerPaymentsWorkspace payments={f.payments} locale={l} />;
else if (page === "saved")
  content = <CustomerSavedWorkspace initialItems={f.items} locale={l} />;
else if (page === "settings")
  content = (
    <CustomerSettingsWorkspace
      account={f.portfolio.account}
      family={f.family.account}
      initialAddresses={f.addresses}
      session={f.session}
      locale={l}
    />
  );
else if (page === "support")
  content = (
    <CustomerSupportWorkspace
      initialTickets={f.family.tickets}
      journeys={f.portfolio.journeys}
      locale={l}
    />
  );
else if (page === "top-up")
  content = (
    <WalletTopUpStudio
      locale={l}
      currentBalance={f.summary.account.available_balance}
    />
  );
else if (page === "transactions")
  content = <WalletTransactions entries={f.summary.recentEntries} locale={l} />;
else if (page === "privileges")
  content = (
    <main className={old.root}>
      <div className={old.portalShell}>
        <section className={old.portalHero}>
          <h1>{L(l, "Mes privilèges", "My privileges", "امتيازاتي")}</h1>
        </section>
        <section className={old.privilegeGrid}>
          <div className={old.emptyState}>
            {L(
              l,
              "Aucun privilège actif pour le moment.",
              "No active privilege at this time.",
              "لا توجد امتيازات نشطة حالياً.",
            )}
          </div>
        </section>
      </div>
    </main>
  );
else if (page === "journey" || page.startsWith("journey-"))
  content = (
    <JourneyExperience
      journey={
        f.portfolio.journeys.find((j) => j.journey_type === page.slice(8)) ||
        f.portfolio.journeys[0]
      }
    />
  );
else if (page === "family-child") content = <ChildProfileForm />;
else if (page === "family-diagnostic")
  content = <DiagnosticWizard children={f.family.children} />;
else if (page === "family-request")
  content = <QuoteRequestForm children={f.family.children} diagnostics={[]} />;
else if (page === "family-dashboard")
  content = <FamilyDashboard data={f.family} />;
else content = <PortalOverview data={f.portfolio} />;
createRoot(document.getElementById("root")!).render(
  page.startsWith("family-") ? (
    <FamilyShell locale={l}>{content}</FamilyShell>
  ) : (
    <PortalFrame locale={l}>{content}</PortalFrame>
  ),
);
