// QA-only catalogue. Never imported by storefront production code.
import type {
  DiscoveryItem,
  StorefrontExperience,
  CatalogLocale,
} from "../../angelcare-marketplace/catalog-discovery/types";
import { emptyNative } from "../../angelcare-marketplace/storefront-immersive/native-context";
import type { ApprovedKey } from "../../angelcare-marketplace/approved-storefronts-r2/model";
export function fixture(
  key: ApprovedKey,
  locale: CatalogLocale,
  mode = "published",
) {
  const item = (
    i: number,
    kind: DiscoveryItem["kind"] = "product",
  ): DiscoveryItem => ({
    id: `QA-${kind}-${i}`,
    public_reference: `QA-${i}`,
    item_key: `qa-${kind}-${i}`,
    slug: `qa-${kind}-${i}`,
    kind,
    name:
      [
        "Montessori langage sensoriel",
        "Animaux des continents",
        "Motricité fine nombres",
        "Sécurité accueil familles",
        "Atelier équipe pédagogie",
      ][i % 5] +
      " · QA " +
      i,
    short_description: "QA ONLY",
    description: null,
    currency_label: "MAD",
    price_mode: i % 6 === 0 ? "quote_only" : "fixed",
    price_amount: i % 6 === 0 ? null : 100 + i,
    featured: i < 6,
    availability_status: i === 4 ? "unavailable" : "available",
    territory_id: "QA-MA",
    category_key: key,
    category_title: key,
    media_url: `/angelcare-marketplace/storefront-imagery-r3/${key}/${key === "partner-os" ? "desk" : key === "quality-check" ? "school" : key === "health-partners" ? "health" : key === "corporates" ? "corporate" : key === "professionals" ? "professional" : key}.webp`,
    trust_labels: [],
    metadata: {
      experience_schema_key:
        kind === "training"
          ? "academy-training"
          : kind === "service"
            ? "montessori-home-service"
            : kind === "audit"
              ? key === "health-partners"
                ? "health-adjacent-programme"
                : "corporate-childcare-benefit"
              : "flashcards-learning-product",
      experience_configuration: {
        age_min: 1,
        age_max: 6,
        delivery_mode: "in_person",
      },
    },
  });
  const items =
    mode === "empty" ||
    ["partner-os", "quality-check", "professionals"].includes(key)
      ? []
      : Array.from({ length: key === "corporates" ? 5 : 27 }, (_, i) =>
          item(
            i,
            key === "academy"
              ? "training"
              : key === "development"
                ? "service"
                : key === "corporates" || (key === "health-partners" && i < 3)
                  ? "audit"
                  : "product",
          ),
        );
  const experience: StorefrontExperience = {
    key,
    locale,
    territoryCode: "MA-MASTER",
    territoryId: "QA-MA",
    category: null,
    hero: { eyebrow: "QA", title: "QA", lead: "QA", visualTheme: "" },
    items,
    featured: items.slice(0, 4),
    collections: [],
    facets: {},
  };
  const native = emptyNative();
  if (key === "partner-os" && mode !== "empty")
    native.resources = ["Essentiel", "Command", "Réseau"].map((title, i) => ({
      id: "qa-plan-" + i,
      title,
      body: [
        "La fondation pour structurer votre organisation, vos services, vos utilisateurs, vos modules prioritaires et l’onboarding.",
        "Pour les organisations multi-site, avec analytics, qualité, opérations et Academy.",
        "La solution pour la gouvernance réseau, les territoires, l’usage avancé et l’expansion.",
      ][i],
      facts: [],
      href: "#sf-request",
      kind: "plan" as const,
      sourceLocale: "fr" as const,
      amount: null,
      currency: "MAD",
      period: "monthly" as const,
      modules: i ? 5 : 3,
    }));
  const linked = {
    academy: {
      ...experience,
      key: "academy" as const,
      items:
        mode === "empty"
          ? []
          : Array.from({ length: 27 }, (_, i) => item(i + 100, "training")),
    },
    kits: {
      ...experience,
      key: "kits" as const,
      items:
        mode === "empty"
          ? []
          : Array.from({ length: 27 }, (_, i) => item(i + 200)),
    },
  };
  return { experience, native, linked };
}
