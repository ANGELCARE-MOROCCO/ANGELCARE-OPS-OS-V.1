import {assertAdminLoginSameOrigin} from "@/angelcare-marketplace/auth/admin/admin-auth";
import {requireMarketplaceApiContext} from "@/angelcare-marketplace/auth/context";
import {apiSuccess,apiFailure} from "@/angelcare-marketplace/server/request";
import {MarketplaceError} from "@/angelcare-marketplace/server/errors";
import {scopeKey,authorize} from "@/angelcare-marketplace/digital-customer-experience/repository";
import {createServiceClient} from "@/lib/supabase/server";
import {normalizeKFBD,defaultKFBD,BD_KF_UUID,BD_KF_REFERENCE} from "@/angelcare-marketplace/kidflix/bd-network/contract";
import {normalizeBDVisual} from "@/angelcare-marketplace/bd-network/visual";
import {validCounterMode} from "@/angelcare-marketplace/bd-network/counter";
import {kinds} from "@/angelcare-marketplace/kidflix/bd-network/registry-contract";
import {validFormula,type BDRuleFormula} from "@/angelcare-marketplace/kidflix/bd-network/rules";
export const dynamic="force-dynamic";
export const runtime="nodejs";
type Data=Record<string,any>;
const object=(v:unknown):Data=>v&&typeof v==="object"&&!Array.isArray(v)?v as Data:{};
const bad=(message:string):never=>{throw new MarketplaceError("VALIDATION_ERROR",message)};
const respond=(r:Response)=>{r.headers.set("Cache-Control","private, no-store");return r;};
const family=(v:unknown)=>typeof v==="string"&&kinds.some(k=>k===v);
const states=["all","unconfigured","running","waiting_reference","waiting_entity","waiting_positive_base","stopped","expired","limit"];
function filter(input:unknown,rules=false){
 const f=object(input),kind=f.kind||(rules?"all":"catalogue"),state=f.state||"all",q=f.q||"";
 if(!(kind===(rules?"all":"catalogue")||family(kind))||!(rules?states:["all","assigned","empty"]).includes(state)||typeof q!=="string"||q.length>120)bad("Invalid KidFlix filter");
 if(rules){const category=f.category||"all";if(category!=="all"&&!family(category))bad("Invalid category");return {kind,state,q,category};}
 const categories=f.categories||[];if(!Array.isArray(categories)||categories.length>16||categories.some((v:unknown)=>!family(v)))bad("Invalid categories");return {kind,state,q,categories};
}
function selector(input:unknown,rules=false){
 const s=object(input);
 if(s.type==="keys"){
  if(!Array.isArray(s.keys)||s.keys.length<1||s.keys.length>20000)bad("Invalid selection");
  const ids=new Set<string>();return {type:"keys",keys:s.keys.map((raw:unknown)=>{const x=object(raw);if(!family(x.kind)||typeof x.id!=="string"||!BD_KF_UUID.test(x.id)||ids.has(x.id.toLowerCase()))bad("Invalid or duplicate target");ids.add(x.id.toLowerCase());return {kind:x.kind,id:x.id.toLowerCase()};})};
 }
 if(s.type==="filter")return rules?{type:"filter",...filter(s,true)}:{type:"filter",filter:filter(s.filter)};
 return bad("Invalid selection");
}
function paging(v:Data){if(!Number.isInteger(v.page)||v.page<0||v.page>100000||![20,100,1000].includes(v.size))bad("Invalid page");return {p_page:v.page,p_size:v.size};}
function requestId(v:unknown){if(typeof v!=="string"||!BD_KF_UUID.test(v))bad("Invalid request UUID");return v;}
async function readConfig(scope:string){const db=await createServiceClient(),r=await db.from("ac_kidflix_bd_config_r1").select("config").eq("scope_key",scope).maybeSingle();if(r.error)throw Error(r.error.message);return r.data?normalizeKFBD(r.data.config):defaultKFBD();}
function verifyImage(image:string|null){if(!image)return;const v=Buffer.from(image,"base64");if(v.toString("base64")!==image||v.length<45||v.length>75000||v.subarray(0,8).toString("hex")!=="89504e470d0a1a0a"||v.subarray(12,16).toString("ascii")!=="IHDR"||v.readUInt32BE(16)!==128||v.readUInt32BE(20)!==128||v.subarray(-8,-4).toString("ascii")!=="IEND")bad("Invalid badge PNG");}
function receipt(r:{data:any;error:any}){if(r.error)throw new MarketplaceError("CONFLICT",r.error.message);if(r.data===null||r.data===undefined)throw Error("KidFlix BD response unavailable");return respond(apiSuccess(r.data));}
export async function GET(request:Request){try{
 const c=await requireMarketplaceApiContext("marketplace.digital_experience.view"),scope=scopeKey(c),q=new URL(request.url).searchParams,raw=q.get("payload")||"{}";
 if(raw.length>16000)bad("Filter too large");const b=object(JSON.parse(raw)),action=q.get("action"),db=await createServiceClient();
 if(action==="registry")return receipt(await db.rpc("ac_kidflix_bd_registry_read_r2",{p_scope:scope,p_filter:filter(b.filter),...paging(b)}));
 if(action==="rules")return receipt(await db.rpc("ac_kidflix_bd_rule_read_r2",{p_scope:scope,p_filter:filter(b.filter,true),...paging(b)}));
 if(action==="history")return receipt(await db.rpc("ac_kidflix_bd_history_r2",{p_scope:scope,...paging(b)}));
 if(action==="visual"||action==="counter"||action==="visibility"){const config=await readConfig(scope);return respond(apiSuccess(action==="visual"?config.visual:action==="counter"?config.mode:config.visible));}
 return bad("Unknown operation");
 }catch(e){return respond(apiFailure(e));}}
