import type { CategoryNativeSession } from "../../category-native-experience/types";
import type {
  Locale,
  ServiceView,
} from "../../service-commerce-experience/model";
import {
  formatPrice,
  publicUrl,
} from "../../service-commerce-experience/model";
import { isPresentationMedia } from "../../atomic-merchandising/model";

export const L = (l: Locale, fr: string, en: string, ar: string) =>
  l === "fr" ? fr : l === "ar" ? ar : en;
/** A fresh server response is required, including for manually reviewed / quoted requests. */
export function verificationCurrent(
  session: CategoryNativeSession | null,
  now = Date.now(),
): boolean {
  const p = session?.priceSnapshot,
    expires = session?.conversionSession?.expires_at;
  return Boolean(
    session?.status === "ready_for_review" &&
      session.validation.valid &&
      session.availability &&
      session.availability.status !== "unavailable" &&
      p &&
      ["valid", "quote_required"].includes(p.status) &&
      Number.isFinite(Date.parse(p.valid_until)) &&
      Date.parse(p.valid_until) > now &&
      expires &&
      Number.isFinite(Date.parse(expires)) &&
      Date.parse(expires) > now,
  );
}
export function checkedAmount(
  session: CategoryNativeSession | null,
  verified: boolean,
  locale: Locale,
): string {
  const p = session?.priceSnapshot;
  if (
    !verified ||
    !p ||
    [
      "starting_from",
      "hourly",
      "per_hour",
      "daily",
      "per_day",
      "quote_only",
    ].includes(p.pricing_model) ||
    (p.evidence?.catalogPriceMode === "starting_from" &&
      p.pricing_source === "catalog_fallback") ||
    p.status !== "valid" ||
    p.pricing_source === "quote_required" ||
    p.grand_total === null ||
    !Number.isFinite(p.grand_total)
  )
    return "—";
  return formatPrice({
    price: p.grand_total,
    priceMode: "fixed",
    priceLabel: "",
    currency: p.currency_label,
    locale,
  });
}
export function availabilityText(
  session: CategoryNativeSession | null,
  verified: boolean,
  l: Locale,
): string {
  if (session?.availability?.status === "unavailable")
    return L(l, "Indisponible", "Unavailable", "غير متوفر");
  if (!verified) return L(l, "Non vérifiée", "Not checked", "لم يُتحقق منه");
  if (
    session?.availability?.authority === "manual_review" ||
    session?.availability?.status === "configuration_required"
  )
    return L(
      l,
      "Validation opérationnelle requise",
      "Operational review required",
      "يلزم التحقق التشغيلي",
    );
  if (session?.availability?.status === "hold_required")
    return L(
      l,
      "Réservation du créneau à confirmer",
      "Time-slot hold to confirm",
      "تأكيد حجز الموعد مطلوب",
    );
  return L(
    l,
    "Vérifiée · confirmation à suivre",
    "Checked · confirmation to follow",
    "تم التحقق · التأكيد لاحقاً",
  );
}
export function requestMedia(v: ServiceView) {
  const images = v.media.filter(
    (m) =>
      m.type.startsWith("image") &&
      !isPresentationMedia(m.key) &&
      publicUrl(m.url),
  );
  return images.find((m) => m.key === "primary") || images[0] || null;
}
export function serviceHeadline(v: ServiceView) {
  return /childcare|care|pickup/.test(v.schemaKey)
    ? L(
        v.locale,
        "Votre garde. Votre contexte. Une demande claire.",
        "Your care. Your context. One clear request.",
        "رعايتكم. ظروفكم. طلب واضح.",
      )
    : L(
        v.locale,
        "Votre accompagnement. Votre contexte. Une demande claire.",
        "Your support. Your context. One clear request.",
        "مرافقتكم. ظروفكم. طلب واضح.",
      );
}
/** Structured ribbon only when the entire published three-window rule is recognised. */
export function cancellationWindows(v: ServiceView) {
  const source =
    v.conditions.find((f) => /cancellation|annulation/.test(f.key))?.value ||
    "";
  const match = source.match(
    /sans frais jusqu[’']à\s*(\d+)\s*h[^;]*;\s*(\d+)\s*%\s*entre\s*(\d+)\s*h\s*et\s*(\d+)\s*h\s*;\s*(\d+)\s*%\s*à moins de\s*(\d+)\s*h/i,
  );
  if (!match || match[1] !== match[3] || match[4] !== match[6]) return [];
  const [, freeHours, midPercent, , lateHours, latePercent] = match,
    l = v.locale;
  return [
    {
      key: "free",
      label: L(
        l,
        `Jusqu’à ${freeHours} h avant · sans frais`,
        `Until ${freeHours} h before · no charge`,
        `حتى ${freeHours} ساعة قبل الموعد · دون رسوم`,
      ),
    },
    {
      key: "middle",
      label: L(
        l,
        `Entre ${freeHours} h et ${lateHours} h · ${midPercent} %`,
        `Between ${freeHours} h and ${lateHours} h · ${midPercent}%`,
        `بين ${freeHours} و${lateHours} ساعات · ${midPercent}%`,
      ),
    },
    {
      key: "late",
      label: L(
        l,
        `À moins de ${lateHours} h · ${latePercent} %`,
        `Less than ${lateHours} h · ${latePercent}%`,
        `أقل من ${lateHours} ساعات · ${latePercent}%`,
      ),
    },
  ];
}
