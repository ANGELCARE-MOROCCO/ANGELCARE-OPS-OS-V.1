import {randomUUID,randomBytes,createCipheriv,createDecipheriv} from "node:crypto"
import {credentialAdmin,productionDb,reauthenticate,response,sameOrigin} from "./_shared"
export const runtime="nodejs"
export const dynamic="force-dynamic"
const table="email_os_core_mailbox_credentials",receipts="email_os_credential_change_receipts"
function key(){const s=process.env.EMAIL_OS_CREDENTIAL_ROLLBACK_KEY_B64||"",b=Buffer.from(s,"base64");return b.length===32&&b.toString("base64")===s?b:null}
function seal(s:string,id:string,k:Buffer){const iv=randomBytes(12),c=createCipheriv("aes-256-gcm",k,iv);c.setAAD(Buffer.from(id));const ct=Buffer.concat([c.update(s,"utf8"),c.final()]);return ["v1",iv.toString("base64"),c.getAuthTag().toString("base64"),ct.toString("base64")].join(".")}
function unseal(s:string,id:string,k:Buffer){const [v,iv,tag,ct]=s.split(".");if(v!=="v1"||!iv||!tag||ct===undefined)throw Error("BACKUP_INVALID");const c=createDecipheriv("aes-256-gcm",k,Buffer.from(iv,"base64"));c.setAAD(Buffer.from(id));c.setAuthTag(Buffer.from(tag,"base64"));return Buffer.concat([c.update(Buffer.from(ct,"base64")),c.final()]).toString("utf8")}
const valid=(s:unknown):s is string=>typeof s==="string"&&s.length>0&&s.length<=512&&s===s.trim()&&!/[\u0000-\u001f\u007f]/.test(s)
export async function GET(request:Request){
 try{const auth=await credentialAdmin(request);if(!auth.ok)return auth.response
 const db=await productionDb()
 const [m,c,p,r]=await Promise.all([db.from("email_os_core_mailboxes").select("id,address,name,status").order("address"),db.from(table).select("id,mailbox_id,email_address,username,provider_profile_id,status,updated_at,last_test_status,password_ref"),db.from("email_os_core_provider_profiles").select("id,name,smtp_host,smtp_port,imap_host,imap_port,status"),db.from(receipts).select("id,credential_id,new_version,created_at").order("created_at",{ascending:false}).limit(1000)])
 if(m.error||c.error||p.error)return response({ok:false,error:"Registre indisponible."},503)
 const rows=(m.data||[]).filter(x=>String(x.address||"").toLowerCase().endsWith("@angelcarehub.ma")).map(x=>{
 const address=String(x.address).toLowerCase(),matches=(c.data||[]).filter(y=>y.mailbox_id===x.id||String(y.email_address||"").toLowerCase()===address||String(y.username||"").toLowerCase()===address)
 const y=matches.length===1?matches[0]:null,provider=(p.data||[]).find(v=>v.id===y?.provider_profile_id)
 return {mailboxId:x.id,address,name:x.name,credentialId:y?.id||null,updatedAt:y?.updated_at||null,configured:Boolean(y?.password_ref),eligible:Boolean(y&&provider&&x.status==="active"&&y.status==="active"&&provider.status==="active"&&y.mailbox_id===x.id&&String(y.email_address).toLowerCase()===address&&String(y.username).toLowerCase()===address&&y.updated_at),lastTest:y?.last_test_status||null,provider:provider?{smtp:provider.smtp_host+":"+provider.smtp_port,pop:provider.imap_host+":"+provider.imap_port}:null,receipt:(r.data||[]).find(z=>z.credential_id===y?.id&&z.new_version===y?.updated_at)?.id||null}
 })
 return response({ok:true,data:{rows,schemaReady:!r.error,keyReady:Boolean(key())}})
 }catch{return response({ok:false,error:"Registre indisponible."},503)}
}
export async function POST(request:Request){
 try{const auth=await credentialAdmin(request);if(!auth.ok)return auth.response
 if(!sameOrigin(request))return response({ok:false,error:"Origine refusée."},403)
 if(Number(request.headers.get("content-length")||0)>65536)return response({ok:false,error:"Requête trop grande."},413)
 const raw=await request.text();if(raw.length>65536)return response({ok:false,error:"Requête trop grande."},413)
 const b=JSON.parse(raw),k=key()
 if(!k)return response({ok:false,error:"Clé de restauration absente."},503)
 if(!["replace","rollback"].includes(b.operation)||b.confirmation!=="REMPLACER"||!Array.isArray(b.changes)||b.changes.length<1||b.changes.length>13)return response({ok:false,error:"Sélection invalide."},400)
 const ids=b.changes.map((x:any)=>x?.credentialId)
 if(ids.some((v:unknown)=>typeof v!=="string"||!/^cred_[a-zA-Z0-9_-]{1,160}$/.test(v))||new Set(ids).size!==ids.length)return response({ok:false,error:"Identifiants invalides."},400)
 if(!await reauthenticate(auth.userId,b.adminUsername,b.adminPassword))return response({ok:false,error:"Réauthentification refusée ou limitée."},403)
 const db=await productionDb(),changes=[],batch=randomUUID()
 for(const x of b.changes){
 const {data:c,error}=await db.from(table).select("id,mailbox_id,email_address,password_ref,updated_at,status").eq("id",x.credentialId).maybeSingle()
 if(error||!c||c.status!=="active"||c.updated_at!==x.expectedUpdatedAt||!String(c.email_address).toLowerCase().endsWith("@angelcarehub.ma")||typeof c.password_ref!=="string")return response({ok:false,error:"Conflit de version. Actualisez."},409)
 let next:unknown=x.newPassword
 if(b.operation==="rollback"){const {data:r,error:e}=await db.from(receipts).select("id,credential_id,new_version,backup_ciphertext").eq("id",String(x.receiptId||"")).eq("credential_id",c.id).maybeSingle();if(e||!r||r.new_version!==c.updated_at)return response({ok:false,error:"Restauration périmée."},409);next=unseal(r.backup_ciphertext,r.id,k)}
 else if(x.newPassword!==x.confirmPassword)return response({ok:false,error:"Confirmation différente."},400)
 if(!valid(next)||next===c.password_ref)return response({ok:false,error:"Mot de passe incompatible ou identique."},400)
 const receiptId=randomUUID();changes.push({credentialId:c.id,mailboxId:c.mailbox_id,expectedUpdatedAt:c.updated_at,expectedOldPassword:c.password_ref,newPassword:next,receiptId,encryptedBackup:seal(c.password_ref,receiptId,k)})
 }
 const {data,error}=await db.rpc("email_os_replace_mailbox_credentials_r1",{p_batch_id:batch,p_actor:auth.userId,p_operation:b.operation,p_changes:changes})
 if(error)return response({ok:false,error:"Transaction non confirmée. Actualisez avant de réessayer."},409)
 return response({ok:true,data:{batchId:batch,updated:Number(data),authenticationVerified:false}})
 }catch{return response({ok:false,error:"Opération non confirmée. Actualisez avant de réessayer."},500)}
}
