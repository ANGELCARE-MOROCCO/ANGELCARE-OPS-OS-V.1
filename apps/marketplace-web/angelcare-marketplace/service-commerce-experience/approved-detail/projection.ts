import type { Fact, Locale, ServiceView } from "../model";
import { formatPrice } from "../model";
import { isPresentationMedia } from "../../atomic-merchandising/model";
import { compactFacts, factText } from "../../atomic-dossier/facts";
import { schemaLabel } from "../../atomic-dossier/contract";
export const L = (l: Locale, fr: string, en: string, ar: string) =>
  l === "fr" ? fr : l === "ar" ? ar : en;
export function cleanText(value: string, l: Locale) {
  return value
    .replace(
      /\bcapability\s+[a-z][a-z0-9_-]*/gi,
      L(l, "compétences adaptées", "appropriate skills", "المهارات المناسبة"),
    )
    .replace(
      /\badvanced-childcare\b/gi,
      L(l, "garde avancée", "advanced childcare", "رعاية متقدمة"),
    );
}
export function rows(v: ServiceView, input: Fact[]) {
  return input.map((row) => ({
    ...row,
    label: cleanText(row.label, v.locale),
    value: cleanText(row.value, v.locale),
    raw: typeof row.raw === "boolean" ? row.raw : undefined,
  }));
}
export function allFacts(v: ServiceView) {
  const found = new Map<string, Fact>();
  for (const row of [
    ...v.facts,
    ...v.details,
    ...v.coverage,
    ...v.preparation,
    ...v.conditions,
  ])
    if (!found.has(row.key)) found.set(row.key, row);
  return [...found.values()];
}
/** Display-only durations: values from published fields or explicitly announced formats. Never creates a selectable variant. */
export function announcedFormats(v: ServiceView): string[] {
  const explicit = v.duration.values.filter((x) => !!x.trim());
  if (explicit.length) return [...new Set(explicit)];
  if (v.duration.min !== null) return [];
  const source = [
    v.lead,
    v.description,
    ...v.included.map((x) => x.label + " " + x.value),
  ].join("\n");
  const formats: string[] = [];
  for (const match of source.matchAll(/(?:formats?|صيغ)[^.!?\n]{0,130}/gi))
    for (const duration of match[0].matchAll(/\b(\d+(?:[.,]\d+)?)\s*h\b/gi))
      formats.push(duration[1].replace(",", ".") + " h");
  return [...new Set(formats)];
}
export function publishedFormatPrice(v: ServiceView, format: string, formatter:typeof formatPrice=formatPrice) {
  const normal = (s: unknown) =>
      String(s || "")
        .replace(/\s+/g, "")
        .toLowerCase(),
    plans = v.plans.filter(
      (p) =>
        p.price !== null &&
        Object.keys(p.configuration).length === 1 &&
        normal(p.configuration.duration) === normal(format),
    );
  if (!plans.length || new Set(plans.map((p) => p.price)).size !== 1)
    return null;
  return formatter({
    ...v,
    price: plans[0].price,
    priceMode: "fixed",
    priceLabel: plans[0].priceLabel,
  });
}
export function heroFacts(v: ServiceView) {
  const l = v.locale,
    facts = allFacts(v),
    output: Array<{ key: string; label: string; value: string }> = [];
  output.push({
    key: "type",
    label: L(l, "Type", "Type", "النوع"),
    value: schemaLabel(v.schemaKey, l),
  });
  const formats = announcedFormats(v);
  if (formats.length)
    output.push({
      key: "duration",
      label: L(l, "Formats annoncés", "Announced formats", "الصيغ المعلنة"),
      value: formats.join(" / "),
    });
  const lead = facts.find((x) => x.key === "minimum_lead_time_hours");
  if (lead)
    output.push({ key: lead.key, label: lead.label, value: factText(lead, l) });
  else {
    const source =
        v.preparation.find((x) => x.key === "fulfillment_lead_time")?.value ||
        "",
      match = source.match(
        /(?:préavis\s+minimum|minimum\s+(?:notice|lead time))\s*:?\s*(\d+(?:[.,]\d+)?)\s*(?:h|hours?)/i,
      );
    if (match)
      output.push({
        key: "lead_time",
        label: L(l, "Préavis minimum", "Minimum notice", "الحد الأدنى للإشعار"),
        value: match[1] + " h",
      });
  }
  const important = [
    v.description,
    v.lead,
    ...v.conditions.map((x) => x.value),
  ].join(" ");
  if (/non[ -]médical|non[ -]medical|غير\s+طبي/i.test(important))
    output.push({
      key: "non_medical",
      label: L(l, "Cadre", "Scope", "الإطار"),
      value: L(l, "Garde non médicale", "Non-medical care", "رعاية غير طبية"),
    });
  const extra = compactFacts(v.facts, l).filter(
    (row) =>
      !output.some((x) => x.key === row.key) &&
      !/minimum_duration|maximum_duration/.test(row.key),
  );
  return [
    ...output,
    ...extra.map((x) => ({ key: x.key, label: x.label, value: x.value })),
  ]
    .filter((x) => x.value)
    .slice(0, 8);
}
export function inclusionRows(v: ServiceView) {
  return rows(v, v.included);
}
export function routineLabels(v: ServiceView) {
  const source = [v.lead, v.description].join(" "),
    l = v.locale;
  return (
    [
      ["repas|meals?|الوجبات", "Repas", "Meals", "الوجبات"],
      [
        "jeux adaptés|adapted play|اللعب",
        "Jeux adaptés",
        "Adapted play",
        "اللعب المناسب",
      ],
      [
        "hygiène courante|daily hygiene|النظافة",
        "Hygiène courante",
        "Daily hygiene",
        "النظافة اليومية",
      ],
      ["transitions|الانتقالات", "Transitions", "Transitions", "الانتقالات"],
      [
        "temps calmes|quiet time|وقت هادئ",
        "Temps calmes",
        "Quiet time",
        "أوقات هادئة",
      ],
      ["coucher|bedtime|النوم", "Coucher", "Bedtime", "وقت النوم"],
    ] as const
  )
    .filter(([pattern]) => new RegExp(pattern, "i").test(source))
    .map(([, fr, en, ar]) => L(l, fr, en, ar));
}
export function briefGroups(v: ServiceView) {
  const l = v.locale,
    source = v.preparation
      .filter((x) => /preparation|brief/.test(x.key))
      .map((x) => x.value)
      .join(" ");
  const specs = [
    {
      title: L(
        l,
        "Lieu & organisation",
        "Location and organisation",
        "الموقع والتنظيم",
      ),
      items: [
        [
          "adresse|address|عنوان",
          "Adresse complète",
          "Full address",
          "العنوان الكامل",
        ],
        [
          "horaires|schedule|times|المواعيد",
          "Horaires souhaités",
          "Preferred times",
          "المواعيد المطلوبة",
        ],
        [
          "accès|access|الدخول",
          "Consignes d’accès",
          "Access instructions",
          "تعليمات الدخول",
        ],
        [
          "matériel|equipment|المعدات",
          "Matériel utile",
          "Useful equipment",
          "المعدات المفيدة",
        ],
      ],
    },
    {
      title: L(l, "Enfant & routines", "Child and routines", "الطفل والروتين"),
      items: [
        [
          "habitudes|routines|العادات",
          "Habitudes et routines",
          "Habits and routines",
          "العادات والروتين",
        ],
        [
          "allerg|sensibilit|sensitiv|حساسية",
          "Allergies ou sensibilités déclarées",
          "Declared allergies or sensitivities",
          "الحساسية أو الحساسيات المصرح بها",
        ],
      ],
    },
    {
      title: L(
        l,
        "Contacts & sécurité",
        "Contacts and safety",
        "التواصل والسلامة",
      ),
      items: [
        [
          "urgence|emergency|طوارئ",
          "Contact d’urgence",
          "Emergency contact",
          "جهة اتصال للطوارئ",
        ],
        [
          "personnes autorisées|authori[sz]ed|المصرح",
          "Personnes autorisées",
          "Authorised persons",
          "الأشخاص المصرح لهم",
        ],
      ],
    },
  ];
  return specs
    .map((g) => ({
      title: g.title,
      items: g.items
        .filter(([p]) => new RegExp(p, "i").test(source))
        .map(([, fr, en, ar]) => L(l, fr, en, ar)),
    }))
    .filter((g) => g.items.length);
}
export function processSteps(v: ServiceView) {
  const source = v.preparation.find(
    (x) => x.key === "fulfillment_customer_handover",
  )?.value;
  if (source?.includes("→"))
    return source
      .split("→")
      .map((x) => cleanText(x.trim(), v.locale))
      .filter(Boolean);
  return [
    L(v.locale, "Votre besoin", "Your needs", "احتياجاتك"),
    L(
      v.locale,
      "Vérification de la configuration",
      "Configuration check",
      "التحقق من الإعداد",
    ),
    L(
      v.locale,
      "Transmission de votre demande",
      "Request submission",
      "إرسال طلبك",
    ),
  ];
}
export function policyGroups(v: ServiceView) {
  return {
    scope: rows(
      v,
      v.conditions.filter(
        (x) => !/exclusion|cancellation|annulation/.test(x.key),
      ),
    ),
    exclusions: rows(
      v,
      v.conditions.filter((x) => /exclusion/.test(x.key)),
    ),
    cancellation: rows(
      v,
      v.conditions.filter((x) => /cancellation|annulation/.test(x.key)),
    ),
  };
}
export function practicalQuestions(v: ServiceView) {
  if (v.faq.length) return rows(v, v.faq);
  const l = v.locale,
    out = [];
  const prep = v.preparation.find((x) => x.key === "preparation"),
    policy = v.conditions.find((x) => /cancellation|annulation/.test(x.key));
  if (prep)
    out.push({
      key: "prepare",
      label: L(
        l,
        "Que préparer avant la prestation ?",
        "What should I prepare?",
        "ماذا أجهّز قبل الخدمة؟",
      ),
      value: cleanText(prep.value, l),
    });
  if (policy)
    out.push({
      key: "changes",
      label: L(
        l,
        "Quelles sont les conditions de modification et d’annulation ?",
        "What are the change and cancellation terms?",
        "ما شروط التعديل والإلغاء؟",
      ),
      value: cleanText(policy.value, l),
    });
  const delivery = v.preparation.find(
    (x) => x.key === "fulfillment_customer_handover",
  );
  if (delivery)
    out.push({
      key: "after",
      label: L(
        l,
        "Que se passe-t-il après confirmation ?",
        "What happens after confirmation?",
        "ماذا يحدث بعد التأكيد؟",
      ),
      value: cleanText(delivery.value, l),
    });
  return out;
}
export function criticalAssets(v: ServiceView) {
  const images = v.media.filter(
      (x) => x.type.startsWith("image") && !isPresentationMedia(x.key),
    ),
    primary = images.find((x) => x.key === "primary") || images[0];
  return primary ? [primary.url] : [];
}
