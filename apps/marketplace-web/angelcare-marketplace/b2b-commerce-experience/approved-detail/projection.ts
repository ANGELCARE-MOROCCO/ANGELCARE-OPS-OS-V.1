import type { B2BView } from "../model";
import type { Fact } from "../../product-commerce-experience/model";
import { optionText } from "../../atomic-dossier/contract";
export type Locale = "fr" | "en" | "ar";
export const L = (l: Locale, fr: string, en: string, ar: string) =>
  l === "fr" ? fr : l === "ar" ? ar : en;
const words: Record<string, readonly [string, string, string]> = {
  corporate: ["Entreprises", "Companies", "الشركات"],
  school: ["Écoles", "Schools", "المدارس"],
  creche: ["Crèches", "Nurseries", "الحضانات"],
  hotel: ["Hôtels", "Hotels", "الفنادق"],
  resort: ["Resorts", "Resorts", "المنتجعات"],
  clinic: ["Cliniques", "Clinics", "العيادات"],
  hospital: ["Hôpitaux", "Hospitals", "المستشفيات"],
  venue: ["Lieux événementiels", "Event venues", "فضاءات الفعاليات"],
  public_institution: [
    "Institutions publiques",
    "Public institutions",
    "المؤسسات العامة",
  ],
  association: ["Associations", "Associations", "الجمعيات"],
  other: ["Autres organisations", "Other organisations", "مؤسسات أخرى"],
  quarterly: ["Trimestrielle", "Quarterly", "ربع سنوية"],
  monthly: ["Mensuelle", "Monthly", "شهرية"],
  annual: ["Annuelle", "Annual", "سنوية"],
  yearly: ["Annuelle", "Annual", "سنوية"],
  tiered: ["Par paliers", "Tiered", "حسب الشرائح"],
  fixed: ["Fixe", "Fixed", "ثابت"],
  percentage: ["Proportionnelle", "Proportional", "نسبية"],
  sponsored_booking: [
    "Réservations financées",
    "Sponsored bookings",
    "حجوزات ممولة",
  ],
  subsidized_care: ["Garde subventionnée", "Subsidised care", "رعاية مدعومة"],
  emergency_allowance: [
    "Enveloppe urgence",
    "Emergency allowance",
    "مخصصات الطوارئ",
  ],
  holiday_programme: [
    "Programmes vacances",
    "Holiday programmes",
    "برامج العطل",
  ],
  event_childcare: [
    "Garde événementielle",
    "Event childcare",
    "رعاية أثناء الفعاليات",
  ],
  voucher_credit: ["Crédits / vouchers", "Credits / vouchers", "رصيد وقسائم"],
  budget: ["Budget", "Budget", "الميزانية"],
  carryover: ["Report d’usage", "Carryover", "ترحيل الاستخدام"],
  expansion: ["Extension", "Expansion", "التوسع"],
  service_volume: ["Volume de services", "Service volume", "حجم الخدمات"],
  special_events: ["Événements spécifiques", "Special events", "فعاليات خاصة"],
  medical_services: ["Actes médicaux", "Medical services", "الخدمات الطبية"],
  access: ["Accès", "Access", "الوصول"],
  privacy: ["Confidentialité", "Privacy", "الخصوصية"],
  geography: ["Couverture", "Coverage", "التغطية"],
  allocation: ["Allocation", "Allocation", "التخصيص"],
  governance: ["Gouvernance", "Governance", "الحوكمة"],
  beneficiary: ["Bénéficiaires", "Beneficiaries", "المستفيدون"],
  corporate_cap_per_site_or_cohort: [
    "Plafond défini par site / cohorte",
    "Cap defined by site / cohort",
    "سقف محدد حسب الموقع أو الفئة",
  ],
  not_automatic: [
    "Pas de report automatique",
    "No automatic carryover",
    "لا ترحيل تلقائي",
  ],
  separate_feasibility_gate: [
    "Extension après étude de faisabilité",
    "Expansion after feasibility review",
    "التوسع بعد دراسة الجدوى",
  ],
  negotiated_per_site_and_module: [
    "Volume négocié par site et module",
    "Volume agreed per site and module",
    "حجم متفق عليه حسب الموقع والوحدة",
  ],
  site_safety_and_permissions_required: [
    "Sécurité et autorisations du site requises",
    "Site safety and permissions required",
    "سلامة الموقع والتراخيص مطلوبة",
  ],
  excluded_unless_separate_qualified_partner_and_scope: [
    "Hors périmètre ; accord qualifié distinct requis",
    "Outside scope; separate qualified agreement required",
    "خارج النطاق؛ يلزم اتفاق مؤهل مستقل",
  ],
  dependent_age_and_parental_authorization_by_module: [
    "Selon l’âge et les autorisations parentales du module",
    "Subject to age and parental authorisation per module",
    "وفق العمر وموافقة الوالدين لكل وحدة",
  ],
  aggregate_HR_reporting_only: [
    "Reporting RH agrégé uniquement",
    "Aggregated HR reporting only",
    "تقارير موارد بشرية مجمعة فقط",
  ],
  only_approved_sites_and_provider_capacity: [
    "Sites approuvés et capacité locale vérifiée",
    "Approved sites and checked local capacity",
    "مواقع معتمدة وقدرة محلية متحقق منها",
  ],
  employer_selected_budget_and_eligibility_profiles: [
    "Budget et profils d’éligibilité définis avec l’employeur",
    "Budget and eligibility agreed with the employer",
    "ميزانية وأهلية محددتان مع المشغل",
  ],
  group_HR_policy_with_local_exceptions_review: [
    "Politique RH groupe avec adaptations locales étudiées",
    "Group HR policy with reviewed local adaptations",
    "سياسة موارد بشرية للمجموعة مع تعديلات محلية مدروسة",
  ],
  contractual_employee_cohorts_by_site: [
    "Populations salariées contractualisées par site",
    "Employee groups agreed per site",
    "فئات موظفين متفق عليها حسب الموقع",
  ],
  "home-childcare-one-time": [
    "Garde ponctuelle",
    "One-time childcare",
    "رعاية مؤقتة",
  ],
  "home-childcare-recurring": [
    "Garde récurrente",
    "Recurring childcare",
    "رعاية منتظمة",
  ],
  "emergency-last-minute-care": [
    "Garde d’urgence",
    "Emergency childcare",
    "رعاية طارئة",
  ],
  "events-group-childcare": [
    "Événements familiaux",
    "Family events",
    "فعاليات عائلية",
  ],
  "holiday-excursion-programme": [
    "Programmes vacances",
    "Holiday programmes",
    "برامج العطل",
  ],
  "montessori-home-service": ["Montessori", "Montessori", "مونتيسوري"],
  "learning-homework-support": [
    "Soutien aux apprentissages",
    "Learning support",
    "دعم التعلم",
  ],
  "non-medical-support-service": [
    "Accompagnement non médical",
    "Non-medical support",
    "مرافقة غير طبية",
  ],
  organization_type: [
    "Type d’organisation",
    "Organisation type",
    "نوع المؤسسة",
  ],
  site_minimum: [
    "Sites minimum publiés",
    "Published minimum sites",
    "الحد الأدنى المعلن للمواقع",
  ],
  site_maximum: [
    "Sites maximum publiés",
    "Published maximum sites",
    "الحد الأقصى المعلن للمواقع",
  ],
  employee_population: [
    "Population de référence publiée",
    "Published reference population",
    "الفئة المرجعية المعلنة",
  ],
  company_billing_cycle: [
    "Cycle de facturation publié",
    "Published billing cycle",
    "دورة الفوترة المعلنة",
  ],
  employer_contribution_type: [
    "Contribution employeur",
    "Employer contribution",
    "مساهمة المشغل",
  ],
  implementation_lead_time_days: [
    "Délai indicatif de mise en œuvre",
    "Indicative implementation lead time",
    "مهلة تنفيذ إرشادية",
  ],
  territory_codes: [
    "Territoires publiés",
    "Published territories",
    "المناطق المعلنة",
  ],
  covered_service_keys: [
    "Services à cadrer",
    "Services to scope",
    "خدمات لتحديد النطاق",
  ],
  benefit_models: ["Modèles de bénéfice", "Benefit models", "نماذج الاستفادة"],
  usage_limits: ["Limites d’usage", "Usage limits", "حدود الاستخدام"],
  employee_eligibility_rules: [
    "Règles d’éligibilité",
    "Eligibility rules",
    "قواعد الأهلية",
  ],
  privacy_boundary: [
    "Visibilité employeur",
    "Employer visibility",
    "اطلاع المشغل",
  ],
  quotation_required: ["Devis requis", "Quotation required", "عرض سعر مطلوب"],
  deliverables: ["Livrables", "Deliverables", "المخرجات"],
  inclusions: ["Ce qui est inclus", "What is included", "المشمول"],
  preparation: ["Préparer le projet", "Prepare the project", "تحضير المشروع"],
  exclusions: ["Hors périmètre", "Outside scope", "خارج النطاق"],
  cancellation_copy: [
    "Modification et annulation",
    "Changes and cancellation",
    "التعديل والإلغاء",
  ],
  after_purchase: ["Après acceptation", "After acceptance", "بعد القبول"],
  client_reporting: [
    "Suivi et reporting",
    "Follow-up and reporting",
    "المتابعة والتقارير",
  ],
  scope: ["Périmètre", "Scope", "النطاق"],
  deployment_model: [
    "Modèle de déploiement",
    "Deployment model",
    "نموذج التنفيذ",
  ],
  minimum_volume: [
    "Volume de référence publié",
    "Published reference volume",
    "الحجم المرجعي المعلن",
  ],
  meeting_required: [
    "Échange de cadrage requis",
    "Scoping discussion required",
    "مناقشة تحديد النطاق مطلوبة",
  ],
};
export function label(key: string, l: Locale, fallback = "") {
  const row = words[key];
  return row ? L(l, ...row) : fallback || key.replace(/[_-]/g, " ");
}
export function human(value: unknown, l: Locale, depth = 0): string {
  if (depth > 5 || value == null) return "";
  if (typeof value === "boolean")
    return L(
      l,
      value ? "Oui" : "Non",
      value ? "Yes" : "No",
      value ? "نعم" : "لا",
    );
  if (typeof value === "number")
    return new Intl.NumberFormat(l, { maximumFractionDigits: 2 }).format(value);
  if (typeof value === "string") {
    if (words[value]) return label(value, l);
    return optionText(value, l).replace(
      /\b(?:corporate_cap_per_site_or_cohort|not_automatic)\b/g,
      (k) => label(k, l),
    );
  }
  if (Array.isArray(value))
    return value
      .map((v) => human(v, l, depth + 1))
      .filter(Boolean)
      .join(" · ");
  if (typeof value === "object")
    return Object.entries(value)
      .map(([k, v]) => label(k, l) + ": " + human(v, l, depth + 1))
      .join(" · ");
  return "";
}
export const allFacts = (v: B2BView) => [
  ...new Map(
    Object.values(v.groups)
      .flat()
      .map((f) => [f.key, f]),
  ).values(),
];
export function field(v: B2BView, key: string): Fact | undefined {
  return allFacts(v).find((f) => f.key === key);
}
export function value(v: B2BView, key: string): unknown {
  return field(v, key)?.raw ?? field(v, key)?.value ?? v.publicCopy[key];
}
export function fact(v: B2BView, key: string): string {
  return human(value(v, key), v.locale);
}
export function rows(value: unknown, l: Locale) {
  if (Array.isArray(value))
    return value.map((v) => human(v, l)).filter(Boolean);
  if (typeof value === "string")
    return value
      .split(/[;؛\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  return value && typeof value === "object"
    ? Object.entries(value).map(([k, v]) => label(k, l) + ": " + human(v, l))
    : [];
}
export function offerModules(v: B2BView) {
  const raw =
    value(v, "covered_service_keys") ??
    value(v, "programme_modules") ??
    value(v, "included_modules") ??
    value(v, "required_components") ??
    value(v, "offer_modules");
  return Array.isArray(raw)
    ? raw.flatMap((r, i) => {
        if (typeof r === "string")
          return [{ key: r, title: label(r, v.locale), image: moduleImage(r) }];
        if (r && typeof r === "object") {
          const q = r as Record<string, unknown>,
            text = q.title ?? q.label ?? q.name;
          if (typeof text === "string")
            return [{ key: String(q.key ?? i), title: text, image: "" }];
        }
        return [];
      })
    : [];
}
export function moduleImage(key: string) {
  const map: Record<string, string> = {
    "home-childcare-one-time": "family",
    "home-childcare-recurring": "family",
    "emergency-last-minute-care": "urgent",
    "events-group-childcare": "family",
    "holiday-excursion-programme": "holidays",
    "montessori-home-service": "homework",
    "learning-homework-support": "homework",
    "non-medical-support-service": "newborn",
  };
  return map[key]
    ? "/angelcare-marketplace/storefront-imagery-r3/corporates/" +
        map[key] +
        ".webp"
    : "";
}
export function highlights(v: B2BView) {
  return rows(value(v, "highlights"), v.locale);
}
export function deliverables(v: B2BView) {
  return rows(value(v, "deliverables") ?? value(v, "inclusions"), v.locale);
}
export function leadTime(v: B2BView) {
  const full = fact(v, "fulfillment_lead_time");
  if (full) return full;
  const n = fact(v, "implementation_lead_time_days");
  return n
    ? n +
        " " +
        L(
          v.locale,
          "jours indicatifs · à recalibrer au cadrage",
          "indicative days · to be reviewed during scoping",
          "يوماً إرشادياً؛ تُراجع أثناء تحديد النطاق",
        )
    : "";
}
export function summaryFacts(v: B2BView) {
  return [
    "organization_type",
    "site_minimum",
    "employee_population",
    "territory_codes",
    "company_billing_cycle",
    "employer_contribution_type",
  ].flatMap((key) => {
    const text = fact(v, key);
    return text
      ? [
          {
            key,
            label: label(key, v.locale, field(v, key)?.label),
            value: text,
          },
        ]
      : [];
  });
}
export function sourceStages(v: B2BView) {
  const source =
    fact(v, "preparation") ||
    fact(v, "fulfillment_customer_handover") ||
    fact(v, "deployment_model");
  if (!source) return [];
  if (/\([1-9]\)/.test(source))
    return source
      .split(/\([1-9]\)\s*/)
      .slice(1)
      .map((s) => s.replace(/;\s*$/, "").trim())
      .filter(Boolean)
      .slice(0, 9);
  if (source.includes("→"))
    return source
      .split("→")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 9);
  return [source];
}
export function heroAsset(v: B2BView) {
  const native = v.media.find(
    (m) => m.type.startsWith("image") && !/help|editorial|context/.test(m.key),
  );
  if (native) return { url: native.url, editorial: false };
  const story = v.editorial.enabled
    ? v.editorial.stories.find((s) => s.role === "desire" && !s.hidden)
    : null;
  return story?.image ? { url: story.image, editorial: true } : null;
}
export function actionLabel(v: B2BView) {
  return {
    quote: L(
      v.locale,
      "Étudier mon projet",
      "Discuss my project",
      "دراسة مشروعي",
    ),
    plan: L(
      v.locale,
      "Étudier ce plan",
      "Discuss this plan",
      "دراسة هذه الخطة",
    ),
    assessment: L(
      v.locale,
      "Demander une évaluation",
      "Request an assessment",
      "طلب تقييم",
    ),
    diagnostic: L(
      v.locale,
      "Préparer mon diagnostic",
      "Prepare my diagnostic",
      "تحضير تشخيصي",
    ),
  }[v.action];
}
export function roleVisible(v: B2BView, role: string) {
  return !v.hidden.includes(role);
}
export function conditionRows(v: B2BView) {
  return [
    "exclusions",
    "cancellation_copy",
    "trust_guarantees",
    "trust_safety_information",
  ].flatMap((key) => {
    const text = fact(v, key);
    return text
      ? [
          {
            key,
            label: label(key, v.locale, field(v, key)?.label),
            value: text,
          },
        ]
      : [];
  });
}
export function questions(v: B2BView) {
  const l = v.locale;
  return [
    {
      key: "coverage",
      label: L(
        l,
        "Quelle couverture peut être étudiée ?",
        "What coverage can be considered?",
        "ما نطاق التغطية القابل للدراسة؟",
      ),
      value: [
        fact(v, "territory_codes"),
        L(
          l,
          "Couverture et capacité à confirmer pour chaque site.",
          "Coverage and capacity to be confirmed for each site.",
          "تُؤكد التغطية والقدرة لكل موقع.",
        ),
      ]
        .filter(Boolean)
        .join(" · "),
    },
    {
      key: "lead",
      label: L(
        l,
        "Quel délai pour préparer le déploiement ?",
        "When can deployment be prepared?",
        "متى يمكن تحضير التنفيذ؟",
      ),
      value: leadTime(v),
    },
    {
      key: "privacy",
      label: L(
        l,
        "Quelles informations reçoit l’organisation ?",
        "What information does the organisation receive?",
        "ما المعلومات التي تتلقاها المؤسسة؟",
      ),
      value: fact(v, "privacy_boundary") || fact(v, "client_reporting"),
    },
    {
      key: "scope",
      label: L(
        l,
        "Que prévoit le périmètre ?",
        "What is in scope?",
        "ما الذي يشمله النطاق؟",
      ),
      value: fact(v, "scope") || fact(v, "solution_scope"),
    },
    {
      key: "terms",
      label: L(
        l,
        "L’envoi de la demande vaut-il engagement ?",
        "Does sending a request create a commitment?",
        "هل يشكل إرسال الطلب التزاماً؟",
      ),
      value: L(
        l,
        "Le périmètre, le tarif et les conditions sont confirmés dans la proposition applicable.",
        "Scope, price and terms are confirmed in the applicable proposal.",
        "يُؤكد النطاق والسعر والشروط في العرض المطبق.",
      ),
    },
  ].filter((r) => r.value);
}
