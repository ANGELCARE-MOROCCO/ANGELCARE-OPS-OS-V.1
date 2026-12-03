import Link from "next/link";
import s from "./marketplace-entry.module.css";
type MarketplaceLocale = "en" | "fr" | "ar";
const entryCopy = {
  en: { label: "KidFlix · Free discoveries", badge: "FREE" },
  fr: { label: "KidFlix · Découvertes gratuites", badge: "GRATUIT" },
  ar: { label: "KidFlix · اكتشافات مجانية", badge: "مجاني" },
} as const;
/** Header callers pass the active Marketplace locale; legacy callers retain the English default. */
export function KidFlixMarketplaceEntry({
  placement = "header",
  locale = "en",
}: {
  placement?: "header" | "footer";
  locale?: MarketplaceLocale;
}) {
  return (
    <Link
      href={`/kidflix/${locale}`}
      className={placement === "footer" ? s.footer : s.header}
      aria-label={entryCopy[locale].label}
    >
      <img
        src="/kidflix/kidflix-official.png"
        width={76}
        height={31}
        alt="KidFlix"
      />
      <span>{entryCopy[locale].badge}</span>
    </Link>
  );
}
