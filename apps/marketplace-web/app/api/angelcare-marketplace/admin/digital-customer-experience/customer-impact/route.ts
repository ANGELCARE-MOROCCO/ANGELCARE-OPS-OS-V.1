import {assertAdminLoginSameOrigin} from '@/angelcare-marketplace/auth/admin/admin-auth';
import {requireMarketplaceApiContext} from '@/angelcare-marketplace/auth/context';
import {apiSuccess,apiFailure} from '@/angelcare-marketplace/server/request';
import {MarketplaceError} from '@/angelcare-marketplace/server/errors';
import {createServiceClient} from '@/lib/supabase/server';
import {readPublicViewsVisibility,writePublicViewsVisibility} from '@/angelcare-marketplace/kidflix/public-views-visibility-server';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const reads=new Set(['inventory','jobs','historical','recipes','job','sources','reconciliation','public_views_visibility']);
const writes=new Set(['preview','execute','reverse','recipe','register_source','recover','publish_estimates','withdraw_estimates','set_public_views_visibility']);
function privateResponse(r:Response){r.headers.set('Cache-Control','private, no-store');r.headers.set('Vary','Cookie');return r}
async function run(action:string,body:Record<string,unknown>){
 const c=await requireMarketplaceApiContext(reads.has(action)?'marketplace.digital_experience.view':'marketplace.digital_experience.manage');
 if(action==='public_views_visibility')return privateResponse(apiSuccess({visible:await readPublicViewsVisibility()}));
 if(action==='set_public_views_visibility'){
  if(c.territoryId!=null)throw new MarketplaceError('FORBIDDEN','Global Customer Impact setting requires global scope.');
  if(typeof body.visible!=='boolean')throw new MarketplaceError('VALIDATION_ERROR','Expected boolean visible.');
  return privateResponse(apiSuccess({visible:await writePublicViewsVisibility(body.visible)}));
 }
 const db=await createServiceClient();
 const {data,error}=await db.rpc('ac_kidflix_impact_command_r5',{p_tenant:c.tenantId,p_territory:c.territoryId,p_actor:c.actor.id,p_action:action,p_body:body});
 if(error){const message=String(error.message||'');throw new MarketplaceError('VALIDATION_ERROR',/^KI_[A-Z_0-9]+$/.test(message)?message:'Customer Impact: base indisponible ou données invalides. Vérifiez les migrations SQL 28–35.');}
 return privateResponse(apiSuccess(data));
}
export async function GET(request:Request){try{const q=new URL(request.url).searchParams,action=q.get('action')||'inventory';if(!reads.has(action))throw new MarketplaceError('VALIDATION_ERROR','Action inconnue.');return await run(action,{id:q.get('id')});}catch(e){return privateResponse(apiFailure(e))}}
export async function POST(request:Request){try{await requireMarketplaceApiContext('marketplace.digital_experience.manage');if(!request.headers.get('origin')||!assertAdminLoginSameOrigin(request)||request.headers.get('sec-fetch-site')==='cross-site')throw new MarketplaceError('FORBIDDEN','Cross-origin admin mutation refused.');
 if(!request.headers.get('content-type')?.startsWith('application/json')||Number(request.headers.get('content-length')||0)>16000000)throw new MarketplaceError('VALIDATION_ERROR','Invalid request size or format.');
 const raw=await request.text();if(new TextEncoder().encode(raw).length>16000000)throw new MarketplaceError('VALIDATION_ERROR','Request exceeds 16 MB.');
 const b=JSON.parse(raw);if(!b||typeof b!=='object'||Array.isArray(b)||!writes.has(b.action))throw new MarketplaceError('VALIDATION_ERROR','Action inconnue.');
 return await run(b.action,b);
 }catch(e){return privateResponse(apiFailure(e))}}
