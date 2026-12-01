import type {DiscoveryItem,CatalogLocale} from '../../catalog-discovery/types'
import {ApprovedOfferCard} from '../../approved-cards/ApprovedOfferCard'
export function CategoryNativeCard({item,locale,schemaKey}:{item:DiscoveryItem;locale:CatalogLocale;schemaKey?:string}){return <ApprovedOfferCard item={item} locale={locale} dataAttributes={{'data-native-card':schemaKey}}/>}
