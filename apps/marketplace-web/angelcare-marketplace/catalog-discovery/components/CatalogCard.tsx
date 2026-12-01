'use client'
import {LiveExperienceSlot} from '../../live-experience-command/components/LiveExperienceSlot'
import {ApprovedOfferCard} from '../../approved-cards/ApprovedOfferCard'
import type {CatalogLocale,DiscoveryItem} from '../types'
import type {StudioAttributionContext} from '../../studio-attribution/types'
import {studioAttributionForInteraction,withStudioAttributionHref} from '../../studio-attribution/context'
export function CatalogCard({item,locale,variant='standard',attribution}:{item:DiscoveryItem;locale:CatalogLocale;variant?:'standard'|'wide'|'editorial';attribution?:StudioAttributionContext}){const effective=attribution?studioAttributionForInteraction(attribution,{itemId:item.id,itemSlug:item.slug}):undefined;const native=`/angelcare-marketplace/${locale}/marketplace/item/${encodeURIComponent(item.slug)}`;const href=effective?withStudioAttributionHref(native,effective):native;return <ApprovedOfferCard item={item} locale={locale} href={href} dataAttributes={{'data-variant':variant,'data-kind':item.kind}} attribution={<LiveExperienceSlot name={item.kind==='service'?'service_card':'product_card'} itemId={item.id}/>}/>}
