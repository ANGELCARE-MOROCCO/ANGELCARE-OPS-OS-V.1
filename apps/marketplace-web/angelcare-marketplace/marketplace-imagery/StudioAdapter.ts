"use client";
import { query, mutate } from "./client";
import { PAGES, normalizeConfig } from "./model";
import { pageTitle, pagePath } from "./pages";
import { pageSlots, resolveSlot } from "./registry";
import { imageryPlacementPreviewUrl } from "./establishments-r12-preview";
import type { Descriptor, Config } from "./model";
export type StudioSlot = Descriptor & {art?:{kind:'home'|'documents'|'category';index:number;sheet?:string;rows?:number}};
export type StudioAdapter = {
  namespace: "angelcare" | "sanila";
  pages: readonly string[];
  initialPage: string;
  initialSlot: string;
  pageTitle: (page:string)=>string;
  pagePath: (page:string, locale:string)=>string;
  previewUrl: (page:string,locale:"fr"|"en"|"ar",selected:string)=>string;
  pageSlots: (page:string)=>StudioSlot[];
  resolveSlot: (page:string,id:string)=>StudioSlot|undefined;
  normalizeConfig: (value:unknown,page:string,publish?:boolean)=>Config;
  query: typeof query;
  mutate: typeof mutate;
  languages: readonly ("fr"|"en"|"ar")[];
  sharedNavigation: boolean;
  deepLinks?: boolean;
  pageKey?: (slug:string)=>string;
  eyebrow: string;
  title: string;
  subtitle: string;
  scopeNote: string;
  languageNote: string;
  timingNote: string;
  copyNote: string;
  previewTitle: string;
  showUsage?: boolean;
};
export const marketplaceStudioAdapter: StudioAdapter = {
  namespace:"angelcare",pages:PAGES,initialPage:"home",initialSlot:"home.opening.hero",
  pageTitle,pagePath,previewUrl:imageryPlacementPreviewUrl,pageSlots,resolveSlot,normalizeConfig,query,mutate,
  languages:["fr","en","ar"],sharedNavigation:true,
  eyebrow:"ANGELCARE MARKETPLACE · VISUAL OPERATIONS",title:"AngelCare Imagery Studio",
  subtitle:"Homepage + 12 storefronts · Images, framing, slideshows and visual effects.",
  scopeNote:"Native product images retain their catalogue authority.",
  languageNote:"Shared across public languages",timingNote:"timing is shared across public languages.",
  copyNote:"Choose exact destinations. Shared header images use their separate shared configuration.",
  previewTitle:"Actual AngelCare page imagery preview",
};
