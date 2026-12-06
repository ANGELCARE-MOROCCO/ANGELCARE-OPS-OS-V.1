import {requireMarketplaceApiContext} from '@/angelcare-marketplace/auth/context'
import {assertAdminLoginSameOrigin} from '@/angelcare-marketplace/auth/admin/admin-auth'
import {canPromo} from '@/angelcare-marketplace/promo-studio/access'
import {list,save} from '@/angelcare-marketplace/promo-studio/repository'
import {bootstrap} from '@/angelcare-marketplace/digital-customer-experience/repository'
import {apiFailure} from '@/angelcare-marketplace/server/request'
import {MarketplaceError} from '@/angelcare-marketplace/server/errors'
export const dynamic='force-dynamic'
async function context(){const c=await requireMarketplaceApiContext('marketplace.admin.access');if(!canPromo(c))throw new MarketplaceError('FORBIDDEN','Accès plateforme requis.');return {...c,tenantId:null,territoryId:null}}
const ok=(data:unknown)=>Response.json({data},{headers:{'cache-control':'private, no-store'}})
export async function GET(r:Request){try{const c=await context();if(new URL(r.url).searchParams.get('op')==='bootstrap')return ok(await bootstrap(c));return ok(await list())}catch(e){return apiFailure(e)}}
export async function POST(r:Request){try{const c=await context();if(!r.headers.get('origin')||!assertAdminLoginSameOrigin(r)||r.headers.get('sec-fetch-site')==='cross-site')throw new MarketplaceError('FORBIDDEN','Origine interdite.');const raw=await r.text();if(raw.length>2000000)throw new MarketplaceError('VALIDATION_ERROR','Lot trop volumineux.');let body;try{body=JSON.parse(raw)}catch{throw new MarketplaceError('VALIDATION_ERROR','JSON invalide.')}return ok(await save(body?.rows,c.actor.email||c.actor.displayName))}catch(e){return apiFailure(e)}}
