'use server'
import {createServiceClient} from '@/lib/supabase/server'
import {distributionArgs} from '../one-world-currency/distribution-runtime'
export async function resolveBDReferences(keys:string[]){
 if(!Array.isArray(keys)||keys.length>80||keys.some(k=>typeof k!=='string'||! /^(product|service|academy|b2b):[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(k)))throw Error('BD_LOOKUP_INVALID')
 if(!keys.length)return []
 const db=await createServiceClient()
 const ids=[...new Set(keys.map(k=>k.split(':')[1]))]
 const allowed=await db.rpc('ac_owc_discovery_r5',await distributionArgs(null,null,true)).select('id').in('id',ids)
 if(allowed.error)throw Error('BD_VISIBILITY_UNAVAILABLE')
 const visible=[...new Set((Array.isArray(allowed.data)?allowed.data:allowed.data?[allowed.data]:[]).map((x:{id:unknown})=>String(x.id)))]
 if(!visible.length)return []
 const r=await db.from('ac_bd_public_r1').select('lookup_key,reference').in('lookup_key',keys).in('entity_id',visible)
 if(r.error)throw Error('BD_REFERENCE_UNAVAILABLE')
 return (r.data||[]).map(x=>({lookup_key:String(x.lookup_key),reference:String(x.reference)}))
}
