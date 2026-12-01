'use client'
import type {CatalogLocale,DiscoveryItem} from '../../catalog-discovery/types'
import {ApprovedOfferCard} from '../../approved-cards/ApprovedOfferCard'
import {serviceDetailHref,serviceGroup} from '../experience'
export type ServiceCardProps={item:DiscoveryItem;locale:CatalogLocale;saved:boolean;compared:boolean;busy:boolean;onSelect:(item:DiscoveryItem,type:'saved'|'compare')=>void;onPreview:(item:DiscoveryItem)=>void}
export function ServiceCard({item,locale,saved,compared,busy,onSelect,onPreview}:ServiceCardProps){return <ApprovedOfferCard item={item} locale={locale} href={serviceDetailHref(locale,item)} saved={saved} compared={compared} busy={busy} onSave={()=>onSelect(item,'saved')} onCompare={()=>onSelect(item,'compare')} onPreview={()=>onPreview(item)} dataAttributes={{'data-service-card':item.id,'data-group':serviceGroup(item)}}/>}
