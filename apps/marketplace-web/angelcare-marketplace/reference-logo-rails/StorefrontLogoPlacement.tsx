"use client";
import { createContext, useContext, type ReactNode, Suspense } from "react";
import { usePathname } from "next/navigation";
import { ManagedImage } from "../marketplace-imagery/ManagedImage";
import { ImageryProvider } from "../marketplace-imagery/Runtime";
import { railPage, type RailLocale } from "./model";
import { ReferenceLogoRails } from "./ReferenceLogoRails";
const ShellDepth = createContext(0);
/** Existing specialised routes can nest public shells. Only the outer shell owns the placement. */
export function StorefrontLogoBoundary({ children }: { children: ReactNode }) {
  const parent = useContext(ShellDepth);
  return (
    <ShellDepth.Provider value={parent + 1}>{children}</ShellDepth.Provider>
  );
}
export function StorefrontLogoPlacement({ locale }: { locale: RailLocale }) {
  const path = usePathname(),
    depth = useContext(ShellDepth),
    page = railPage(path, locale);
  if (!page || depth !== 1) return null;
  return (
    <Suspense
      fallback={
        <ReferenceLogoRails locale={locale} page={page} Image={ManagedImage} />
      }
    >
      <ImageryProvider>
        <ReferenceLogoRails locale={locale} page={page} Image={ManagedImage} />
      </ImageryProvider>
    </Suspense>
  );
}
