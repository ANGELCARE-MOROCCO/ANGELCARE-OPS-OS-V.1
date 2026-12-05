import {requireMarketplaceApiContext} from '@/angelcare-marketplace/auth/context'
import {rights,authorize} from '@/angelcare-marketplace/digital-customer-experience/repository'
import {imageryRead,imageryCommand} from '@/angelcare-marketplace/sanila-admin/imagery/service'
export const dynamic='force-dynamic'
export const runtime='nodejs'
async function context(){const c=await requireMarketplaceApiContext('marketplace.public.inquiries.manage');authorize(c,'view');if(c.tenantId||c.territoryId)throw Error('Select the global platform workspace for SANILA public imagery.');return c}
const response=(data:unknown)=>Response.json({ok:true,data},{headers:{'Cache-Control':'no-store'}})
const fail=(e:unknown)=>Response.json({ok:false,error:e instanceof Error?e.message:'SANILA imagery unavailable'},{status:400,headers:{'Cache-Control':'no-store'}})
export async function GET(r:Request){try{const c=await context(),q=new URL(r.url).searchParams;if(q.get('op')==='bootstrap')return response({id:c.actor.id,rights:rights(c)});return response(await imageryRead(c,q.get('page')||'accueil',q.get('history')==='true'))}catch(e){return fail(e)}}
export async function POST(r:Request){try{const c=await context();return response(await imageryCommand(c,await r.json()))}catch(e){return fail(e)}}
