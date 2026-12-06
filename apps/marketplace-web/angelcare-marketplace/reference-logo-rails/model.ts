import roster from "./roster.json";
export type RailLocale = "fr" | "en" | "ar" | "es" | "hi" | "tl" | "id";
export type LogoReference = {
  id: string;
  name: string;
  label: string;
  domain: string;
  website: string;
  status: "confirmed";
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
    label: "Réseau international · partenaires et clients",
    partners: "Partenaires privilégiés",
    customers: "Ils nous font confiance",
    network: "RÉSEAU INTERNATIONAL",
    organisations: "ENTREPRISES & INSTITUTIONS",
    notice: "Dernière révision 2026/2027",
  },
  en: {
    label: "International network · partners and clients",
    partners: "Preferred partners",
    customers: "They trust us",
    network: "INTERNATIONAL NETWORK",
    organisations: "BUSINESSES & INSTITUTIONS",
    notice: "Last revision 2026/2027",
  },
  ar: {
    label: "شبكة دولية · الشركاء والعملاء",
    partners: "شركاؤنا المميزون",
    customers: "يثقون بنا",
    network: "شبكة دولية",
    organisations: "شركات ومؤسسات",
    notice: "آخر مراجعة 2026/2027",
  },
  es: {
    label: "Red internacional · socios y clientes",
    partners: "Socios preferentes",
    customers: "Confían en nosotros",
    network: "RED INTERNACIONAL",
    organisations: "EMPRESAS E INSTITUCIONES",
    notice: "Última revisión 2026/2027",
  },
  hi: {
    label: "अंतरराष्ट्रीय नेटवर्क · भागीदार और ग्राहक",
    partners: "प्रमुख भागीदार",
    customers: "वे हम पर भरोसा करते हैं",
    network: "अंतरराष्ट्रीय नेटवर्क",
    organisations: "कंपनियाँ और संस्थाएँ",
    notice: "अंतिम संशोधन 2026/2027",
  },
  tl: {
    label: "Internasyonal na network · mga katuwang at kliyente",
    partners: "Mga piling katuwang",
    customers: "Nagtitiwala sila sa amin",
    network: "INTERNASYONAL NA NETWORK",
    organisations: "MGA NEGOSYO AT INSTITUSYON",
    notice: "Huling rebisyon 2026/2027",
  },
  id: {
    label: "Jaringan internasional · mitra dan klien",
    partners: "Mitra pilihan",
    customers: "Mereka mempercayai kami",
    network: "JARINGAN INTERNASIONAL",
    organisations: "BISNIS & INSTITUSI",
    notice: "Revisi terakhir 2026/2027",
  },
} as const;
