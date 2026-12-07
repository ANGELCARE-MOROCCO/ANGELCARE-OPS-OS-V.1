import type { ReactNode } from "react";
import type { Locale } from "./model";
import {
  CustomerPortalNavigation,
  PortalSubnavigation,
} from "../components/CustomerPortalNavigation";
import { CustomerPortalSignOut } from "../components/CustomerPortalSignOut";
import { PortalLocale } from "./PortalLocale";
import { PortalMedia } from "./PortalMedia";
import s from "./portal.module.css";
export function PortalFrame({
  children,
  locale,
}: {
  children: ReactNode;
  locale: Locale;
}) {
  return (
    <div
      className={s.frame}
      data-ac-customer-portal="approved-r1"
      lang={locale}
      dir={locale === "ar" ? "rtl" : "ltr"}
    >
      <CustomerPortalNavigation locale={locale} />
      <div className={s.content}>
        <CustomerPortalSignOut locale={locale} mobile />
        <PortalSubnavigation locale={locale} />
        <PortalLocale locale={locale}>
          <PortalMedia>{children}</PortalMedia>
        </PortalLocale>
      </div>
    </div>
  );
}
