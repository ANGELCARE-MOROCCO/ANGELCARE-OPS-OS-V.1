import 'server-only'
import {unstable_cache} from 'next/cache'
import {createServiceClient} from '@/lib/supabase/server'
export const OWC_PUBLIC_TAG='angelcare-one-world-r4'
const readMarkets=unstable_cache(async()=>{
 const db=await createServiceClient()
 const {data,error}=await db.from('ac_owc_market_projection_r4').select('code,currency,enabled,mode,pricing_currency,stale,allow_stale_display,effective_rate')
 if(error)throw error
 return data||[]
},['angelcare-one-world-market-projection-r4'],{tags:[OWC_PUBLIC_TAG],revalidate:30})
export async function publicCurrency(country:string|null){
 const empty={currency:null,pricingCurrency:null,effectiveRate:null,mode:'shadow',stale:false}
 try{
  const rows=await readMarkets(),policy=rows.find(x=>x.code===country),config=rows[0]
  if(!config)return empty
  const original={currency:config.pricing_currency,pricingCurrency:config.pricing_currency,effectiveRate:null,mode:config.mode,stale:false}
  if(config.mode!=='live'||!policy?.enabled||!policy.effective_rate||Number(policy.effective_rate)<=0||policy.stale&&!policy.allow_stale_display)return original
  return {currency:policy.currency,pricingCurrency:config.pricing_currency,effectiveRate:String(policy.effective_rate),mode:config.mode,stale:policy.stale}
 }catch{return empty}
}
