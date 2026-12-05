import 'server-only'
import {createServiceClient} from '@/lib/supabase/server'
import {MarketplaceError} from '../server/errors'
import {formulas} from './distribution-model'
const fail=(cause:unknown)=>new MarketplaceError('INTERNAL_ERROR','ONE WORLD distribution operation failed',{cause})
export async function distributionSnapshot(){
 const db=await createServiceClient()
 const [countries,assignments]=await Promise.all([db.from('ac_owc_countries').select('code,name,region,currency').order('name'),readAll(db,'ac_owc_distribution_r5','*','item_id')])
 if(countries.error)throw fail(countries.error)
 const offers=await readAll(db,'angelcare_marketplace_catalog_items','id,name_fr,name_en,name_ar,kind,slug,price_amount,currency_label,territory_id','id',true)
 return {countries:countries.data||[],offers,assignments}
}
async function readAll(db:Awaited<ReturnType<typeof createServiceClient>>,table:string,fields:string,key:string,published=false){
 const all:Record<string,unknown>[]=[]
 for(let offset=0;;offset+=500){let q=db.from(table).select(fields);if(published)q=q.eq('status','published');const r=await q.order(key).range(offset,offset+499);if(r.error)throw fail(r.error);const page=(r.data||[]) as unknown as Record<string,unknown>[];all.push(...page);if(page.length<500)return all}
}
export async function applyDistribution(input:Record<string,unknown>,actor:string){
 const ids=Array.isArray(input.ids)?[...new Set(input.ids.map(String))]:[],rule=input.rule as Record<string,unknown>|undefined
 if(!ids.length||ids.some(x=>!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x))||!rule||!formulas.some(x=>x[0]===rule.formula))throw new MarketplaceError('VALIDATION_ERROR','Invalid offer selection or distribution rule')
 const r=await (await createServiceClient()).rpc('ac_owc_distribution_apply_r5',{p_ids:ids,p_rule:rule,p_actor:actor});if(r.error)throw fail(r.error);return {updated:Number(r.data)}
}
