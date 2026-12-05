// Published source facts captured during the service design study. Extra QA modes are synthetic and isolated.
import {
  buildServiceView,
  type Locale,
} from "../../angelcare-marketplace/service-commerce-experience/model";
import { evaluatePublicExperienceTruth } from "../../angelcare-marketplace/public-experience-authority/truth-firewall";
import type { PublicExperience360 } from "../../angelcare-marketplace/public-experience-authority/types";
const f = (
  key: string,
  label: string,
  value: unknown,
  section = "details",
) => ({ key, label, value, formatted: "", section });
export function fixture(locale: Locale = "fr", mode = "published") {
  const data = {
    classification: {
      masterDomain: "b2c_service_family",
      schemaKey: "home-childcare-one-time",
      locale,
      categoryKey: "home-services",
    },
    identity: {
      id: "5d661e08-c31b-4a2e-9edb-df0b83b8f40e",
      publicReference: "CAT-A882CC21F8",
      slug: "babysitting-avance-routine-complete-hs-ac-001",
      name:
        locale === "ar"
          ? "رعاية أطفال متقدمة - روتين كامل"
          : locale === "en"
            ? "Advanced babysitting - complete routine"
            : "Babysitting avancé – routine complète",
      shortDescription:
        "Garde premium couvrant repas, jeux adaptés, hygiène courante, transitions, temps calmes, coucher et compte-rendu de mission afin d’assurer une continuité rassurante pour l’enfant et les parents. Formats 8h, 12h ou 24h, par professionnel, sous réserve de capacité.",
      description:
        "Garde premium couvrant repas, jeux adaptés, hygiène courante, transitions, temps calmes, coucher et compte-rendu de mission afin d’assurer une continuité rassurante pour l’enfant et les parents. AngelCare structure la mission avec brief préalable, vérification du contexte, affectation selon capacité et compte-rendu de fin de mission. Service de garde non médical. Âges, fratrie, habitudes, allergies déclarées et routines doivent être communiqués avant l’affectation.",
    },
    content: { fields: [] },
    media: [
      {
        id: "qa-cover",
        key: "primary",
        type: "image",
        url: "/angelcare-marketplace/families-world-r2/care.jpg",
        alt: "QA · service image fixture",
        sortOrder: 0,
      },
    ],
    pricing: { amount: 400, currency: "Dh", mode: "starting_from", label: "" },
    availability: { status: "available", availableQuantity: null },
    variants: {
      groups: [],
      items: [{ id: "qa-source-variant", configuration: {}, status: "active" }],
      count: 1,
    },
    trust: { claims: [] },
    reviews: { rating: null, count: null, source: null },
    relations: [],
    recommendations: [],
    actions: [{ actionId: "booking.start", available: true }],
    domainExtension: {
      commercial: {
        promise:
          "Une mission babysitting avancé - routine complète structurée, rassurante et immédiatement compréhensible, avec trois formats de durée et un professionnel affecté selon le brief familial.",
        highlights:
          "3 formats 8h / 12h / 24h; prix clair par professionnel; brief familial structuré; affectation par capability advanced-childcare; compte-rendu de mission; cadre de sécurité explicite",
        inclusions:
          "Brief préalable; affectation d’un professionnel; présence sur la durée choisie; routines et activités prévues au brief; coordination avec le contact familial; suivi opérationnel; compte-rendu de fin de mission",
        preparation:
          "Adresse complète, horaires, personnes autorisées, contact d’urgence, habitudes/routines, allergies ou sensibilités déclarées, consignes d’accès et matériel utile doivent être renseignés avant confirmation.",
        eligibility:
          "Familles B2C avec enfant dans la tranche d’âge indiquée, dossier de brief complet, adresse exploitable et disponibilité confirmée d’un professionnel qualifié.",
        exclusions:
          "Transport payant, achats, frais de lieu, jours fériés, distance exceptionnelle, urgence hors conditions standard et demandes non prévues au brief ne sont pas inclus et peuvent faire l’objet d’une règle séparée.",
        cancellation_copy:
          "Annulation sans frais jusqu’à 24 h avant; 50% entre 24 h et 6 h; 100% à moins de 6 h, hors force majeure validée. Toute modification substantielle du brief doit être revalidée avant mission.",
        after_purchase:
          "Après confirmation, AngelCare vérifie le brief, valide le territoire et la capacité, affecte un professionnel compatible avec advanced-childcare, confirme les horaires et consignes, exécute la mission puis clôture par un compte-rendu et, si nécessaire, une remontée d’incident.",
      },
      fulfillment: {
        lead_time:
          "Préavis minimum 4 h; confirmation finale après matching prestataire et validation du brief.",
        delivery_method:
          "Intervention physique par un professionnel AngelCare au domicile / sortie familiale encadrée, selon le créneau confirmé.",
        customer_handover:
          "Brief famille → validation contexte → matching professionnel → confirmation mission → intervention → compte-rendu et clôture.",
      },
      trust: {
        guarantees:
          "Brief formalisé; professionnel affecté selon compétences et capacité; consignes familiales tracées; canal d’escalade opérationnel; compte-rendu de mission.",
        safety_information:
          "Service de garde non médical. Âges, fratrie, habitudes, allergies déclarées et routines doivent être communiqués avant l’affectation.",
      },
    },
    sourceAuthorities: [],
  } as unknown as PublicExperience360;
  if (mode === "recurring") {
    data.classification.schemaKey = "home-childcare-recurring";
    data.identity.name = "QA · Recurring service";
    data.content.fields = [
      f("available_days", "Jours", ["monday", "wednesday", "friday"]),
      f("recurrence_types", "Rythme", ["weekly", "monthly"]),
      f("duration_options", "Durée", ["2h", "4h"]),
      f("children_min", "Minimum enfants", 1),
      f("children_max", "Maximum enfants", 2),
      f("territory_codes", "Territoire", ["QA-ZONE"]),
      f("meal_support_enabled", "Assistance repas", true),
    ];
    data.variants.groups = [
      {
        key: "caregiver_language",
        label: "Langue",
        values: ["French", "English"],
        required: true,
      },
    ];
    data.variants.items = [
      {
        id: "qa-french",
        configuration: { caregiver_language: "French" },
        status: "active",
      },
      {
        id: "qa-english",
        configuration: { caregiver_language: "English" },
        status: "unavailable",
      },
    ];
  }
  if (mode === "range") {
    data.content.fields = [
      f("minimum_duration_hours", "Durée minimum", 2),
      f("maximum_duration_hours", "Durée maximum", 5),
    ];
  }
  if (mode === "missing") {
    data.content.fields = [];
    data.domainExtension = {};
    data.media = [];
    data.identity.description = null;
    data.identity.shortDescription = null;
    data.pricing.amount = null;
    data.availability.status = "unavailable";
    data.availability.availableQuantity = 0;
  }
  const view = buildServiceView(data, evaluatePublicExperienceTruth(data));
  if (mode === "studio") {
    view.slots.help = {
      id: "qa-help",
      key: "help",
      type: "image",
      url: "/angelcare-marketplace/families-world-r2/school.jpg",
      alt: "QA help",
    };
    view.slots.description = {
      id: "qa-studio-media",
      key: "description",
      type: "image",
      url: "/angelcare-marketplace/families-world-r2/school.jpg",
      alt: "QA · authored description media",
    };
    view.editorial.stories = view.editorial.stories.map((x) =>
      x.role === "desire"
        ? {
            ...x,
            image: "/angelcare-marketplace/families-world-r2/homework.jpg",
          }
        : x.role === "guidance"
          ? {
              ...x,
              image: "/angelcare-marketplace/families-world-r2/school.jpg",
            }
          : x,
    );
    view.sections = view.sections.map((x) =>
      x.role === "included" ? { ...x, title: "QA · Studio section title" } : x,
    );
  }
  if (mode === "hidden")
    view.sections = view.sections.map((s) => ({
      ...s,
      hidden: ["reviews", "plans", "preparation"].includes(s.role),
    }));
  if (mode === "responsive")
    view.sections = view.sections.map((s) => ({
      ...s,
      mobileVisible: s.role !== "conditions",
    }));
  if (mode === "plans") {
    view.plans = [
      {
        id: "qa-format",
        label: "QA · 4h published plan",
        description: "QA only",
        price: 220,
        priceLabel: "",
        features: ["QA · published feature"],
        configuration: { duration: "4h" },
        recommended: false,
      },
    ];
    view.duration = { values: ["2h", "4h"], min: null, max: null };
  }
  return view;
}
