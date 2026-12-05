"use client";
import { usePathname } from "next/navigation";
import { isLocale } from "../jobkix/contracts";
import { resolveScreen } from "../jobkix/routes";
import { ReferenceLogoRails } from "./ReferenceLogoRails";
import type { RailLocale } from "./model";
const discoveryScreens = new Set([
  "P00",
  "P01",
  "P03",
  "P04",
  "P05",
  "P06",
  "P07",
  "P08",
  "P09",
  "P10",
  "P11",
  "P13",
  "P14",
  "P15",
  "P17",
  "P18",
]);
/** Native directories, category/geography worlds and commercial entry pages, never individual details or portals. */
export function jobkixLogoPage(
  pathname: string,
  locale: RailLocale,
): string | null {
  const m = pathname.match(/^\/jobkix\/([a-z]{2})(?:\/([^?#]*?))?\/?$/);
  if (!m || !isLocale(m[1]) || m[1] !== locale) return null;
  const path = m[2] || "",
    segments = path ? path.split("/") : [];
  if (segments.some((s) => !s)) return null;
  const route = resolveScreen(segments);
  return route &&
    route.screen.audience === "public" &&
    discoveryScreens.has(route.screen.id)
    ? route.screen.id
    : null;
}
export function JobKixLogoPlacement({ locale }: { locale: RailLocale }) {
  const page = jobkixLogoPage(usePathname(), locale);
  return page ? <ReferenceLogoRails locale={locale} page="jobkix" /> : null;
}
