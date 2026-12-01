import homeStyles from '../../angelcare-marketplace/homepage-living-marketplace/immersive/immersive.module.css'
import storefrontStyles from '../../angelcare-marketplace/storefront-immersive/storefront.module.css'
import {useState} from 'react'
import {createRoot} from 'react-dom/client'
import {ApprovedOfferCard} from '../../angelcare-marketplace/approved-cards/ApprovedOfferCard'
import type {CardItem} from '../../angelcare-marketplace/approved-cards/model'
import type {CatalogLocale} from '../../angelcare-marketplace/catalog-discovery/types'
import fixtures from './fixtures.cjs'
declare global {interface Window {__cardCalls:string[];__cardFixtures:CardItem[]}}
window.__cardCalls=[]
window.__cardFixtures=fixtures
function TestCard({item,locale}:{item:CardItem;locale:CatalogLocale}){const [saved,setSaved]=useState(false),[compared,setCompared]=useState(false);if(new URLSearchParams(location.search).has('unmanaged'))return <ApprovedOfferCard item={item} locale={locale}/>;return <ApprovedOfferCard item={item} locale={locale} saved={saved} compared={compared} onSave={()=>{window.__cardCalls.push('save:'+item.id);setSaved(v=>!v)}} onCompare={()=>{window.__cardCalls.push('compare:'+item.id);setCompared(v=>!v)}}/>}
const params=new URLSearchParams(location.search),rail=params.get('rail'),locale=(params.get('locale')||'fr') as CatalogLocale,only=params.get('card'),rows=(fixtures as CardItem[]).filter(row=>!only||row.id===only)
const cards=rows.map(item=><TestCard key={item.id} item={{...item,media_url:'/photo-'+item.id+'.jpg'}} locale={locale}/>)
createRoot(document.getElementById('root')!).render(<main style={{display:'grid',gridTemplateColumns:only?'1fr':rail?'1fr':'repeat(auto-fit,minmax(280px,1fr))',gap:12,maxWidth:only?'1000px':undefined,margin:'auto',alignItems:'stretch'}}>{rail?<section className={rail==='home'?homeStyles.rail:storefrontStyles.rail}>{cards}</section>:cards}</main>)
