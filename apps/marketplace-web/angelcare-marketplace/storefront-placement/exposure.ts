import "server-only";
import {effectiveStorefrontExperience} from "../catalog-discovery/repository";
import {STOREFRONTS,ESTABLISHMENT_VIEWS,belongsToEstablishmentView,placementObject,storefrontTerritory,type ExposureReport,type ExposureCheck,type StorefrontPlacement} from "./model";
import type {CatalogLocale} from "../catalog-discovery/types";
/** Read the exact public authority, never an optimistic checkbox or fabricated HTTP probe.
 * Called independently of saving, so reader failure cannot make a successful write look unsuccessful. */
export async function readPlacementExposure(input:{id:string;locale:CatalogLocale;territoryCode:string|null;updatedAt:string;status:string;config:StorefrontPlacement}):Promise<ExposureReport>{
 const {id,locale,status,config,updatedAt}=input;
 const checks=await Promise.all(STOREFRONTS.map(async row=>{
  const key=row.key,territory=storefrontTerritory(key,input.territoryCode);
  const query=new URLSearchParams();if(territory)query.set("territory",territory);
  const href="/angelcare-marketplace/"+locale+"/"+key+(query.size?"?"+query.toString():"");
  query.set("category",key);query.set("offer",id);
  const base:ExposureCheck={key,href,catalogueHref:"/angelcare-marketplace/"+locale+"/marketplace/search?"+query.toString(),native:false,additional:config.mode==="manual"&&config.storefronts.includes(key),included:false,views:[],state:"absent"};
  if(status!=="published")return base;
  try{
   const experience=await effectiveStorefrontExperience(locale,key,territory);
   const item=experience.items.find(item=>item.id===id);
   if(!item)return base;
   const origin=placementObject(item.metadata.storefront_membership);
   return {...base,native:origin.native===true,additional:origin.additional===true,included:true,state:"resolved",views:key==="establishments"?ESTABLISHMENT_VIEWS.filter(v=>belongsToEstablishmentView(item,v.key)).map(v=>v.key):[] } satisfies ExposureCheck;
  }catch{return {...base,state:"read_error"} satisfies ExposureCheck}
 }));
 return {locale,updatedAt,checkedAt:new Date().toISOString(),checks};
}
