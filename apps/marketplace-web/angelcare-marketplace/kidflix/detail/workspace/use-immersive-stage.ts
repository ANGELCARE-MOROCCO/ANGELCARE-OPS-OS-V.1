"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { Locale } from "../../catalogue";
import { presentFallbackStage } from "./fallback-stage";

const message = (l: Locale, en: string, fr: string, ar: string) =>
  l === "fr" ? fr : l === "ar" ? ar : en;

type LandscapeOrientation = ScreenOrientation & {
  lock?: (orientation: "landscape") => Promise<void>;
  unlock?: () => void;
};

/** R7 fullscreen controller: changes only the same DOM stage's presentation.
 * Never clones/portals the player or changes iframe.src / HTML package channels.
 * Native fullscreen is best effort, with a fixed-position fallback.
 */
export function useImmersiveStage(
  stage: RefObject<HTMLElement | null>,
  trigger: RefObject<HTMLElement | null>,
  locale: Locale,
) {
  const [active, setActive] = useState(false);
  const [landscape, setLandscape] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [notice, setNotice] = useState("");
  const locked = useRef(false);
  const activeRef = useRef(false);
  const fullscreenOwner = useRef(false);
  const triggerBefore = useRef<HTMLElement | null>(null);
  const savedScroll = useRef<{ x: number; y: number } | null>(null);
  const restoreFallback = useRef<(() => void) | null>(null);

  const unlock = useCallback(() => {
    if (!locked.current) return;
    try {
      (screen.orientation as LandscapeOrientation | undefined)?.unlock?.();
    } catch {
      // The browser can reject orientation unlock after native fullscreen exits.
    }
    locked.current = false;
  }, []);

  const close = useCallback(async () => {
    const el = stage.current;
    if (typeof document !== "undefined" &&
        el && document.fullscreenElement === el) {
      try {
        await document.exitFullscreen();
      } catch {
        setNotice(message(locale,
          "The browser could not exit fullscreen. Use the browser's exit control.",
          "Le navigateur n’a pas pu quitter le plein écran. Utilisez sa commande de sortie.",
          "تعذّر الخروج من ملء الشاشة. استخدم زر الخروج في المتصفح."));
        return;
      }
    }
    unlock();
    restoreFallback.current?.();
    restoreFallback.current = null;
    fullscreenOwner.current = false;
    activeRef.current = false;
    setActive(false);
    setLandscape(false);
    setFallback(false);
    setNotice("");
    const previous = savedScroll.current;
    savedScroll.current = null;
    const button = triggerBefore.current || trigger.current;
    requestAnimationFrame(() => {
      if (activeRef.current) return;
      if (previous) window.scrollTo(previous.x, previous.y);
      if (button?.isConnected) button.focus({ preventScroll: true });
    });
  }, [locale, stage, trigger, unlock]);

  const open = useCallback(async (requestLandscape: boolean) => {
    const el = stage.current;
    if (!el || activeRef.current) return;
    const currentFocus = document.activeElement;
    triggerBefore.current = currentFocus instanceof HTMLElement
      ? currentFocus : trigger.current;
    savedScroll.current = { x: window.scrollX, y: window.scrollY };
    activeRef.current = true;
    setNotice("");
    let native = false;
    try {
      if (typeof el.requestFullscreen === "function") {
        await el.requestFullscreen({ navigationUI: "hide" });
        native = document.fullscreenElement === el;
      }
    } catch {
      // Browser feature policy or iOS support may deny native fullscreen.
    }
    fullscreenOwner.current = native;
    if (!native) restoreFallback.current = presentFallbackStage(el);
    setFallback(!native);
    setActive(true);
    setLandscape(requestLandscape);
    if (requestLandscape) {
      if (native) {
        try {
          const orientation = screen.orientation as LandscapeOrientation | undefined;
          if (!orientation?.lock) throw new Error("ORIENTATION_UNAVAILABLE");
          await orientation.lock("landscape");
          locked.current = true;
        } catch {
          setNotice(message(locale,
            "Turn your device sideways for landscape viewing.",
            "Tournez votre appareil pour l’affichage paysage.",
            "أدر جهازك أفقياً لعرض الوضع الأفقي."));
        }
      } else {
        setNotice(message(locale,
          "Fullscreen is limited here. Rotate your device if needed.",
          "Le plein écran est limité ici. Tournez votre appareil si nécessaire.",
          "العرض الكامل محدود هنا. أدر جهازك عند الحاجة."));
      }
    }
    el.focus({ preventScroll: true });
  }, [locale, stage, trigger]);

  const toggle = useCallback(async (requestLandscape = false) => {
    if (activeRef.current) await close();
    else await open(requestLandscape);
  }, [close, open]);

  useEffect(() => {
    const changed = () => {
      if (!fullscreenOwner.current) return;
      if (document.fullscreenElement === stage.current) return;
      fullscreenOwner.current = false;
      unlock();
      activeRef.current = false;
      setActive(false);
      setLandscape(false);
      setFallback(false);
      setNotice("");
      const previous = savedScroll.current;
      savedScroll.current = null;
      const button = triggerBefore.current || trigger.current;
      requestAnimationFrame(() => {
        if (activeRef.current) return;
        if (previous) window.scrollTo(previous.x, previous.y);
        if (button?.isConnected) button.focus({ preventScroll: true });
      });
    };
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, [stage, trigger, unlock]);

  useEffect(() => {
    if (!active) return;
    const el = stage.current;
    if (!el) return;
    const original = document.body.style.overflow;
    const rootOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape" && fallback) {
        event.preventDefault();
        void close();
        return;
      }
      if (event.key !== "Tab") return;
      // Native/fallback focus confinement without remounting any player.
      const nodes = Array.from(el.querySelectorAll<HTMLElement>(
        'button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),iframe,[tabindex="0"]',
      )).filter((node) => node.getClientRects().length > 0);
      if (!nodes.length) {
        event.preventDefault();
        el.focus();
        return;
      }
      const first = nodes[0], last = nodes[nodes.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === el)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = original;
      document.documentElement.style.overflow = rootOverflow;
      document.removeEventListener("keydown", key);
    };
  }, [active, fallback, stage, close]);

  // Explicit unmount cleanup; do not steal fullscreen owned by unrelated players.
  useEffect(() => () => {
    if (typeof document === "undefined") return;
    if (fullscreenOwner.current && document.fullscreenElement === stage.current) {
      void document.exitFullscreen().catch(() => undefined);
    }
    unlock();
    restoreFallback.current?.();
    restoreFallback.current = null;
  }, [stage, unlock]);

  return { active, landscape, fallback, notice, open, close, toggle };
}
