import type { AcademyView, Fact, Locale } from "../model";
import { optionLabel } from "../copy";
export const L = (l: Locale, fr: string, en: string, ar: string) =>
  l === "fr" ? fr : l === "ar" ? ar : en;
export const plain = (s: string) => s.replace(/<[^>]*>/g, "").trim();
export function groupText(v: AcademyView) {
  if (v.group) return v.group;
  const source = [
    v.eligibility,
    v.description,
    ...v.details
      .filter((f) => /audience|participant|eligib/.test(f.key))
      .map((f) => f.value),
  ].join(" ");
  return (
    source.match(
      /\b\d{1,3}\s*(?:à|–|—|to|إلى|-)\s*\d{1,3}\s*(?:participants?|learners?|متدرب\S*)/i,
    )?.[0] || ""
  );
}
export function courseFacts(v: AcademyView) {
  return [
    {
      key: "mode",
      label: L(v.locale, "Format", "Format", "الصيغة"),
      value: optionLabel(v.mode, v.locale),
    },
    {
      key: "language",
      label: L(v.locale, "Langue", "Language", "اللغة"),
      value: optionLabel(v.language, v.locale),
    },
    {
      key: "duration",
      label: L(v.locale, "Durée", "Duration", "المدة"),
      value: v.duration,
    },
    {
      key: "group",
      label: L(v.locale, "Groupe", "Group", "المجموعة"),
      value: groupText(v),
    },
    {
      key: "level",
      label: L(v.locale, "Niveau", "Level", "المستوى"),
      value: optionLabel(v.level, v.locale),
    },
  ].filter((r) => r.value);
}
export function materialRows(v: AcademyView) {
  return v.included.map((f) => ({
    key: f.key,
    label: plain(f.label),
    value: plain(f.value),
  }));
}
export function certificationText(v: AcademyView) {
  if (v.credential)
    return [v.credential.type, v.credential.validity]
      .filter(Boolean)
      .join(" · ");
  const disabled = v.details.some(
    (f) => /^(certificate|certificate_enabled)$/.test(f.key) && f.raw === false,
  );
  return disabled
    ? L(
        v.locale,
        "Non prévue pour cette offre",
        "Not included in this offer",
        "غير مقررة لهذا العرض",
      )
    : L(
        v.locale,
        "Aucune certification publiée",
        "No certification published",
        "لا توجد شهادة منشورة",
      );
}
export function practicalRows(
  v: AcademyView,
): Array<{ key: string; label: string; value: string }> {
  const l = v.locale,
    rows = [
      ...v.faq.map((f) => ({ key: f.key, label: f.label, value: f.value })),
    ];
  const add = (key: string, label: string, value: string) => {
    if (value && !rows.some((r) => r.key === key))
      rows.push({ key, label, value });
  };
  add(
    "duration",
    L(
      l,
      "Peut-on adapter la durée ?",
      "Can the duration be adapted?",
      "هل يمكن تكييف المدة؟",
    ),
    v.duration,
  );
  add(
    "audience",
    L(
      l,
      "À qui s’adresse cette formation ?",
      "Who is this course for?",
      "لمن تناسب هذه الدورة؟",
    ),
    v.eligibility || v.audiences.join(" · "),
  );
  const schedule = v.preparation.find((f) =>
    /lead|planning|delivery/.test(f.key),
  );
  add(
    "planning",
    L(
      l,
      "Quand la session est-elle planifiée ?",
      "When is the session scheduled?",
      "متى يتم تحديد موعد الدورة؟",
    ),
    schedule?.value ||
      (!v.cohorts.length
        ? L(
            l,
            "Le lieu et le calendrier seront précisés avant confirmation.",
            "Location and schedule will be provided before confirmation.",
            "يُحدد المكان والجدول قبل التأكيد.",
          )
        : ""),
  );
  const after = v.details.find((f) =>
    /after_purchase|after_confirmation|handover/.test(f.key),
  );
  add(
    "after",
    L(
      l,
      "Et après la formation ?",
      "What happens after training?",
      "ماذا بعد الدورة؟",
    ),
    after?.value || "",
  );
  add(
    "certificate",
    L(
      l,
      "Un certificat est-il prévu ?",
      "Is a certificate included?",
      "هل تتضمن الدورة شهادة؟",
    ),
    certificationText(v),
  );
  return rows;
}
export function sourceStages(v: AcademyView) {
  const f = v.details.find((f) => /after_purchase/.test(f.key));
  return f?.value || "";
}
export function firstImage(v: AcademyView) {
  return (
    v.media.find(
      (m) =>
        (m.type === "image" || m.type.startsWith("image/")) &&
        !/editorial|presentation|help/.test(m.key),
    )?.url || null
  );
}
export function sectionTitle(v: AcademyView, role: string, fallback: string) {
  return v.sections.find((s) => s.role === role)?.title || fallback;
}
export function publicDetails(v: AcademyView) {
  return [...new Map(v.details.map((f) => [f.key, f])).values()];
}

export function heroImage(v: AcademyView) {
  const native = firstImage(v);
  if (native) return { url: native, editorial: false };
  const story = v.editorial.enabled
    ? v.editorial.stories.find(
        (s) => s.image && !s.hidden && s.role === "desire",
      )
    : null;
  return story ? { url: story.image, editorial: true } : null;
}
/** Five stages are shown only when the published handover and planning describe this chain. */
export function courseStages(v: AcademyView) {
  const l = v.locale,
    source = [sourceStages(v), ...v.preparation.map((f) => f.value)].join(" ");
  if (
    /cadrage/i.test(source) &&
    /planning|planification/i.test(source) &&
    /session sur site/i.test(source) &&
    /refresh.*e-learning/i.test(source)
  )
    return [
      {
        title: L(
          l,
          "Préparer votre demande",
          "Prepare your request",
          "تجهيز طلبكم",
        ),
        body: L(
          l,
          "Votre contexte et vos objectifs.",
          "Your context and goals.",
          "سياقكم وأهدافكم.",
        ),
      },
      {
        title: L(
          l,
          "Cadrer le besoin et le groupe",
          "Scope the need and group",
          "تحديد الحاجة والمجموعة",
        ),
        body: L(
          l,
          "Un périmètre adapté à votre équipe.",
          "Scope adapted to your team.",
          "نطاق يناسب فريقكم.",
        ),
      },
      {
        title: L(
          l,
          "Confirmer le devis et le planning",
          "Confirm quote and schedule",
          "تأكيد العرض والجدول",
        ),
        body: L(
          l,
          "Selon les modalités convenues.",
          "Under the agreed arrangements.",
          "وفق الشروط المتفق عليها.",
        ),
      },
      {
        title: L(
          l,
          "Session sur site et outils",
          "On-site session and resources",
          "دورة في الموقع وأدوات",
        ),
        body: L(
          l,
          "Formation, kit et supports annoncés.",
          "Training, kit and published resources.",
          "التدريب والحزمة والمواد المعلنة.",
        ),
      },
      {
        title: L(
          l,
          "Accès au refresh e-learning",
          "Refresh e-learning access",
          "الوصول للتعلم الإلكتروني",
        ),
        body: L(
          l,
          "Après la formation, selon cette offre.",
          "After training, under this offer.",
          "بعد التدريب وفق هذا العرض.",
        ),
      },
    ];
  return [];
}
