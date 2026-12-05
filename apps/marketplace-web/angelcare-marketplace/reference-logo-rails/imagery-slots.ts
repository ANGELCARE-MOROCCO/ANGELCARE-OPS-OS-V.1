import roster from "./roster.json";
import type { Descriptor } from "../marketplace-imagery/model";
const eligible = new Set([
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
]);
/** One static brand mark per identity; no invented wildcard registrations. */
export function referenceLogoSlots(page: string): Descriptor[] {
  if (!eligible.has(page)) return [];
  return referenceIdentitySlots(page);
}
export function referenceIdentitySlots(page: string): Descriptor[] {
  return (["partners", "customers"] as const).flatMap((group) =>
    roster[group].map((item) => ({
      id: `${page}.reference-rails.${group}.${item.id}`,
      section:
        group === "partners"
          ? "Rail · partenaires ciblés"
          : "Rail · clients et organisations ciblés",
      label: item.name,
      source: item.logo,
      sequence: false,
      owner: "editable" as const,
    })),
  );
}
export function resolveReferenceLogoSlot(
  page: string,
  id: string,
): Descriptor | undefined {
  if (!eligible.has(page) || !id.startsWith(page + ".reference-rails.")) return;
  return referenceLogoSlots(page).find((slot) => slot.id === id);
}
