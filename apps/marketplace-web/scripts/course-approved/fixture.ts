import { schemaContract } from "../../angelcare-marketplace/atomic-dossier/contract";
// Actual published course source captured in the design study. Synthetic additions are labelled QA.
import source from "./source-course.json";
import {
  buildAcademyView,
  type Locale,
} from "../../angelcare-marketplace/academy-commerce-experience/model";
import { evaluatePublicExperienceTruth } from "../../angelcare-marketplace/public-experience-authority/truth-firewall";
import type { PublicExperience360 } from "../../angelcare-marketplace/public-experience-authority/types";
import type { AdaptiveExperienceData } from "../../angelcare-marketplace/category-native-experience/types";
import { CATEGORY_NATIVE_SCHEMA_BLUEPRINTS } from "../../angelcare-marketplace/category-native/registry";
import { CATEGORY_NATIVE_EXPERIENCE_DEFINITIONS } from "../../angelcare-marketplace/category-native-experience/registry";
export function fixture(locale: Locale = "fr", mode = "published") {
  const schemaKey = [
    "academy-cohort",
    "certification-pathway",
    "parent-workshop",
    "institutional-training",
  ].includes(mode)
    ? mode
    : "academy-course";
  const attrs = source.attributes as Record<string, unknown>,
    commercial = source.commercial_metadata as Record<string, unknown>,
    values = {
      ...attrs,
      ...commercial,
      fulfillment_lead_time: source.fulfillment_config.lead_time,
      fulfillment_delivery_method: source.fulfillment_config.delivery_method,
      fulfillment_customer_handover:
        source.fulfillment_config.customer_handover,
    };
  const fields = Object.entries(values)
    .filter(([key]) => !Object.keys(commercial).includes(key))
    .filter(([k]) => !["keywords", "filter_tags", "doctrine"].includes(k))
    .map(([key, value]) => ({
      key,
      label:
        schemaContract(schemaKey)?.fields[key]?.labels[locale] ||
        (
          {
            fulfillment_lead_time: LLabel(
              locale,
              "Délai de mise en place",
              "Implementation lead time",
              "مهلة التنفيذ",
            ),
            fulfillment_delivery_method: LLabel(
              locale,
              "Mode de formation",
              "Training mode",
              "صيغة التدريب",
            ),
            fulfillment_customer_handover: LLabel(
              locale,
              "Après confirmation",
              "After confirmation",
              "بعد التأكيد",
            ),
          } as Record<string, string>
        )[key] ||
        key.replaceAll("_", " "),
      value,
      formatted: "",
      section: key === "learning_outcomes" ? "learning" : "details",
    }));
  const raw = {
    classification: {
      masterDomain: "academy_admission",
      schemaKey,
      locale,
      categoryKey: "academy",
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
    media: [],
    pricing: {
      amount: source.price_amount,
      currency: source.currency_label,
      mode: source.price_mode,
      label: "",
    },
    availability: { status: "available", availableQuantity: null },
    variants: { groups: [], items: [], count: 0 },
    trust: { claims: [] },
    reviews: { rating: null, count: null, source: null },
    relations: [],
    recommendations: [],
    actions: [{ actionId: "academy.enroll", available: true }],
    domainExtension: { attributes: attrs, commercial, academy: {} },
  } as unknown as PublicExperience360;
  if (mode === "structured")
    Object.assign(raw.domainExtension.academy as object, {
      modules: [
        {
          id: "qa-module",
          title: {
            fr: "QA — accueil",
            en: "QA — welcome",
            ar: "اختبار — الاستقبال",
          },
          published: true,
          lessons: [
            {
              id: "qa-lesson",
              title: "QA published lesson",
              type: "video",
              duration: "QA duration",
              previewEnabled: true,
              previewUrl: "/qa-video.mp4",
            },
            { id: "qa-private", title: "QA PRIVATE LESSON", status: "draft" },
          ],
        },
      ],
      cohorts: [
        {
          id: "11111111-2222-4333-8444-555555555555",
          name: "QA open session",
          status: "enrollment_open",
          startsAt: new Date(Date.now() + 86400000 * 2).toISOString(),
          endsAt: new Date(Date.now() + 86400000 * 3).toISOString(),
          capacity: 5,
          enrolledCount: 1,
        },
        {
          id: "22222222-2222-4333-8444-555555555555",
          name: "QA full session",
          status: "enrollment_open",
          capacity: 1,
          enrolledCount: 1,
        },
      ],
      trainers: [
        {
          id: "qa-trainer",
          displayName: "QA published trainer",
          published: true,
          bio: "QA public biography",
        },
        {
          id: "qa-private-trainer",
          displayName: "QA PRIVATE TRAINER",
          status: "draft",
        },
      ],
    });
  const view = buildAcademyView(raw, evaluatePublicExperienceTruth(raw));
  const schema = structuredClone(
    CATEGORY_NATIVE_SCHEMA_BLUEPRINTS.find((s) => s.schema_key === schemaKey)!,
  );
  const data = {
    locale,
    item: {
      id: view.id,
      slug: view.slug,
      public_reference: view.reference,
      item_key: view.reference,
      kind: "training",
      name: view.name,
      short_description: view.lead,
      description: view.description,
      category_key: "academy",
      category_title: "Academy",
      price_mode: view.priceMode,
      price_amount: view.price,
      currency_label: "MAD",
      metadata: {},
      experience_configuration: values,
      experience_schema_key: schemaKey,
      experience_schema_version: 1,
      media_url: null,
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
        value: values[field.field_key as keyof typeof values] ?? null,
        formatted: "",
      })),
    fieldsBySection: {},
    variantGroups: [],
    variants: [],
    media: [],
    price: {
      mode: view.priceMode,
      amount: view.price,
      currencyLabel: "MAD",
      label: formatPriceForFixture(view.price),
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
    view.details = [];
    view.facts = [];
    view.modules = [];
    view.outcomes = [];
    view.included = [];
    view.preparation = [];
    view.conditions = [];
    view.eligibility = "";
    view.audiences = [];
    view.duration = "";
    view.language = "";
    view.mode = "";
    view.description = "";
    view.lead = "";
    view.price = null;
    view.priceMode = "quote_only";
  }
  if (mode === "studio") {
    view.sections = view.sections.map((c) => ({
      ...c,
      hidden: c.role === "description",
      mobileVisible: c.role !== "included",
    }));
    view.editorial.enabled = false;
  }
  if (mode === "blocked") view.canEnroll = false;
  return { view, data, raw };
}
function formatPriceForFixture(price: number | null) {
  return price === null ? "" : `À partir de ${price} Dh`;
}

function LLabel(l: Locale, fr: string, en: string, ar: string) {
  return l === "fr" ? fr : l === "ar" ? ar : en;
}
