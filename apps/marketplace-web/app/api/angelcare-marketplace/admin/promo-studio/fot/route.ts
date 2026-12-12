import {requireMarketplaceApiContext} from '@/angelcare-marketplace/auth/context'
import {canPromo} from '@/angelcare-marketplace/promo-studio/access'
import {list,media} from '@/angelcare-marketplace/promo-studio/repository'
import {WORLDS,PAGES,validSlot,slots,type World} from '@/angelcare-marketplace/promo-studio/model'
import {FOT} from '@/angelcare-marketplace/promo-studio/fot-catalog'
import {renderFot,zipFiles} from '@/angelcare-marketplace/promo-studio/fot-pdf'
import type {FotInput,Meta} from '@/angelcare-marketplace/promo-studio/fot-data'
import {createServiceClient} from '@/lib/supabase/server'
import {apiFailure} from '@/angelcare-marketplace/server/request'
import {MarketplaceError} from '@/angelcare-marketplace/server/errors'
export const dynamic='force-dynamic'
export const runtime='nodejs'
const fail=(s:string):never=>{throw new MarketplaceError('VALIDATION_ERROR',s)}
function date(s:string|null,fallback:Date){if(!s)return fallback;if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return fail('Date UTC invalide');const d=new Date(s+'T00:00:00Z');if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==s)return fail('Date UTC invalide');return d}
export async function GET(request:Request){
 try{
 const c=await requireMarketplaceApiContext('marketplace.admin.access')
 if(!canPromo(c))throw new MarketplaceError('FORBIDDEN','Accès plateforme requis.')
 const q=new URL(request.url).searchParams,mode=q.get('mode')||'blank',id=q.get('id')||'all',kind=q.get('kind')||'pdf'
 if(!['blank','native','target'].includes(mode)||!['pdf','zip'].includes(kind)||id!=='all'&&!FOT.some(x=>x.id===id))return fail('Document ou mode invalide')
 const world=(q.get('world')||undefined) as World|undefined,page=q.get('page')||undefined,slot=q.get('slot')||undefined,campaign=q.get('campaign')||undefined
 if(world&&!WORLDS.includes(world)||page&&(!world||!PAGES[world].includes(page))||slot&&(!world||!validSlot(world,slot)||page&&!slots(world,page).includes(slot))||campaign&&!/^[0-9a-f-]{36}$/i.test(campaign))return fail('Périmètre invalide')
 if(mode==='target'&&!world&&!campaign)return fail('Choisir un monde ou une campagne')
 const at=new Date(),from=date(q.get('from'),new Date(Date.UTC(at.getUTCFullYear(),0,1))),to=date(q.get('to'),new Date(Date.UTC(at.getUTCFullYear()+1,0,1)))
 if(+to<=+from||+to-+from>366*86400000)return fail('Période UTC : 1–366 jours, fin exclusive')
 let rows=mode==='blank'?[]:(await list(world)).filter(e=>(!page||e.slot.startsWith(page+'.'))&&(!slot||e.slot===slot))
 const chosen=campaign?rows.find(e=>e.id===campaign):undefined
 if(campaign&&mode!=='blank'&&!chosen)return fail('Campagne introuvable dans ce périmètre')
 if(chosen)rows=rows.filter(e=>e.world===chosen.world)
 const ids=[...new Set(rows.flatMap(e=>[...e.cards.flatMap(c=>c.map(a=>a.id)),...(e.motion?.inserts||[]).map(i=>i.asset.id)]))],metadata:Meta[]=[]
 const eligible=ids.length?await media(ids):new Map()
 if(ids.length){const db=await createServiceClient();for(let i=0;i<ids.length;i+=100){const {data,error}=await db.from('angelcare_marketplace_media_assets').select('id,public_url,desktop_url,file_name,mime_type,status,rights_status,license_type,rights_expires_at').in('id',ids.slice(i,i+100));if(error)throw error;metadata.push(...(data||[]) as Meta[])}}
 const input:FotInput={mode:mode as FotInput['mode'],world:world||chosen?.world,page,slot,campaign,from,to,at,rows,metadata,eligible:new Set(eligible.keys())}
 const specs=id==='all'?FOT:FOT.filter(x=>x.id===id)
 const bytes=kind==='zip'?zipFiles(await Promise.all(specs.map(async s=>({name:s.id+'.pdf',data:await renderFot([s],input)})))):await renderFot(specs,input)
 const filename=(id==='all'?'ANGELCARE-PROMO-FOT-R01':id)+'-'+mode+'.'+kind
 return new Response(new Uint8Array(bytes),{headers:{'content-type':kind==='zip'?'application/zip':'application/pdf','content-disposition':(kind==='zip'||q.get('download')==='1'?'attachment':'inline')+'; filename="'+filename+'"','cache-control':'private, no-store','x-content-type-options':'nosniff'}})
 }catch(e){return apiFailure(e)}
}
