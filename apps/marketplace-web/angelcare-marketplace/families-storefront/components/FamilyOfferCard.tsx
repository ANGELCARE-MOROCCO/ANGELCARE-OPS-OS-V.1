'use client'
import type {CatalogLocale,DiscoveryItem} from '../../catalog-discovery/types'
import {ApprovedOfferCard} from '../../approved-cards/ApprovedOfferCard'
import {familyDetailHref} from '../experience'
export function FamilyOfferCard({item,locale,saved,pending,onSave}:{item:DiscoveryItem;locale:CatalogLocale;saved:boolean;pending:boolean;onSave:(item:DiscoveryItem)=>void}){return <ApprovedOfferCard item={item} locale={locale} href={familyDetailHref(locale,item)} saved={saved} busy={pending} onSave={()=>onSave(item)} dataAttributes={{'data-family-offer':item.id}}/>}
