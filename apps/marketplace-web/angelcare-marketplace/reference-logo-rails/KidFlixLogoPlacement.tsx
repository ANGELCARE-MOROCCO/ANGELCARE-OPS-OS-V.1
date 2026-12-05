"use client";
import { usePathname } from "next/navigation";
import { WORLDS } from "../kidflix/catalogue";
import { Artwork } from "../kidflix/imagery/Runtime";
import {
  ReferenceLogoRails,
  LocalLogoImage,
  type LogoImageProps,
} from "./ReferenceLogoRails";
import { referenceIdentitySlots } from "./imagery-slots";
import type { RailLocale } from "./model";
const families = new Set(WORLDS.map((w) => w.key)),
  slots = new Map(referenceIdentitySlots("shared").map((v) => [v.id, v]));
export function kidflixLogoPage(
  pathname: string,
  locale: RailLocale,
): string | null {
  const m = pathname.match(
    /^\/kidflix\/(fr|en|ar)(?:\/explore(?:\/([a-z0-9-]+))?)?\/?$/,
  );
  if (!m || m[1] !== locale) return null;
  return m[2] ? (families.has(m[2]) ? m[2] : null) : "home";
}
function KidFlixLogoImage({ slot, ...props }: LogoImageProps) {
  const descriptor = slot ? slots.get(slot) : undefined;
  return descriptor ? (
    <Artwork
      slot={slot}
      section={descriptor.section}
      label={descriptor.label}
      sequence={false}
      {...props}
    />
  ) : (
    <LocalLogoImage {...props} />
  );
}
export function KidFlixLogoPlacement({ locale }: { locale: RailLocale }) {
  const page = kidflixLogoPage(usePathname(), locale);
  return page ? (
    <ReferenceLogoRails
      locale={locale}
      page="shared"
      Image={KidFlixLogoImage}
    />
  ) : null;
}
