import type { CatalogLocale } from "../catalog-discovery/types";
import type {
  NativeContext,
  PublicResource,
} from "../storefront-immersive/native-context";
import type { ApprovedKey } from "./model";
export const L = (l: CatalogLocale, fr: string, en: string, ar: string) =>
  l === "fr" ? fr : l === "ar" ? ar : en;
export function requestPath(key: ApprovedKey, l: CatalogLocale, brief = "") {
  const base = "/angelcare-marketplace/" + l;
  if (key === "development")
    return base + "/family/request?need=montessori-home-service";
  if (key === "kits") return base + "/basket";
  const route =
    key === "academy" || key === "professionals"
      ? "academy/request"
      : key === "partner-os"
        ? "partner-os/contact"
        : key + "/request";
  return (
    base +
    "/" +
    route +
    (brief ? "?brief=" + encodeURIComponent(brief.trim().slice(0, 1000)) : "")
  );
}
/** A bounded preparation, never an eligibility verdict or an activated programme. */
export function projectBrief(
  values: Record<string, string>,
  priorities: string[],
  plan: PublicResource | null,
  locale: CatalogLocale,
) {
  const names: Record<string, string> = {
    context: L(locale, "Contexte", "Context", "السياق"),
    sites: L(locale, "Sites et publics", "Sites and people", "المواقع والفئات"),
    goal: L(locale, "Objectif", "Goal", "الهدف"),
    horizon: L(
      locale,
      "Horizon souhaité",
      "Preferred timeframe",
      "الأجل المطلوب",
    ),
  };
  const fields = Object.entries(values)
    .filter(([, v]) => v.trim())
    .map(([k, v]) => `${names[k] || k}: ${v.trim().slice(0, 240)}`);
  return [
    ...fields,
    ...priorities.slice(0, 12),
    ...(plan
      ? [
          `${L(locale, "Plan à étudier", "Plan to discuss", "الخطة المقترحة")}: ${plan.title} [${plan.id}]`,
        ]
      : []),
  ]
    .join("\n")
    .slice(0, 1800);
}
export function publishedPlans(native: NativeContext) {
  return native.resources.filter((p) => p.kind === "plan" && p.id);
}
export function planPrice(plan: PublicResource, l: CatalogLocale) {
  if (plan.amount == null || !Number.isFinite(plan.amount) || plan.amount < 0)
    return L(l, "Tarif à préciser", "Price to confirm", "السعر رهن التحديد");
  const period =
    plan.period === "monthly"
      ? L(l, "mois", "month", "شهر")
      : plan.period === "annual"
        ? L(l, "an", "year", "سنة")
        : plan.period === "quarterly"
          ? L(l, "trimestre", "quarter", "ربع سنة")
          : "";
  return `${new Intl.NumberFormat(l).format(plan.amount)} ${plan.currency || ""}${period ? " / " + period : ""}`;
}
