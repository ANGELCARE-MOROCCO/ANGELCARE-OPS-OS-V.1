import { NextRequest } from "next/server"
import { withEmcAuthority } from "@/lib/emc-service"
import { requireMarketplaceApiContext } from "@/angelcare-marketplace/auth/context"
import { createServiceClient } from "@/lib/supabase/server"
import { POST as post0 } from "@/app/api/angelcare-marketplace/admin/suppliers/route"
export const dynamic="force-dynamic";
export const runtime="nodejs";
const denied=()=>Response.json({ok:false,error:"EMC_NATIVE_PERMISSION_OR_PAYLOAD_DENIED"},{status:403});
const contracts = {"supplier-prospect": {"id": "supplier-prospect", "workspace": "/angelcare-marketplace/admin/suppliers", "field_map": {"supplier_code": "supplierCode", "legal_name": "legalName", "business_name": "displayName"}, "required_fields": ["supplier_code", "legal_name", "business_name"], "permission_contract": "marketplace.catalog.suppliers.manage", "mode": "record", "fixed_payload": {"status": "prospect", "qualityStatus": "unreviewed"}, "label": "Supplier Prospect", "revision": "532b8a064cafd90eaa15155944d3e3f2f4ffecbd36aeba00896674d8f5d12ca4", "parameters": {}}};
type FolderPath={id:string,name:string}[];
type Folder={id:string,path:FolderPath};
async function folders():Promise<Folder[]> {
 return [];
}
const tableContracts:Record<string,[string,string]> = {"supplier-prospect": ["angelcare_marketplace_suppliers", "id,supplier_code,legal_name,display_name,status,quality_status,territory_id,owner_id"]};
async function ready(adapter:string){
 const db=await createServiceClient();if(!db)throw Error("DB");
 const [table,columns]=tableContracts[adapter];
 const schema=await db.from(table).select(columns,{head:true}).limit(1);
 if(schema.error)throw Error("LIVE_DESTINATION_SCHEMA_UNVERIFIED");
 const contract=contracts[adapter as keyof typeof contracts];
 return Response.json({ok:true,service:"emc-v5",application:"AC_MARKETPLACE",adapter,read_authenticated:true,write_permission_checked:true,contract,folders:contract.mode==="csv_import"?await folders():[]},{headers:{"Cache-Control":"no-store"}});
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
 const scopes=["supplier-prospect"];
 if(!scopes.includes(adapter)||!["GET","POST"].includes(request.method))return denied();
 return withEmcAuthority(request,adapter,async()=>{
 switch(adapter){
 case "supplier-prospect": {
 await requireMarketplaceApiContext("marketplace.catalog.suppliers.manage");
 if(request.method==="GET")return ready(adapter);
 const body=await input(request,["supplierCode", "legalName", "displayName", "status", "qualityStatus"]);
 if(!body.supplierCode||!body.legalName||!body.displayName)return denied();body.status="prospect";body.qualityStatus="unreviewed";
 
 const db=await createServiceClient();if(!db)throw Error("DB");const duplicate=await db.from("angelcare_marketplace_suppliers").select("id").eq("supplier_code",body.supplierCode).limit(1);if(duplicate.error)throw Error("DUPLICATE_CHECK_FAILED");if(duplicate.data?.length)return Response.json({ok:false,error:"DESTINATION_DUPLICATE"},{status:409});
 const native=new NextRequest(new URL("/api/angelcare-marketplace/admin/suppliers",request.url),{method:"POST",headers:{"Content-Type":"application/json", "Origin":new URL(request.url).origin},body:JSON.stringify(body)});
 return post0(native);
 }
 default:return denied();
 }
 });
}
export async function GET(request:Request){return handle(request)}
export async function POST(request:Request){return handle(request)}
