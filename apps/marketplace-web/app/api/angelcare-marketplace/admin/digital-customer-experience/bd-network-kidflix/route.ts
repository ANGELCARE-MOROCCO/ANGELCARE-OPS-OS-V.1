import {assertAdminLoginSameOrigin} from "@/angelcare-marketplace/auth/admin/admin-auth";
import {requireMarketplaceApiContext} from "@/angelcare-marketplace/auth/context";
import {apiSuccess,apiFailure} from "@/angelcare-marketplace/server/request";
import {MarketplaceError} from "@/angelcare-marketplace/server/errors";
import {scopeKey,authorize} from "@/angelcare-marketplace/digital-customer-experience/repository";
import {createServiceClient} from "@/lib/supabase/server";
import {WORLDS} from "@/angelcare-marketplace/kidflix/catalogue";
import {normalizeKFBD,validateKFBDChanges,defaultKFBD} from "@/angelcare-marketplace/kidflix/bd-network/contract";
export const dynamic="force-dynamic";export const runtime="nodejs";
const respond=(r:Response)=>{r.headers.set("Cache-Control","private,no-store");return r;};
export async function GET(request:Request){try{
 const c=await requireMarketplaceApiContext("marketplace.digital_experience.view"),q=new URL(request.url).searchParams,db=await createServiceClient();
 const family=q.get("family")||"",state=q.get("state")||"",page=Math.max(1,Math.min(10000,Math.floor(Number(q.get("page"))||1))),size=[20,100,1000].includes(Number(q.get("size")))?Number(q.get("size")):100;
 if((family&&!WORLDS.some(w=>w.key===family))||!["","assigned","missing"].includes(state))throw Error("Invalid filter");
 const r=await db.rpc("ac_kidflix_bd_inventory_r1",{p_scope:scopeKey(c),p_q:(q.get("q")||"").slice(0,120),p_family:family,p_state:state,p_page:page,p_size:size});
 if(r.error)throw Error("BD NETWORK KIDFLIX: SQL activation required or inventory unavailable.");
 return respond(apiSuccess({...r.data,config:r.data.config?normalizeKFBD(r.data.config):defaultKFBD()}));
 }catch(e){return respond(apiFailure(e));}}
export async function POST(request:Request){try{
 const c=await requireMarketplaceApiContext("marketplace.digital_experience.manage");authorize(c,"publish");
 if(!request.headers.get("origin")||!assertAdminLoginSameOrigin(request)||request.headers.get("sec-fetch-site")==="cross-site")throw new MarketplaceError("FORBIDDEN","Cross-origin mutation refused.");
 const raw=await request.text();if(raw.length>300000)throw Error("Request too large");
 const b=JSON.parse(raw);if(!b||typeof b.revision!=="string"||!/^\d{1,20}$/.test(b.revision)||!["references","visual"].includes(b.action))throw Error("Invalid command");
 const changes=b.action==="references"?validateKFBDChanges(b.rows):[];
 const config=b.action==="visual"?normalizeKFBD(b.config):null;
 if(config?.visual.image_png){const v=Buffer.from(config.visual.image_png,"base64");if(v.toString("base64")!==config.visual.image_png||v.length<45||v.length>75000||v.subarray(0,8).toString("hex")!=="89504e470d0a1a0a"||v.subarray(12,16).toString("ascii")!=="IHDR"||v.readUInt32BE(16)!==128||v.readUInt32BE(20)!==128||v.subarray(-8,-4).toString("ascii")!=="IEND")throw Error("Invalid badge image");}
 const db=await createServiceClient(),r=await db.rpc("ac_kidflix_bd_publish_r1",{p_scope:scopeKey(c),p_actor:c.actor.id,p_expected:b.revision,p_changes:changes,p_config:config});
 if(r.error||r.data?.published!==true)throw new MarketplaceError("CONFLICT",r.error?.message||"Publication not confirmed");
 return respond(apiSuccess(r.data));
 }catch(e){return respond(apiFailure(e));}}
