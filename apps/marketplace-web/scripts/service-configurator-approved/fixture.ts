// Published service facts are reused from the detail audit. Additional modes are explicitly synthetic QA.
import { fixture as serviceFixture } from "../service-detail-approved/fixture";
import { CATEGORY_NATIVE_SCHEMA_BLUEPRINTS } from "../../angelcare-marketplace/category-native/registry";
import { CATEGORY_NATIVE_EXPERIENCE_DEFINITIONS } from "../../angelcare-marketplace/category-native-experience/registry";
import type { AdaptiveExperienceData } from "../../angelcare-marketplace/category-native-experience/types";
export function fixture(locale: "fr" | "en" | "ar" = "fr", mode = "published") {
  const view = serviceFixture(
    locale,
    mode === "recurring"
      ? "recurring"
      : mode === "studio"
        ? "studio"
        : "published",
  );
  const schema = structuredClone(
    CATEGORY_NATIVE_SCHEMA_BLUEPRINTS.find(
      (s) =>
        s.schema_key ===
        (mode === "nonmedical"
          ? "non-medical-support-service"
          : view.schemaKey),
    )!,
  );
  view.schemaKey = schema.schema_key;
  const source: Record<string, unknown> = Object.fromEntries(
    [
      ...view.facts,
      ...view.details,
      ...view.preparation,
      ...view.conditions,
      ...view.included,
    ].map((f) => [f.key, f.raw]),
  );
  Object.assign(source, {
    service_key: view.reference,
    name_fr: view.name,
    short_description_fr: view.lead,
    description_fr: view.description,
    price_mode: view.priceMode,
    price_amount: view.price,
  });
  if (mode === "recurring")
    Object.assign(source, {
      available_days: ["monday", "wednesday"],
      recurrence_types: ["weekly", "monthly"],
      activity_options: ["reading"],
      caregiver_language_options: ["fr", "ar"],
      meal_support_enabled: true,
    });
  const variants =
    mode === "recurring"
      ? [
          {
            id: "qa-french",
            key: "qa-french",
            name: "QA French",
            configuration: { caregiver_language: "fr" },
            status: "active",
            priceDelta: null,
            sortOrder: 0,
          },
          {
            id: "qa-other",
            key: "qa-other",
            name: "QA other",
            configuration: { caregiver_language: "en" },
            status: "unavailable",
            priceDelta: null,
            sortOrder: 1,
          },
        ]
      : [];
  if (mode === "recurring")
    schema.variant_groups = [
      {
        group_key: "caregiver_language",
        label_fr: "Langue",
        label_en: "Language",
        label_ar: "اللغة",
        values: ["fr", "en"],
        selection_type: "single",
        required: true,
        affects_media: false,
        affects_price: false,
        affects_availability: true,
        sort_order: 0,
      },
    ];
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
      category_key: "home-services",
      category_title:
        locale === "fr"
          ? "Garde d’enfants à domicile · ponctuelle"
          : locale === "en"
            ? "One-time home childcare"
            : "رعاية الأطفال المنزلية لمرة واحدة",
      price_mode: view.priceMode,
      price_amount: view.price,
      currency_label: "Dh",
      metadata: {},
      experience_configuration: source,
      experience_schema_key: schema.schema_key,
      experience_schema_version: 1,
      media_url: view.media[0]?.url || null,
      trust_labels: [],
    },
    schema,
    definition: CATEGORY_NATIVE_EXPERIENCE_DEFINITIONS.find(
      (d) => d.schemaKey === schema.schema_key,
    ),
    fieldValues: schema.fields
      .filter((f) => f.public_visible)
      .map((field) => ({
        field,
        value: source[field.field_key] ?? null,
        formatted: "",
      })),
    fieldsBySection: {},
    variantGroups: schema.variant_groups,
    variants,
    media: view.media,
    price: {
      mode: view.priceMode,
      amount: view.price,
      currencyLabel: "Dh",
      label: "",
      source: "catalog",
    },
    availability: {
      status: "available",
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
    view.preparation = [];
    view.conditions = [];
    view.included = [];
    view.facts = [];
    view.faq = [];
    view.details = [];
    view.description = "";
    view.lead = "";
    view.price = null;
    view.priceMode = "quote_only";
    data.media = [];
    data.price.amount = null;
    data.item.media_url = null;
  }
  if (mode === "recurring")
    data.variantGroups = data.variantGroups.map((g) => ({
      ...g,
      values: ["fr"],
    }));
  return { data, view };
}
