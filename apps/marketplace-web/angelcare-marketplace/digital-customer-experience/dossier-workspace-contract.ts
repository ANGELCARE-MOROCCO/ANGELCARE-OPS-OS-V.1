import type { Tri, Locale } from "./types";
export const DOSSIER_SECTIONS: readonly {
  group: Tri;
  items: readonly [string, Tri, string][];
}[] = [
  {
    group: ["Prepare", "Préparer", "إعداد"],
    items: [
      [
        "overview",
        [
          "Identity & classification",
          "Identité & classement",
          "الهوية والتصنيف",
        ],
        "Tag",
      ],
      [
        "source",
        ["Sources & imports", "Sources & imports", "المصادر والاستيراد"],
        "Import",
      ],
      [
        "content",
        [
          "Content & collections",
          "Contenu & collections",
          "المحتوى والمجموعات",
        ],
        "Layers",
      ],
      [
        "experience",
        ["Experience & tools", "Expérience & outils", "التجربة والأدوات"],
        "Monitor",
      ],
      ["design", ["Presentation", "Présentation", "العرض"], "LayoutTemplate"],
      [
        "journey",
        [
          "Journey & prerequisites",
          "Parcours & prérequis",
          "المسار والمتطلبات",
        ],
        "GitBranch",
      ],
    ],
  },
  {
    group: ["Coordinate", "Coordonner", "تنسيق"],
    items: [
      [
        "media",
        ["Languages & media", "Langues & médias", "اللغات والوسائط"],
        "Globe",
      ],
      [
        "actions",
        ["Actions & outputs", "Actions & sorties", "الإجراءات والمخرجات"],
        "ArrowUpRight",
      ],
      [
        "access",
        ["Access & policies", "Accès & politiques", "الوصول والسياسات"],
        "ShieldCheck",
      ],
      [
        "connections",
        ["Connected dossiers", "Dossiers liés", "الملفات المرتبطة"],
        "Link",
      ],
      [
        "team",
        ["Team & review", "Équipe & revue", "الفريق والمراجعة"],
        "Users",
      ],
    ],
  },
  {
    group: ["Distribute", "Diffuser", "نشر"],
    items: [
      [
        "verification",
        ["Verification", "Vérification", "التحقق"],
        "CircleCheck",
      ],
      ["delivery", ["Publication", "Publication", "النشر"], "Send"],
      [
        "validation",
        ["Policy validation", "Validation de politique", "فحص السياسة"],
        "ClipboardCheck",
      ],
      [
        "history",
        ["Versions & recovery", "Versions & récupération", "النسخ والاستعادة"],
        "History",
      ],
    ],
  },
];
export function dossierSection(key: string) {
  return DOSSIER_SECTIONS.flatMap((g) => g.items).find((i) => i[0] === key);
}
export const EDITION_LANGUAGES: readonly Locale[] = ["fr", "en", "ar"];
export function selectedEditionLanguages(value: unknown): Locale[] {
  if (
    !Array.isArray(value) ||
    !value.length ||
    value.length > 3 ||
    new Set(value).size !== value.length ||
    value.some((v) => !EDITION_LANGUAGES.includes(v))
  )
    throw Error("SELECT_DISTINCT_EDITION_LANGUAGES");
  return EDITION_LANGUAGES.filter((l) => value.includes(l));
}
