import {createServiceClient,createUserClient} from '@/lib/supabase/server'
import {requireCustomerContext} from '@/angelcare-marketplace/customer-commerce/customer-auth'
import {requireCustomerSameOrigin} from '@/angelcare-marketplace/customer-commerce/customer-access-api'
import {customerCallbackUrl} from '@/angelcare-marketplace/customer-commerce/customer-auth-links'
import {MarketplaceError} from '@/angelcare-marketplace/server/errors'
import {apiFailure,parseJsonObject} from '@/angelcare-marketplace/server/request'
import {uuid} from '@/angelcare-marketplace/emailing-center/r8-contract'
export const dynamic='force-dynamic'
export const runtime='nodejs'
const ok=(data:unknown)=>Response.json({data},{headers:{'cache-control':'private, no-store'}})
const invalid=()=>new MarketplaceError('VALIDATION_ERROR','Opération de correction invalide.')
export async function POST(request:Request){
 const rid=crypto.randomUUID()
 try{
 requireCustomerSameOrigin(request)
 const context=await requireCustomerContext(),body=await parseJsonObject(request)
 const db=await createServiceClient(),client=await createUserClient(),op=body.op
 if(body.id!=null&&!uuid(body.id))throw invalid()
 const id:string|null=typeof body.id==='string'?body.id:null
 async function step(name:string,key:string|null=id,result:string|null=null){
 const r=await db.rpc('ac_ec_r8_change_step',{p_customer:context.account.id,p_auth:context.authUserId,p_id:key,p_step:name,p_result:result})
 if(r.error)throw new MarketplaceError('CONFLICT',/^R8_[A-Z_]+$/.test(r.error.message)?r.error.message:'Correction indisponible.')
 return r.data
 }
 if(op==='status')return ok(await step('status',null))
 if(!id||!['challenge','verify','cancel'].includes(String(op)))throw invalid()
 if(op==='cancel')return ok(await step('cancel',id as string))
 const target='/angelcare-marketplace/'+context.locale+'/account/email-correction'
 const callback=customerCallbackUrl(new Request('https://my.angelcarehub.com'),context.locale,'magic',target)
 if(new URL(callback).origin!=='https://my.angelcarehub.com')throw new MarketplaceError('CONFIGURATION_ERROR','Origine Auth non autorisée.')
 if(op==='challenge'){
 const r=await step('reserve_challenge',id as string)
 let result='unknown'
 try{const x=await client.auth.signInWithOtp({email:r.previous_email,options:{shouldCreateUser:false,emailRedirectTo:callback}});result=x.error?(x.error.status&&x.error.status>=400&&x.error.status<500?'rejected':'unknown'):'accepted'}catch{/* never auto-replay */}
 return ok(await step('finish_challenge',id as string,result))
 }
 if(body.confirm!==true||typeof body.token!=='string'||!/^[0-9]{6}$/.test(body.token))throw invalid()
 const r=await step('status',id as string)
 if(!r||!['challenge_sent','challenge_unknown','challenge_reserved'].includes(r.state)||!r.challenge_at||Date.now()-Date.parse(r.challenge_at)>300000)throw new MarketplaceError('CONFLICT','Code expiré ou demande indisponible.')
 // This code is only passed to native Auth; it is never persisted or returned.
 const verified=await client.auth.verifyOtp({email:r.previous_email,token:body.token,type:'email'})
 if(verified.error||!verified.data.session||verified.data.user?.id!==context.authUserId||verified.data.user.email?.toLowerCase()!==r.previous_email||!verified.data.user.email_confirmed_at)throw new MarketplaceError('AUTHENTICATION_REQUIRED','Code invalide ou expiré.')
 const reserved=await step('reserve_change',id as string)
 let result='unknown'
 try{const x=await client.auth.updateUser({email:reserved.proposed_email},{emailRedirectTo:callback});result=x.error?(x.error.status&&x.error.status>=400&&x.error.status<500?'rejected':'unknown'):'accepted'}catch{/* no blind retry */}
 await step('finish_change',id as string,result)
 return ok(await step('status',id as string))
 }catch(e){const response=apiFailure(e,rid);response.headers.set('cache-control','private, no-store');return response}
}
