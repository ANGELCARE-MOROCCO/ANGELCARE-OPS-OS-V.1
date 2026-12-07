"use server";
import {requireMarketplaceApiContext} from "@/angelcare-marketplace/auth/context";
import {canPromo} from "@/angelcare-marketplace/promo-studio/access";
import {createServiceClient} from "@/lib/supabase/server";
import {revalidatePath} from "next/cache";
import type {BDValue,RegistryFilter,RegistrySelector,RegistryPage} from "@/angelcare-marketplace/bd-network/contract";
import {BD_VISUAL_FIELDS,defaultBDVisual,normalizeBDVisual,type BDVisual} from "@/angelcare-marketplace/bd-network/visual";
async function authority(){const a=await requireMarketplaceApiContext("marketplace.admin.access");if(!canPromo(a))throw Error("Accès BD Network non autorisé.");return {actor:a.actor.id,db:await createServiceClient()};}
export async function loadBDNetwork(filter:RegistryFilter,page:number,size:number):Promise<RegistryPage>{const {db}=await authority();const r=await db.rpc("ac_bd_registry_read_r1",{p_filter:filter,p_page:page,p_size:size});if(r.error)throw Error(r.error.message);return r.data as RegistryPage;}
export async function exportBDNetwork(selector:RegistrySelector){const {db,actor}=await authority();const r=await db.rpc("ac_bd_registry_export_r1",{p_actor:actor,p_selector:selector});if(r.error)throw Error(r.error.message);return r.data as {id:string;items:{title:string;reference:string}[]};}
export async function publishBDBulk(selector:RegistrySelector,reference:string){const {db,actor}=await authority();const r=await db.rpc("ac_bd_registry_bulk_r1",{p_actor:actor,p_selector:selector,p_reference:reference});if(r.error)throw Error(r.error.message);if(r.data?.published!==true)throw Error("BD_PUBLICATION_FAILED");return r.data as {published:true;processed:number;changed:number};}
export async function publishBDNetwork(manifest:string|null,rows:BDValue[]|{title:string;reference:string}[]){const {db,actor}=await authority();const r=await db.rpc("ac_bd_publish_r1",{p_actor:actor,p_manifest:manifest,p_rows:rows});if(r.error)throw Error(r.error.message);if(r.data?.published!==true)throw Error("BD_PUBLICATION_READBACK_FAILED");revalidatePath("/angelcare-marketplace/admin/bd-network");return r.data as {published:true;processed:number;changed:number};}

export async function loadBDVisual():Promise<BDVisual>{
 const {db}=await authority();const r=await db.from("ac_bd_visual_r1").select(BD_VISUAL_FIELDS).eq("singleton",true).maybeSingle();
 if(r.error)throw Error("BD_VISUAL_UNAVAILABLE: "+r.error.message);
 return r.data?normalizeBDVisual(r.data):defaultBDVisual();
}
export async function publishBDVisual(input:unknown):Promise<BDVisual>{
 const {db,actor}=await authority();const config=normalizeBDVisual(input);
 if(config.image_png){
  const b=Buffer.from(config.image_png,"base64");
  if(b.toString("base64")!==config.image_png||b.length<45||b.length>75000||
    b.subarray(0,8).toString("hex")!=="89504e470d0a1a0a"||b.subarray(12,16).toString("ascii")!=="IHDR"||
    b.readUInt32BE(16)!==128||b.readUInt32BE(20)!==128||b.subarray(-8,-4).toString("ascii")!=="IEND")throw Error("Image native invalide.");
 }
 const r=await db.rpc("ac_bd_visual_publish_r1",{p_actor:actor,p_config:config});
 if(r.error)throw Error(r.error.message);if(r.data?.published!==true)throw Error("BD_VISUAL_PUBLICATION_FAILED");
 revalidatePath("/angelcare-marketplace/admin/bd-network");
 return config;
}
