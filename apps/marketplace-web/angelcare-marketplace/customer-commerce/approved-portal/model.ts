import type { CatalogLocale } from "../../catalog-discovery/types";
import type { MarketplaceJourney } from "../../journey-control/types";
export type Locale = CatalogLocale;
export const L = (l: Locale, fr: string, en: string, ar: string) =>
  l === "fr" ? fr : l === "ar" ? ar : en;
export function customerGreeting(l: Locale, displayName: unknown): string {
  const name = typeof displayName === "string" ? displayName.trim().replace(/\s+/g, " ") : "";
  const greeting = L(l, "Plaisir de vous revoir", "Pleasure to have you back", "يسعدنا الترحيب بكم من جديد");
  return name && !name.includes("@") ? greeting + (l === "ar" ? "، " : ", ") + name : greeting;
}
export const accountHref = (l: Locale, s = "") =>
  `/angelcare-marketplace/${l}/account${s ? "/" + s : ""}`;
export function date(
  value: string | null | undefined,
  l: Locale,
  time = false,
) {
  if (!value || !Number.isFinite(Date.parse(value))) return "—";
  return new Intl.DateTimeFormat(l, {
    dateStyle: "medium",
    ...(time ? { timeStyle: "short" as const } : {}),
  }).format(new Date(value));
}
export function amount(value: unknown, l: Locale, currency = "Dh") {
  return typeof value === "number" && Number.isFinite(value)
    ? `${new Intl.NumberFormat(l, { maximumFractionDigits: 2 }).format(value)} ${currency}`
    : "—";
}
export const activeJourney = (j: MarketplaceJourney) =>
  !["completed", "cancelled"].includes(j.status);
export const openActions = (j: MarketplaceJourney) =>
  j.actions.filter((a) => ["open", "in_progress"].includes(a.status));
export const publicDocuments = (j: MarketplaceJourney) =>
  j.documents.filter(
    (d) =>
      ["customer", "organization"].includes(d.visibility) &&
      !["draft", "archived", "withdrawn"].includes(d.status),
  );
export const journeySuffix = (j: MarketplaceJourney) =>
  ["product_order", "kit_order"].includes(j.journey_type)
    ? "orders"
    : ["family_booking", "recurring_service"].includes(j.journey_type)
      ? "bookings"
      : j.journey_type === "academy_enrollment"
        ? "enrollments"
        : j.journey_type === "partner_activation"
          ? "subscriptions"
          : j.journey_type === "quality_assessment"
            ? "assessments"
            : "quotations";
export function upcoming(journeys: MarketplaceJourney[], now = Date.now()) {
  return journeys
    .filter(
      (j) =>
        activeJourney(j) &&
        j.scheduled_start_at &&
        Number.isFinite(Date.parse(j.scheduled_start_at)) &&
        Date.parse(j.scheduled_start_at) >= now,
    )
    .sort(
      (a, b) =>
        Date.parse(a.scheduled_start_at!) - Date.parse(b.scheduled_start_at!),
    );
}
export function weekOf(value: string | undefined, now = Date.now()) {
  const at =
    value && Number.isFinite(Date.parse(value))
      ? new Date(value)
      : new Date(now);
  at.setHours(12, 0, 0, 0);
  at.setDate(at.getDate() - ((at.getDay() + 6) % 7));
  return Array.from(
    { length: 7 },
    (_, i) => new Date(at.getFullYear(), at.getMonth(), at.getDate() + i, 12),
  );
}
export const sameDay = (a: string, b: Date) => {
  const x = new Date(a);
  return (
    Number.isFinite(x.getTime()) &&
    x.getFullYear() === b.getFullYear() &&
    x.getMonth() === b.getMonth() &&
    x.getDate() === b.getDate()
  );
};
export const GATEWAYS = [
  {
    key: "home-services",
    fr: "Garde à domicile",
    en: "Home childcare",
    ar: "رعاية منزلية",
    image: "care",
    slot: "home.commerce.r1.closing-home-services",
  },
  {
    key: "development",
    fr: "Développement",
    en: "Development",
    ar: "التطور",
    image: "games",
    slot: "home.commerce.r1.closing-development",
  },
  {
    key: "development",
    fr: "Montessori",
    en: "Montessori",
    ar: "مونتيسوري",
    image: "montessori",
    slot: "home.visual.living-commerce-homepage.8",
  },
  {
    key: "kits",
    fr: "Kits & ressources",
    en: "Kits & resources",
    ar: "المجموعات والموارد",
    image: "kits",
    slot: "home.commerce.r1.closing-kits",
  },
  {
    key: "academy",
    fr: "Academy",
    en: "Academy",
    ar: "الأكاديمية",
    image: "academy",
    slot: "home.commerce.r1.closing-academy",
  },
  {
    key: "establishments",
    fr: "Solutions établissements",
    en: "School solutions",
    ar: "حلول المؤسسات",
    image: "preschool",
    slot: "home.visual.living-commerce-homepage.3.5",
  },
] as const;
export const imageSource = (image: string) =>
  image === "academy"
    ? "/angelcare-marketplace/living-world-02/academy-editorial.jpg"
    : `/angelcare-marketplace/families-world-r2/${image}.jpg`;
