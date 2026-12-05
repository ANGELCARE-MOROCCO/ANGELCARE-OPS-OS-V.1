import type {
  CatalogLocale,
  DiscoveryItem,
  StorefrontExperience,
} from "../catalog-discovery/types";
import {
  PROFILES,
  type WorldProfile,
  type Words,
} from "../storefront-immersive/content";
import { storefrontPhoto } from "../storefront-immersive/editorial-media";
import { canonicalItems, text } from "../storefront-immersive/contract";
export const APPROVED_STOREFRONTS = [
  "development",
  "kits",
  "academy",
  "health-partners",
  "corporates",
  "partner-os",
  "quality-check",
  "professionals",
] as const;
export type ApprovedKey = (typeof APPROVED_STOREFRONTS)[number];
export const isApprovedStorefront = (value: string): value is ApprovedKey =>
  (APPROVED_STOREFRONTS as readonly string[]).includes(value);
export type Tone = "blue" | "pink" | "yellow" | "violet" | "coral";
export type Campaign = {
  key: string;
  title: Words;
  image: string;
  tone: Tone;
  destination?: string;
};
export type Module = {
  id: string;
  type:
    | "campaign"
    | "rail"
    | "pair"
    | "topics"
    | "audiences"
    | "story"
    | "method"
    | "compare"
    | "plans"
    | "plan-compare"
    | "modules"
    | "preview"
    | "prepare"
    | "privacy"
    | "related"
    | "catalogue"
    | "faq"
    | "request";
  title?: Words;
  campaign?: number;
  group?: string;
  other?: string;
};
export type Profile = {
  key: ApprovedKey;
  base: WorldProfile;
  title: Words;
  colours: [string, string, string];
  campaigns: Campaign[];
  modules: Module[];
};
export type LinkedInventory = Partial<
  Record<"kits" | "academy" | "development", StorefrontExperience>
>;
export function unique(items: readonly DiscoveryItem[]) {
  return [...new Map(items.map((i) => [i.id, i])).values()];
}
const schema = (i: DiscoveryItem) =>
  text(i.metadata.experience_schema_key) ||
  text((i.metadata.business as Record<string, unknown> | undefined)?.schema);
/** Rail targeting uses public native fields; editorial text never grants catalogue membership. */
export function selectInventory(
  experience: StorefrontExperience,
  linked: LinkedInventory,
  group: string,
): DiscoveryItem[] {
  const own = canonicalItems(experience),
    pool = group.startsWith("academy:")
      ? canonicalItems(
          linked.academy || {
            ...experience,
            items: [],
            featured: [],
            collections: [],
          },
        )
      : group.startsWith("kits:")
        ? canonicalItems(
            linked.kits || {
              ...experience,
              items: [],
              featured: [],
              collections: [],
            },
          )
        : group.startsWith("development:")
          ? canonicalItems(
              linked.development || {
                ...experience,
                items: [],
                featured: [],
                collections: [],
              },
            )
          : own;
  const topic = group.replace(/^(academy|kits|development):/, "");
  if (topic === "all") return unique(pool);
  if (topic === "primary")
    return pool.filter(
      (i) =>
        !["service", "training", "product", "kit"].includes(i.kind) ||
        schema(i) === "corporate-childcare-benefit" ||
        schema(i) === "health-adjacent-programme",
    );
  if (topic === "services")
    return pool.filter(
      (i) =>
        i.kind === "service" &&
        !["corporate-childcare-benefit", "health-adjacent-programme"].includes(
          schema(i),
        ),
    );
  if (topic === "montessori")
    return pool.filter(
      (i) =>
        schema(i) === "montessori-home-service" ||
        schema(i) === "montessori-development-kit" ||
        /montessori/i.test(i.category_key || ""),
    );
  const matcher: Record<string, RegExp> = {
    language:
      /langage|language|expression|communication|flashcard|pre.lecture|لغة|تعبير|تواصل/i,
    motor: /motric|motor|coordination|sensor|manipulat|حرك|حسي/i,
    animals: /animaux|animals?|حيوان/i,
    world:
      /continent|afri|austral|europe|savan|am[eé]rique|antarct|قارة|أفريق/i,
    count: /compter|math|quantit|nombre|count|number|منطق|عد|أعداد/i,
    fine: /poin[cç]|perfor|cahier|motric|fine.motor|دفتر|حرك/i,
    parents: /parent|famil|admission|accueil|مستقبل|والد|أسر/i,
    safety:
      /s[eé]cur|allerg|risque|confidential|limite|bruit|fatigue|safety|سلامة|خصوصية/i,
    team: /[eé]quipe|team|op[eé]ration|briefing|affectation|organisation|فريق|تنظيم/i,
    practice:
      /arts|sensor|conflit|atelier|langage|p[eé]dag|creativ|أنشطة|تربو/i,
  };
  const match = matcher[topic];
  if (!match) return [];
  return unique(
    pool.filter((i) =>
      match.test([i.name, i.category_key, i.category_title].join(" ")),
    ),
  );
}
export function illustration(key: ApprovedKey, name: string) {
  return storefrontPhoto(key, name);
}
export const sourceProfile = (key: ApprovedKey) => PROFILES[key];
export const localized = (value: Words, locale: CatalogLocale) => value[locale];
