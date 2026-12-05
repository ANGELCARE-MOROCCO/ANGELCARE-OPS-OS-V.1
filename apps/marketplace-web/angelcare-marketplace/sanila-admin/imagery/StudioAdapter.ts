"use client";
import type { StudioAdapter } from "../../marketplace-imagery/StudioAdapter";
import { PAGES,pageSlots,resolveSlot,title,pageKey,routeSlug } from "./registry";
import { normalizeConfig } from "./model";
import { query,mutate } from "./client";
const pagePath=(page:string,_locale:string)=>"/angelcare-marketplace/fr/sanila"+(page==="accueil"?"":"/"+routeSlug(page));
export const sanilaStudioAdapter:StudioAdapter={
  namespace:"sanila",pages:PAGES,initialPage:"accueil",initialSlot:pageSlots("accueil")[0]?.id||"",
  pageTitle:title,pagePath,pageSlots,resolveSlot,normalizeConfig,
  previewUrl:(page,locale,selected)=>pagePath(page,locale)+"?"+new URLSearchParams({imageryPreview:"1",imageryPlacement:selected}),
  query:<T=any>(params:Record<string,unknown>)=>query<T>({...params,op:params.op==="angelcare_imagery"?"sanila_imagery":params.op}),
  mutate:<T=any>(command:Record<string,unknown>)=>mutate<T>({...command,action:typeof command.action==="string"?command.action.replace(/^angelcare_imagery_/,"sanila_imagery_"):command.action}),
  languages:["fr"],sharedNavigation:false,deepLinks:true,pageKey,
  eyebrow:"SANILA · VISUAL OPERATIONS",title:"SANILA — Hard-coded Imagery Studio",
  subtitle:"SANILA public pages · Images, framing, slideshows and visual effects.",
  scopeNote:"Official logos, forms and protected SANILA assets retain their native authority.",
  languageNote:"SANILA · FR",timingNote:"timing applies to this SANILA placement.",
  copyNote:"Choose exact destinations. Protected header and brand assets remain unchanged.",
  previewTitle:"Actual SANILA page imagery preview",showUsage:true,
};
