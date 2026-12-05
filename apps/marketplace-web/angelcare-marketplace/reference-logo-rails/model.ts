import roster from "./roster.json";
export type RailLocale = "fr" | "en" | "ar" | "es" | "hi" | "tl" | "id";
export type LogoReference = {
  id: string;
  name: string;
  label: string;
  domain: string;
  website: string;
  status: "prospect";
  logo: string;
};
/** Display order mixes continents immediately; the approved rosters remain complete and unchanged. */
function interleave(
  items: LogoReference[],
  priority: string[],
): LogoReference[] {
  const rank = new Map(priority.map((id, index) => [id, index]));
  return [...items].sort(
    (a, b) =>
      (rank.get(a.id) ?? priority.length) - (rank.get(b.id) ?? priority.length),
  );
}
export const PARTNER_PROSPECTS = interleave(
  roster.partners as LogoReference[],
  [
    "uber",
    "indrive",
    "ami",
    "qnb",
    "hsbc",
    "samsung",
    "dubai-cares",
    "microsoft",
    "sony",
    "unicef",
    "education-above-all",
    "google",
    "toyota",
    "lego-foundation",
    "mastercard",
    "alibaba",
    "cisco",
    "aga-khan",
    "hilton-foundation",
    "salesforce",
  ],
);
export const CUSTOMER_PROSPECTS = interleave(
  roster.customers as LogoReference[],
  [
    "lvmh",
    "shangrila",
    "jumeirah",
    "amazon",
    "babilou",
    "peninsula",
    "qatar-airways",
    "jpmorgan",
    "etonhouse",
    "accor",
    "gems",
    "amex",
    "global-schools",
    "emirates",
    "hca",
    "banyan",
    "rotana",
    "kido",
  ],
);
export const RAIL_PAGES = [
  "home",
  "families",
  "home-services",
  "development",
  "kits",
  "academy",
  "establishments",
  "hospitality",
  "health-partners",
  "corporates",
  "partner-os",
  "quality-check",
  "professionals",
] as const;
/** Exact public root routes only: never account, detail, checkout, admin or nested worlds. */
export function railPage(pathname: string, locale: RailLocale): string | null {
  const m = pathname.match(
    /^\/angelcare-marketplace\/(fr|en|ar)(?:\/([a-z-]+))?\/?$/,
  );
  if (!m || m[1] !== locale) return null;
  const page = !m[2] || m[2] === "accueil" ? "home" : m[2];
  return (RAIL_PAGES as readonly string[]).includes(page) ? page : null;
}
export function railSlot(
  page: string,
  group: "partners" | "customers",
  id: string,
) {
  return `${page}.reference-rails.${group}.${id}`;
}
export const railDuration = (count: number, cellWidth = 184) =>
  (count * cellWidth) / 18;
export const RAIL_COPY = {
  fr: {
    label: "Réseau international · sélection de prospection",
    partners: "Partenaires ciblés",
    customers: "Clients & organisations ciblés",
    network: "RÉSEAU INTERNATIONAL",
    organisations: "ENTREPRISES & INSTITUTIONS",
    notice:
      "Sélection de prospection · ces organisations ne sont pas présentées comme des partenaires ou clients existants.",
  },
  en: {
    label: "International network · prospect shortlist",
    partners: "Partner prospects",
    customers: "Client & organisation prospects",
    network: "INTERNATIONAL NETWORK",
    organisations: "BUSINESSES & INSTITUTIONS",
    notice:
      "Prospect shortlist · these organisations are not presented as existing partners or clients.",
  },
  ar: {
    label: "شبكة دولية · قائمة جهات مستهدفة",
    partners: "شركاء محتملون",
    customers: "عملاء ومؤسسات محتملة",
    network: "شبكة دولية",
    organisations: "شركات ومؤسسات",
    notice:
      "قائمة جهات مستهدفة · لا تُعرض هذه المؤسسات باعتبارها شركاء أو عملاء حاليين.",
  },
  es: {
    label: "Red internacional · selección de prospectos",
    partners: "Posibles socios",
    customers: "Clientes y organizaciones potenciales",
    network: "RED INTERNACIONAL",
    organisations: "EMPRESAS E INSTITUCIONES",
    notice:
      "Selección de prospección · estas organizaciones no se presentan como socios ni clientes actuales.",
  },
  hi: {
    label: "अंतरराष्ट्रीय नेटवर्क · संभावित संपर्क सूची",
    partners: "संभावित भागीदार",
    customers: "संभावित ग्राहक व संस्थाएँ",
    network: "अंतरराष्ट्रीय नेटवर्क",
    organisations: "कंपनियाँ और संस्थाएँ",
    notice:
      "संभावित संपर्कों की सूची · ये संस्थाएँ मौजूदा भागीदार या ग्राहक के रूप में प्रस्तुत नहीं हैं।",
  },
  tl: {
    label: "Internasyonal na network · mga potensyal na ugnayan",
    partners: "Mga potensyal na katuwang",
    customers: "Mga potensyal na kliyente at organisasyon",
    network: "INTERNASYONAL NA NETWORK",
    organisations: "MGA NEGOSYO AT INSTITUSYON",
    notice:
      "Listahan ng mga potensyal na ugnayan · hindi ipinapakitang kasalukuyang katuwang o kliyente ang mga organisasyong ito.",
  },
  id: {
    label: "Jaringan internasional · daftar prospek",
    partners: "Calon mitra",
    customers: "Calon klien & organisasi",
    network: "JARINGAN INTERNASIONAL",
    organisations: "BISNIS & INSTITUSI",
    notice:
      "Daftar prospek · organisasi ini tidak ditampilkan sebagai mitra atau klien yang sudah ada.",
  },
} as const;
