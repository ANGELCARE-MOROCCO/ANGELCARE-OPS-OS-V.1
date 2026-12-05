"use client";
import {
  createContext,
  useContext,
  type ReactNode,
  type InputHTMLAttributes,
} from "react";
import type { Locale } from "./model";
import copy from "./family-copy.json";
const Context = createContext<Locale>("fr");
export function PortalLocale({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  return <Context.Provider value={locale}>{children}</Context.Provider>;
}
export function familyWord(source: string, locale: Locale) {
  if (locale === "fr") return source;
  const map = copy as Record<string, { en: string; ar: string }>,
    key = source.replace(/\s+/g, " ").trim(),
    translation = map[key]?.[locale];
  if (translation) return translation;
  for (const prefix of [
    "Profil créé ·",
    "Diagnostic transmis ·",
    "Demande transmise ·",
    "Ticket ouvert ·",
  ])
    if (key.startsWith(prefix))
      return map[prefix][locale] + key.slice(prefix.length);
  return source;
}
export function PortalText({ text }: { text: ReactNode }) {
  const l = useContext(Context);
  return <>{typeof text === "string" ? familyWord(text, l) : text}</>;
}
export function PortalInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const l = useContext(Context);
  return (
    <input
      {...props}
      placeholder={
        props.placeholder ? familyWord(props.placeholder, l) : undefined
      }
    />
  );
}
