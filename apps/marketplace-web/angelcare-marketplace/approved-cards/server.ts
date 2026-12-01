import 'server-only'
import type {createServiceClient} from '@/lib/supabase/server'
import type {DiscoveryItem} from '../catalog-discovery/types'
import {projectCardAttributes,object} from './model'
/** Batch once per result set; never a database request per rendered card.
 * Rows are already public/territory-filtered by the native query. Recheck
 * publication here and serialize only the explicit presentation allowlist. */
export async function attachCardAttributes(db:Awaited<ReturnType<typeof createServiceClient>>,items:DiscoveryItem[]):Promise<void>{
 const ids=[...new Set(items.filter(item=>!Object.hasOwn(item.metadata,'card_attributes')).map(item=>item.id))]
 const attributes=new Map<string,Record<string,unknown>>()
 for(let at=0;at<ids.length;at+=100){const result=await db.from('angelcare_marketplace_catalog_items').select('id,attributes').eq('status','published').in('id',ids.slice(at,at+100));if(result.error)throw new Error('Published card attributes could not be loaded');for(const raw of result.data||[]){const row=object(raw);if(typeof row.id==='string')attributes.set(row.id,projectCardAttributes(row.attributes))}}
 for(const item of items){if(Object.hasOwn(item.metadata,'card_attributes'))continue;item.metadata={...item.metadata,card_attributes:{...projectCardAttributes(item.metadata.experience_configuration),...attributes.get(item.id)}}}
}
