import homeStyles from '../../angelcare-marketplace/homepage-living-marketplace/immersive/immersive.module.css'
import storefrontStyles from '../../angelcare-marketplace/storefront-immersive/storefront.module.css'
import {useState} from 'react'
import {createRoot} from 'react-dom/client'
import {dispatchCommercialCards} from '../../angelcare-marketplace/approved-cards/CommercialCardDispatcher'
import {ApprovedOfferCard} from '../../angelcare-marketplace/approved-cards/ApprovedOfferCard'
import type {CardItem} from '../../angelcare-marketplace/approved-cards/model'
import type {CatalogLocale} from '../../angelcare-marketplace/catalog-discovery/types'
import fixtures from './fixtures.cjs'
declare global {interface Window {__cardCalls:string[];__cardFixtures:CardItem[]}}
window.__cardCalls=[]
window.__cardFixtures=fixtures
const planner=dispatchCommercialCards([{natural:610,compact:0,density:'tall'},{natural:420,compact:285,density:'compact'},{natural:415,compact:285,density:'compact'}],3,false)
if(planner.length!==3||!planner[1].compact||!planner[2].compact||planner[1].column!==planner[2].column||planner[2].top+planner[2].height!==610)throw Error('R3 dispatcher pairing invariant')
function TestCard({item,locale}:{item:CardItem;locale:CatalogLocale}){const [saved,setSaved]=useState(false),[compared,setCompared]=useState(false);if(new URLSearchParams(location.search).has('unmanaged'))return <ApprovedOfferCard item={item} locale={locale}/>;return <ApprovedOfferCard item={item} locale={locale} saved={saved} compared={compared} onSave={()=>{window.__cardCalls.push('save:'+item.id);setSaved(v=>!v)}} onCompare={()=>{window.__cardCalls.push('compare:'+item.id);setCompared(v=>!v)}}/>}
const params=new URLSearchParams(location.search),rail=params.get('rail'),locale=(params.get('locale')||'fr') as CatalogLocale,only=params.get('card'),rows=(fixtures as CardItem[]).filter(row=>!only||row.id===only)
const sparse=(id:string,name:string):CardItem=>({...fixtures[1],id,name,slug:id,metadata:{experience_schema_key:'home-childcare-punctual',card_attributes:{duration:'8h|12h|24h'}},price_mode:'starting_from',price_amount:400})
const mixed=params.has('mixed')?[fixtures[1],sparse('compact-a','Babysitting avancé'),sparse('compact-b','Babysitting urgence'),fixtures[0]] as CardItem[]:rows
const cards=mixed.map(item=><TestCard key={item.id} item={{...item,media_url:'/photo-'+(item.id.startsWith('compact-')?'service':item.id)+'.jpg'}} locale={locale}/>)
createRoot(document.getElementById('root')!).render(<main style={{display:'grid',gridTemplateColumns:only?'1fr':rail?'1fr':'repeat(auto-fit,minmax(280px,1fr))',gap:12,maxWidth:only?'1000px':undefined,margin:'auto',alignItems:'stretch'}}>{rail?<section className={rail==='home'?homeStyles.rail:storefrontStyles.rail}>{cards}</section>:cards}</main>)