export function stateLabel(value: string, l: Locale) {
  const labels: Record<string, readonly [string, string, string]> = {
    active: ["Actif", "Active", "نشط"],
    incomplete: ["À compléter", "To complete", "للاستكمال"],
    suspended: ["Suspendu", "Suspended", "معلّق"],
    archived: ["Archivé", "Archived", "مؤرشف"],
    draft: ["Brouillon", "Draft", "مسودة"],
    submitted: ["Transmise", "Submitted", "تم الإرسال"],
    qualified: ["Qualifiée", "Qualified", "مؤهل"],
    proposal_ready: ["Proposition prête", "Proposal ready", "المقترح جاهز"],
    accepted: ["Acceptée", "Accepted", "مقبول"],
    declined: ["Déclinée", "Declined", "مرفوض"],
    cancelled: ["Annulée", "Cancelled", "ملغى"],
    requested: ["Demandée", "Requested", "مطلوب"],
    scheduled: ["Planifiée", "Scheduled", "مجدول"],
    assigned: [
      "Intervenant affecté",
      "Professional assigned",
      "تم تعيين المختص",
    ],
    in_progress: ["En cours", "In progress", "قيد التنفيذ"],
    completed: ["Terminée", "Completed", "مكتمل"],
    open: ["Ouvert", "Open", "مفتوح"],
    triaged: ["Qualifié", "Triaged", "تم التقييم"],
    waiting_family: [
      "Réponse attendue",
      "Awaiting your reply",
      "في انتظار ردكم",
    ],
    resolved: ["Résolu", "Resolved", "تم الحل"],
    closed: ["Clôturé", "Closed", "مغلق"],
    awaiting_validation: [
      "En attente de validation",
      "Awaiting validation",
      "في انتظار التحقق",
    ],
    awaiting_payment: [
      "Paiement attendu",
      "Awaiting payment",
      "في انتظار الدفع",
    ],
    paid: ["Payé", "Paid", "مدفوع"],
    partially_paid: ["Partiellement payé", "Partially paid", "مدفوع جزئياً"],
    refunded: ["Remboursé", "Refunded", "تم الاسترداد"],
    preparing: ["En préparation", "Preparing", "قيد التحضير"],
    prepared: ["Préparé", "Prepared", "تم التحضير"],
    shipped: ["Expédié", "Shipped", "تم الشحن"],
    delivered: ["Livré", "Delivered", "تم التسليم"],
    pending: ["En attente", "Pending", "قيد الانتظار"],
    granted: ["Accordé", "Granted", "ممنوح"],
    withdrawn: ["Retiré", "Withdrawn", "مسحوب"],
    not_started: ["Non commencé", "Not started", "لم يبدأ"],
    normal: ["Normale", "Normal", "عادية"],
    high: ["Haute", "High", "مرتفعة"],
    urgent: ["Urgente", "Urgent", "عاجلة"],
  };
  const row = labels[value];
  return row ? L(l, ...row) : value.replaceAll("_", " ");
}
export function currencyTotals(
  rows: Array<{ currency_label: string; refunded_amount: number }>,
) {
  const totals = new Map<string, number>();
  for (const row of rows) {
    if (!Number.isFinite(row.refunded_amount) || row.refunded_amount <= 0)
      continue;
    const currency = row.currency_label || "Dh";
    totals.set(currency, (totals.get(currency) || 0) + row.refunded_amount);
  }
  return [...totals].map(([currency, value]) => ({ currency, value }));
}
export function kindLabel(kind: string, l: Locale) {
  const names: Record<string, readonly [string, string, string]> = {
    product: ["Produits", "Products", "المنتجات"],
    kit: ["Kits", "Kits", "المجموعات"],
    service: ["Services", "Services", "الخدمات"],
    training: ["Formations", "Training", "التكوينات"],
    b2b: ["Solutions", "Solutions", "الحلول"],
    saas_module: ["Modules", "Modules", "الوحدات"],
    audit: ["Évaluations", "Assessments", "التقييمات"],
  };
  return names[kind] ? L(l, ...names[kind]) : kind.replaceAll("_", " ");
}
export function channelLabel(channel: string, l: Locale) {
  return channel === "in_app"
    ? L(l, "Dans mon espace", "In my account", "في حسابي")
    : channel === "email"
      ? L(l, "E-mail", "Email", "البريد الإلكتروني")
      : channel === "whatsapp"
        ? "WhatsApp"
        : channel === "sms"
          ? "SMS"
          : channel;
}
