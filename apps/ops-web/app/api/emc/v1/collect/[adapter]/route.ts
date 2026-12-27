import { NextRequest } from "next/server"
import { withEmcAuthority } from "@/lib/emc-service"
import { getCurrentB2BAppUser } from "@/lib/b2b-partnerships/runtime"
import { requireB2BPermission } from "@/lib/b2b-partnerships/permissions"
import { requireRevenueApiAccess } from "@/lib/revenue-command-center/api-access"
import { createServiceClient } from "@/lib/supabase/server"
import { POST as post0 } from "@/app/api/b2b-partnerships/prospects/route"
import { POST as post1 } from "@/app/api/revenue-command-center/prospects/route"
import { POST as post2 } from "@/app/api/revenue-command-center/accounts/route"
export const dynamic="force-dynamic";
export const runtime="nodejs";
const denied=()=>Response.json({ok:false,error:"EMC_NATIVE_PERMISSION_OR_PAYLOAD_DENIED"},{status:403});
const contracts = {"b2b-prospect": {"id": "b2b-prospect", "workspace": "/b2b-partnerships/prospects", "field_map": {"business_name": "name", "city": "city", "business_phone": "phone", "business_email": "email", "website": "website"}, "required_fields": ["business_name"], "permission_contract": "requireB2BPermission(create); authenticated actor", "mode": "record", "fixed_payload": {"status": "New", "relationship_warmth": "Cold"}, "label": "B2B Prospect", "revision": "0f8eec1eb7e8188c948af55f2194ed6ba8c8f21b04d37d96fef3fe3e532e3042", "parameters": {"sector": {"label": "Native prospect sector", "options": ["Hotel", "Resort", "Family hotel", "Boutique hotel", "Event venue", "Pediatric clinic", "Pediatrician", "Child development center", "Orthophonist", "Psychomotor specialist", "Family wellness center", "School", "Nursery", "Corporate family service buyer", "Other"], "default": "Other"}, "priority_score": {"label": "Native prospect priority", "options": ["A", "B", "C"], "default": "B"}}}, "revenue-prospect": {"id": "revenue-prospect", "workspace": "/revenue-command-center/prospects", "field_map": {"business_name": "name", "city": "city", "business_email": "email", "business_phone": "phone"}, "required_fields": ["business_name"], "permission_contract": "revenueClient; verify complete authorization chain", "mode": "record", "fixed_payload": {"source": "public_business_discovery", "stage": "new_lead"}, "label": "Revenue Prospect", "revision": "c88499f2135399f44b977831c1d3af3e5fe7664ba145c7e326677a23fd4d515e", "parameters": {}}, "revenue-account": {"id": "revenue-account", "workspace": "/revenue-command-center", "field_map": {"business_name": "account_name", "legal_name": "legal_name", "city": "city", "website": "website", "business_email": "email", "business_phone": "phone", "address": "address", "sector": "industry"}, "required_fields": ["business_name"], "permission_contract": "revenue.accounts.manage", "mode": "record", "fixed_payload": {"lifecycle_stage": "prospect", "segment": "b2b"}, "label": "Revenue Account", "revision": "6dd36f2a9e0c2e4b80af57cca04bff8212d929a587649d4c22e31f24877ff64d", "parameters": {}}};
type FolderPath={id:string,name:string}[];
type Folder={id:string,path:FolderPath};
async function folders():Promise<Folder[]> {
 return [];
}
const tableContracts:Record<string,[string,string]> = {"b2b-prospect": ["b2b_prospects", "id,name,sector,city,phone,email,website,priority_score,status,relationship_warmth"], "revenue-prospect": ["revenue_prospects", "id,name,city,email,phone,source,stage"], "revenue-account": ["revenue_accounts", "id,account_name,legal_name,city,website,email,phone,address,industry,lifecycle_stage,segment"]};
async function ready(adapter:string){
 const db=await createServiceClient();if(!db)throw Error("DB");
 const [table,columns]=tableContracts[adapter];
 const schema=await db.from(table).select(columns,{head:true}).limit(1);
 if(schema.error)throw Error("LIVE_DESTINATION_SCHEMA_UNVERIFIED");
 const contract=contracts[adapter as keyof typeof contracts];
 return Response.json({ok:true,service:"emc-v5",application:"AC_OPS",adapter,read_authenticated:true,write_permission_checked:true,contract,folders:contract.mode==="csv_import"?await folders():[]},{headers:{"Cache-Control":"no-store"}});
}
async function input(req:Request,allowed:string[]):Promise<Record<string,string>>{
 const raw=await req.text();if(raw.length>100000)throw Error("SIZE");
 const value=JSON.parse(raw);if(!value||typeof value!=="object"||Array.isArray(value))throw Error("PAYLOAD");
 const adapter=new URL(req.url).pathname.split("/").filter(Boolean).pop()||"";
 const contract=contracts[adapter as keyof typeof contracts];if(!contract||value.emc_contract_revision!==contract.revision)throw Error("REVISION");
 const path=JSON.parse(value.emc_destination_path||"[]");delete value.emc_contract_revision;delete value.emc_destination_path;
 const body:Record<string,string>={};for(const [k,v] of Object.entries(value)){
  if(!allowed.includes(k)&&!Object.prototype.hasOwnProperty.call(contract.fixed_payload,k)&&!Object.prototype.hasOwnProperty.call(contract.parameters,k))throw Error("FIELD");
  if(typeof v!=="string"||v.length>(k==="csv"?95000:1000))throw Error("FIELD");body[k]=v;
 }
 for(const [k,v] of Object.entries(contract.fixed_payload))body[k]=String(v);
 for(const [k,p] of Object.entries(contract.parameters) as [string,{options:string[],default:string}][]){
  if(!p.options.includes(body[k]))throw Error("NATIVE_PARAMETER_INVALID");
 }
 if(contract.mode==="csv_import"){
  const folder=(await folders()).find(f=>f.id===body.parent);
  if(!folder||JSON.stringify(folder.path)!==JSON.stringify(path))throw Error("DESTINATION_DRIFT");
 }else if(!Array.isArray(path)||path.length)throw Error("DESTINATION_PATH");
 return body;
}
async function handle(request:Request){
 const adapter=new URL(request.url).pathname.split("/").filter(Boolean).pop()||"";
 const scopes=["b2b-prospect", "revenue-prospect", "revenue-account"];
 if(!scopes.includes(adapter)||!["GET","POST"].includes(request.method))return denied();
 return withEmcAuthority(request,adapter,async()=>{
 switch(adapter){
 case "b2b-prospect": {
 const actor=await getCurrentB2BAppUser(); if(!actor||!requireB2BPermission("create",{actorId:actor.id,actorRole:actor.role||actor.role_key,permissions:actor.permissions}).ok)return denied();
 if(request.method==="GET")return ready(adapter);
 const body=await input(request,["name", "sector", "city", "phone", "email", "website"]);
 if(!body.name)return denied();
 const db=await createServiceClient();if(!db)throw Error("DB");let q=db.from("b2b_prospects").select("id").is("archived_at",null).ilike("name",body.name.replace(/[%_]/g,""));if(body.city)q=q.ilike("city",body.city.replace(/[%_]/g,""));const found=await q.limit(1);if(found.error)throw Error("DUPLICATE_CHECK_FAILED");if(found.data?.length)return Response.json({ok:false,error:"DESTINATION_DUPLICATE"},{status:409});
 const native=new NextRequest(new URL("/api/b2b-partnerships/prospects",request.url),{method:"POST",headers:{"Content-Type":"application/json", "Origin":new URL(request.url).origin},body:JSON.stringify(body)});
 return post0(native);
 }
case "revenue-prospect": {
 await requireRevenueApiAccess("revenue.prospects.manage");
 if(request.method==="GET")return ready(adapter);
 const body=await input(request,["name", "city", "email", "phone", "source", "stage"]);
 if(!body.name)return denied(); body.stage="new_lead";body.source="public_business_discovery";
 const db=await createServiceClient();if(!db)throw Error("DB");let q=db.from("revenue_prospects").select("id").neq("status","archived").ilike("name",body.name.replace(/[%_]/g,""));if(body.city)q=q.ilike("city",body.city.replace(/[%_]/g,""));const found=await q.limit(1);if(found.error)throw Error("DUPLICATE_CHECK_FAILED");if(found.data?.length)return Response.json({ok:false,error:"DESTINATION_DUPLICATE"},{status:409});
 const native=new NextRequest(new URL("/api/revenue-command-center/prospects",request.url),{method:"POST",headers:{"Content-Type":"application/json", "Origin":new URL(request.url).origin},body:JSON.stringify(body)});
 return post1(native);
 }
case "revenue-account": {
 await requireRevenueApiAccess("revenue.accounts.manage");
 if(request.method==="GET")return ready(adapter);
 const body=await input(request,["account_name", "legal_name", "city", "website", "email", "phone", "address", "industry", "lifecycle_stage", "segment"]);
 if(!body.account_name)return denied();body.lifecycle_stage="prospect";body.segment="b2b";
 const db=await createServiceClient();if(!db)throw Error("DB");let q=db.from("revenue_accounts").select("id").is("archived_at",null).ilike("account_name",body.account_name.replace(/[%_]/g,""));if(body.city)q=q.ilike("city",body.city.replace(/[%_]/g,""));const found=await q.limit(1);if(found.error)throw Error("DUPLICATE_CHECK_FAILED");if(found.data?.length)return Response.json({ok:false,error:"DESTINATION_DUPLICATE"},{status:409});
 const native=new NextRequest(new URL("/api/revenue-command-center/accounts",request.url),{method:"POST",headers:{"Content-Type":"application/json", "Origin":new URL(request.url).origin},body:JSON.stringify(body)});
 return post2(native);
 }
 default:return denied();
 }
 });
}
export async function GET(request:Request){return handle(request)}
export async function POST(request:Request){return handle(request)}
