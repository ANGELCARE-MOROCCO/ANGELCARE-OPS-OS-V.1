// Real public offer facts. QA-only modes add explicit synthetic scenarios; never imported by production.
import source from "./source-solution.json";
import { buildB2BView } from "../../angelcare-marketplace/b2b-commerce-experience/model";
import { evaluatePublicExperienceTruth } from "../../angelcare-marketplace/public-experience-authority/truth-firewall";
import type { PublicExperience360 } from "../../angelcare-marketplace/public-experience-authority/types";
import type { AdaptiveExperienceData } from "../../angelcare-marketplace/category-native-experience/types";
import { CATEGORY_NATIVE_SCHEMA_BLUEPRINTS } from "../../angelcare-marketplace/category-native/registry";
import { CATEGORY_NATIVE_EXPERIENCE_DEFINITIONS } from "../../angelcare-marketplace/category-native-experience/registry";
import { schemaContract } from "../../angelcare-marketplace/atomic-dossier/contract";
import { B2B_SCHEMA_KEYS } from "../../angelcare-marketplace/atomic-offer-experience/b2b-intent";
export function fixture(locale: "fr" | "en" | "ar" = "fr", mode = "published") {
  const schemaKey = (B2B_SCHEMA_KEYS as readonly string[]).includes(mode)
      ? mode
      : "corporate-childcare-benefit",
    attrs = source.attributes as Record<string, unknown>,
    commercial = source.commercial_metadata as Record<string, unknown>,
    schema = structuredClone(
      CATEGORY_NATIVE_SCHEMA_BLUEPRINTS.find(
        (s) => s.schema_key === schemaKey,
      )!,
    );
  const extra: Record<string, unknown> =
    schemaKey === "custom-managed-solution"
      ? {
          solution_scope: ["multi_site"],
          required_components: ["services", "quality"],
          site_count: 1,
          beneficiary_volume: 500,
          objectives: ["QA published reference objective"],
          meeting_required: true,
        }
      : {};
  const values: Record<string, unknown> = {
    ...attrs,
    ...extra,
    ...commercial,
    name_fr: source.name_fr,
    short_description_fr: source.short_description_fr,
    description_fr: source.description_fr,
    pricing_mode: "quote_only",
    territory_codes: ["MA-04", "MA-06"],
  };
  const fields = Object.entries({
    ...attrs,
    ...extra,
    territory_codes: ["MA-04", "MA-06"],
  })
    .filter(([key]) => !["doctrine", "solution_key"].includes(key))
    .map(([key, value]) => ({
      key,
      label:
        schemaContract(schemaKey)?.fields[key]?.labels[locale] ||
        key.replaceAll("_", " "),
      value,
      formatted: "",
      section: "details",
    }));
  const media = [
    {
      id: "qa-editorial",
      key: "primary",
      type: "image",
      url: "/angelcare-marketplace/living-world-02/corporate-editorial-r4.jpg",
      alt: "QA visual fixture",
      sortOrder: 0,
    },
  ];
  const raw = {
    classification: {
      masterDomain: "b2b_institutional",
      schemaKey,
      locale,
      categoryKey: "corporates",
    },
    identity: {
      id: source.id,
      publicReference: source.public_reference,
      slug: source.slug,
      name: source.name_fr,
      shortDescription: source.short_description_fr,
      description: source.description_fr,
    },
    content: { fields },
    media,
    pricing: {
      amount: null,
      currency: "Dh",
      mode: "quote_only",
      label:
        locale === "fr"
          ? "Sur devis"
          : locale === "ar"
            ? "حسب عرض السعر"
            : "On quotation",
    },
    availability: { status: "available", availableQuantity: null },
    variants: { groups: [], items: [], count: 0 },
    trust: { claims: [] },
    reviews: { rating: null, count: null, source: null },
    relations: [],
    recommendations: [],
    actions: [{ actionId: "b2b.request", available: true }],
    domainExtension: {
      attributes: attrs,
      commercial,
      fulfillment: source.fulfillment_config,
      trust: source.trust_config,
    },
  } as unknown as PublicExperience360;
  const props =
    mode === "studio"
      ? {
          content: [
            { props: { b2bRole: "description", hidden: true } },
            {
              props: {
                b2bRole: "included",
                responsive: { mobileVisible: false },
              },
            },
          ],
          editorial: { version: 1, enabled: false },
        }
      : {};
  const view = buildB2BView(raw, evaluatePublicExperienceTruth(raw), props);
  const data = {
    locale,
    item: {
      id: view.id,
      slug: view.slug,
      public_reference: view.reference,
      item_key: view.reference,
      kind: "service",
      name: view.name,
      short_description: view.lead,
      description: view.description,
      category_key: "corporates",
      category_title: "Entreprises",
      price_mode: "quote_only",
      price_amount: null,
      currency_label: "Dh",
      metadata: {},
      experience_configuration: values,
      experience_schema_key: schemaKey,
      experience_schema_version: 1,
      media_url: media[0].url,
      trust_labels: [],
    },
    schema,
    definition: CATEGORY_NATIVE_EXPERIENCE_DEFINITIONS.find(
      (d) => d.schemaKey === schemaKey,
    ),
    fieldValues: schema.fields
      .filter((f) => f.public_visible)
      .map((field) => ({
        field,
        value: values[field.field_key] ?? null,
        formatted: "",
      })),
    fieldsBySection: {},
    variantGroups: [],
    variants: [],
    media,
    price: {
      mode: "quote_only",
      amount: null,
      currencyLabel: "Dh",
      label: view.price,
      source: "quote_required",
    },
    availability: {
      status: "configuration_required",
      authority: "manual_review",
      availableQuantity: null,
      startsAt: null,
      endsAt: null,
      reason: null,
    },
    trust: [],
    recommendations: [],
  } as unknown as AdaptiveExperienceData;
  if (mode === "missing") {
    view.media = [];
    view.groups = {};
    view.publicCopy = {};
    view.lead = "";
    view.description = "";
    view.proof = [];
    view.editorial.enabled = false;
    data.media = [];
    data.item.media_url = null;
  }
  if (mode === "blocked") view.enabled = false;
  return { view, data, raw };
}
