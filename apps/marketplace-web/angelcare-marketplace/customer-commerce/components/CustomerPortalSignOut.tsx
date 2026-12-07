"use client";
import { useRef, useState } from "react";
import { LogOut } from "lucide-react";
import { L, type Locale } from "../approved-portal/model";
import s from "../approved-portal/portal.module.css";

export function CustomerPortalSignOut({ locale, mobile = false }: { locale: Locale; mobile?: boolean }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const locked = useRef(false);
  async function signOut() {
    if (locked.current) return;
    locked.current = true;
    setPending(true);
    setError(false);
    try {
      const response = await fetch("/api/angelcare-marketplace/customer/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        redirect: "error",
      });
      const result = await response.json();
      if (!response.ok || result?.data?.loggedOut !== true) throw new Error("CUSTOMER_LOGOUT_FAILED");
      window.location.replace(`/angelcare-marketplace/${locale}/auth/login`);
    } catch {
      setError(true);
      locked.current = false;
      setPending(false);
    }
  }
  return (
    <div className={mobile ? s.mobileSignOut : s.desktopSignOut}>
      <button className={s.signOutButton} type="button" disabled={pending} aria-busy={pending} onClick={signOut}>
        <LogOut size={17} aria-hidden="true" />
        <span>{pending ? L(locale, "Déconnexion…", "Signing out…", "جارٍ تسجيل الخروج…") : L(locale, "Se déconnecter", "Sign out", "تسجيل الخروج")}</span>
      </button>
      {error ? <p role="alert" className={s.signOutError}>{L(locale, "Déconnexion impossible. Réessayez.", "Unable to sign out. Please try again.", "تعذّر تسجيل الخروج. يُرجى المحاولة مجدداً.")}</p> : null}
    </div>
  );
}
