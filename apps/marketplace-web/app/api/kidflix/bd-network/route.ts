import {getCatalogue,publicHost} from "@/angelcare-marketplace/kidflix/server";
import {isLocale} from "@/angelcare-marketplace/kidflix/catalogue";
import {createServiceClient} from "@/lib/supabase/server";
import {BD_KF_KEY,BD_KF_UUID,normalizeKFBD,defaultKFBD} from "@/angelcare-marketplace/kidflix/bd-network/contract";
import {bdVisualActive} from "@/angelcare-marketplace/bd-network/visual";
export const dynamic="force-dynamic";export const runtime="nodejs";
const headers={"Cache-Control":"private,no-store","X-Content-Type-Options":"nosniff"};
export async function GET(request:Request){try{
 const u=new URL(request.url),locale=u.searchParams.get("locale")||"",keys=(u.searchParams.get("keys")||"").split(",");
 if(!isLocale(locale)||keys.length>24||keys.some(k=>!BD_KF_KEY.test(k))||request.headers.get("sec-fetch-site")==="cross-site")return Response.json({error:"INVALID_LOOKUP"},{status:400,headers});
 const host=publicHost(request.headers.get("host")||u.host),catalogue=await getCatalogue(host,locale,{keys:[...new Set(keys)].join(",")});
 const visible=catalogue.rows.filter(r=>keys.includes(r.key)&&BD_KF_UUID.test(r.id)&&BD_KF_UUID.test(r.releaseId));
 if(!visible.length)return Response.json({rows:[]},{headers});
 const db=await createServiceClient();
 const releases=await db.from("ac_dce_releases").select("id,record_id,tenant_id,territory_id").eq("state","published").in("id",visible.map(r=>r.releaseId));
 if(releases.error)throw Error("BD_RELEASE_UNAVAILABLE");
 const scopes=new Map<string,typeof visible>();
 for(const item of visible){const rel=releases.data?.find(r=>r.id===item.releaseId&&r.record_id===item.id);if(!rel)continue;const scope=(rel.tenant_id||"~")+"|"+(rel.territory_id||"~");scopes.set(scope,[...(scopes.get(scope)||[]),item]);}
 const rows=[];
 for(const [scope,items] of scopes){
  const [config,refs]=await Promise.all([db.from("ac_kidflix_bd_config_r1").select("config,revision").eq("scope_key",scope).maybeSingle(),db.from("ac_kidflix_bd_refs_r1").select("record_id,reference").eq("scope_key",scope).in("record_id",items.map(i=>i.id))]);
  if(config.error||refs.error)throw Error("BD_UNAVAILABLE");
  // A concurrent visual/reference publication must not yield a mixed revision.
  const after=await db.from("ac_kidflix_bd_config_r1").select("revision").eq("scope_key",scope).maybeSingle();
  if(after.error||String(after.data?.revision??"0")!==String(config.data?.revision??"0"))throw Error("BD_REVISION_CHANGED");
  const current=config.data?normalizeKFBD(config.data.config):defaultKFBD();if(!current.visible)continue;
  for(const item of items){const reference=refs.data?.find(r=>r.record_id===item.id)?.reference;if(reference)rows.push({key:item.key,release:item.releaseId,reference,visual:bdVisualActive(current.visual)?current.visual:null,mode:current.mode});}
 }
 return Response.json({rows},{headers});
 }catch{return Response.json({error:"BD_UNAVAILABLE"},{status:503,headers});}}