export async function POST(request:Request){try{
 const c=await requireMarketplaceApiContext("marketplace.digital_experience.manage");authorize(c,"publish");
 if(!request.headers.get("origin")||!assertAdminLoginSameOrigin(request)||request.headers.get("sec-fetch-site")==="cross-site")throw new MarketplaceError("FORBIDDEN","Cross-origin mutation refused.");
 const length=Number(request.headers.get("content-length")||0);if(length>8000000)bad("Request too large");
 const raw=await request.text();if(raw.length>8000000)bad("Request too large");const b=object(JSON.parse(raw)),scope=scopeKey(c),actor=c.actor.id,db=await createServiceClient();
 if(["export","bulk","sequence","references"].includes(b.action)){
  let payload:Data={};
  if(b.action==="references"){
   if(!Array.isArray(b.rows)||b.rows.length<1||b.rows.length>20000)bad("Invalid reference rows");
   const manifest=b.manifest?requestId(b.manifest):null;
   const ids=new Set<string>();
   const rows=b.rows.map((raw:unknown)=>{const x=object(raw);if(typeof x.reference!=="string"||!BD_KF_REFERENCE.test(x.reference))bad("Invalid numeric reference");if(manifest){if(typeof x.title!=="string"||!x.title||x.title.length>2000)bad("Invalid manifest title");return {title:x.title,reference:x.reference};}if(!family(x.kind)||typeof x.id!=="string"||!BD_KF_UUID.test(x.id)||ids.has(x.id.toLowerCase()))bad("Invalid or duplicate record");ids.add(x.id.toLowerCase());return {kind:x.kind,id:x.id.toLowerCase(),reference:x.reference};});
   payload={manifest,rows};
  }else{
   payload.selector=selector(b.selector);
   if(b.action!=="export"){if(typeof b.reference!=="string"||!BD_KF_REFERENCE.test(b.reference))bad("Invalid reference");payload.reference=b.reference;}
   if(b.action==="sequence"){if(typeof b.step!=="string"||!/^\d{1,64}$/.test(b.step)||!/[1-9]/.test(b.step)||!b.reference)bad("Invalid sequence");payload.step=b.step;}
  }
  return receipt(await db.rpc("ac_kidflix_bd_registry_write_r2",{p_scope:scope,p_actor:actor,p_action:b.action,p_payload:payload}));
 }
 if(b.action==="start"||b.action==="stop"){
  const id=requestId(b.request);let payload:Data;
  if(b.action==="stop")payload={selector:selector(b.selector,true)};
  else{
   if(!Array.isArray(b.groups)||b.groups.length<1||b.groups.length>100)bad("Invalid rule groups");
   payload={groups:b.groups.map((raw:unknown)=>{const g=object(raw),f={mode:g.mode,amount:g.amount,frequency:g.frequency,duration:g.duration,ends_at:g.ends_at??null} as BDRuleFormula;if(!["fixed","percent"].includes(f.mode)||typeof f.amount!=="string"||!["7d","1m","1y","custom","manual"].includes(f.duration)||!validFormula(f)||(f.duration==="custom"&&Date.parse(f.ends_at||"")<=Date.now()))bad("Invalid rule formula");return {...f,selector:selector(g.selector,true)};})};
  }
  return receipt(await db.rpc("ac_kidflix_bd_command_r2",{p_scope:scope,p_actor:actor,p_request:id,p_operation:b.action,p_payload:payload}));
 }
 if(["visual","counter","visibility"].includes(b.action)){
  let key:string,value:unknown;
  if(b.action==="visual"){const v=normalizeBDVisual(b.visual);verifyImage(v.image_png);key="visual";value=v;}
  else if(b.action==="counter"){if(!validCounterMode(b.mode))bad("Invalid counter mode");key="mode";value=b.mode;}
  else{if(typeof b.visible!=="boolean")bad("Invalid visibility");key="visible";value=b.visible;}
  return receipt(await db.rpc("ac_kidflix_bd_config_write_r2",{p_scope:scope,p_actor:actor,p_key:key,p_value:value}));
 }
 return bad("Unknown operation");
 }catch(e){return respond(apiFailure(e));}}
