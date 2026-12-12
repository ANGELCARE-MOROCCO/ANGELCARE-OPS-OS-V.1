"use client";
import {createContext,type ReactNode} from "react";
/** Request-scoped presentation preference. Not part of an experience definition. */
export const ApkPdfContext=createContext<boolean|null>(null);
export function ApkPdfBoundary({enabled,children}:{enabled:boolean;children:ReactNode}){
 return <ApkPdfContext.Provider value={enabled}>{children}</ApkPdfContext.Provider>;
}
