import { NextResponse } from "next/server"
import { requireWindowsNodeAdmin } from "@/app/api/opsos/windows-node/_shared"
import { createServiceClient } from "@/lib/supabase/server"
const roles=new Set(["ceo","owner","founder","super_admin","superadmin","admin","direction","managing_director","infrastructure_admin","platform_admin"])
const attempts=new Map<string,{count:number;until:number}>()
export function response(data:unknown,status=200){return NextResponse.json(data,{status,headers:{"cache-control":"no-store, private","vary":"Cookie"}})}
export async function credentialAdmin(request:Request){
 const auth=await requireWindowsNodeAdmin(request);if(!auth.ok)return auth
 const u=auth.context.user as {id?:string;role?:string;permissions?:string[]}|undefined
 if(!u?.id||!(roles.has(String(u.role||"").toLowerCase())||u.permissions?.some(p=>["*","admin.manage","email_os.credentials.manage"].includes(p))))return {ok:false as const,response:response({ok:false,error:"Administration requise."},403)}
 return {ok:true as const,userId:String(u.id)}
}
export async function productionDb(){
 if(new URL(process.env.NEXT_PUBLIC_SUPABASE_URL||"https://invalid.invalid").origin!=="https://angelcare-supabase.duckdns.org"||!process.env.SUPABASE_SERVICE_ROLE_KEY)throw Error("PRODUCTION_DB_GUARD")
 return createServiceClient()
}
export function sameOrigin(r:Request){return r.headers.get("origin")==="https://ops.angelcarehub.com"&&r.headers.get("content-type")?.split(";")[0]==="application/json"}
export async function reauthenticate(id:string,username:unknown,password:unknown){
 if(typeof username!=="string"||!username.trim()||username.length>160||typeof password!=="string"||!password||password.length>1024)return false
 const now=Date.now();for(const [k,v] of attempts)if(v.until<=now)attempts.delete(k)
 const prior=attempts.get(id);if(prior&&prior.count>=5)return false
 attempts.set(id,{count:(prior?.count||0)+1,until:prior?.until||now+600000})
 const db=await productionDb(),{data,error}=await db.rpc("login_app_user",{input_username:username.trim().toLowerCase(),input_password:password})
 const row=Array.isArray(data)?data[0]:data
 if(error||(typeof row==="string"?row:String(row?.id||""))!==id)return false
 attempts.delete(id);return true
}
