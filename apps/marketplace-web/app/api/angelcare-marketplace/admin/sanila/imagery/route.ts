import { assertAdminLoginSameOrigin } from '@/angelcare-marketplace/auth/admin/admin-auth';
import {requireMarketplaceApiContext} from '@/angelcare-marketplace/auth/context'
import {rights,authorize,native} from '@/angelcare-marketplace/digital-customer-experience/repository'
import {isId} from '@/angelcare-marketplace/digital-customer-experience/model'
import {imageryRead,imageryCommand} from '@/angelcare-marketplace/sanila-admin/imagery/service'
import {MarketplaceError} from '@/angelcare-marketplace/server/errors'
import {apiFailure} from '@/angelcare-marketplace/server/request'
export const dynamic='force-dynamic'
export const runtime='nodejs'
async function context(){const c=await requireMarketplaceApiContext('marketplace.public.inquiries.manage');authorize(c,'view');if(c.tenantId||c.territoryId)throw new MarketplaceError('FORBIDDEN','Select the global platform workspace for SANILA public imagery.');return c}
function privateResponse(r:Response){r.headers.set('Cache-Control','private, no-store');r.headers.set('Vary','Cookie');return r}
const response=(data:unknown)=>privateResponse(Response.json({ok:true,data}))
export async function GET(r:Request){try{const c=await context(),q=new URL(r.url).searchParams;if(q.get('op')==='bootstrap')return response({id:c.actor.id,rights:rights(c)});if(q.get('op')==='native'){const id=q.get('id');if(q.get('type')!=='media'||!isId(id))throw new MarketplaceError('VALIDATION_ERROR','Choose a native media asset.');return response(await native(c,'media',{id}));}return response(await imageryRead(c,q.get('page')||'accueil',q.get('history')==='true'))}catch(e){return privateResponse(apiFailure(e))}}
export async function POST(r:Request){try{const c=await context();if(!r.headers.get('origin')||!assertAdminLoginSameOrigin(r)||r.headers.get('sec-fetch-site')==='cross-site')throw new MarketplaceError('FORBIDDEN','Cross-origin admin mutation refused.');if(!r.headers.get('content-type')?.includes('application/json'))throw new MarketplaceError('VALIDATION_ERROR','Expected JSON.');const raw=await r.text();if(new TextEncoder().encode(raw).length>5*1024*1024)throw new MarketplaceError('VALIDATION_ERROR','Imagery command is too large.');let command;try{command=JSON.parse(raw)}catch{throw new MarketplaceError('VALIDATION_ERROR','Invalid JSON.')}if(!command||typeof command!=='object'||Array.isArray(command)||typeof command.action!=='string')throw new MarketplaceError('VALIDATION_ERROR','An imagery command object is required.');return response(await imageryCommand(c,command))}catch(e){return privateResponse(apiFailure(e))}}
