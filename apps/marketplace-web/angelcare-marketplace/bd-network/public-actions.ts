'use server'
import {createServiceClient} from '@/lib/supabase/server'
import {distributionArgs} from '../one-world-currency/distribution-runtime'
import {BD_VISUAL_FIELDS,bdVisualActive,normalizeBDVisual} from './visual'
import {validCounterMode} from './counter'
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

// Read only the existing public projections. The revision fence rejects a
// publication occurring between reads; all R1 writers advance this revision.
export async function resolveBDPublicIdentity(keys:string[]){
 if(!Array.isArray(keys)||keys.length<1||keys.length>80||keys.some(k=>typeof k!=='string'||! /^(product|service|academy|b2b):[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(k)))throw Error('BD_LOOKUP_INVALID')
 const db=await createServiceClient()
 const revision=async()=>{const r=await db.from('ac_bd_revision_r1').select('revision').eq('singleton',true).single();if(r.error||r.data?.revision==null)throw Error('BD_REVISION_UNAVAILABLE');return String(r.data.revision)}
 for(let attempt=0;attempt<3;attempt++){
  const before=await revision()
  const [rows,visualRow,counterRow]=await Promise.all([
   resolveBDReferences(keys),
   db.from('ac_bd_visual_public_r1').select(BD_VISUAL_FIELDS).maybeSingle(),
   db.from('ac_bd_counter_public_r1').select('mode').eq('scope','catalogue').single()
  ])
  if(visualRow.error)throw Error('BD_VISUAL_PUBLIC_UNAVAILABLE')
  if(counterRow.error||!validCounterMode(counterRow.data?.mode))throw Error('BD_COUNTER_PUBLIC_UNAVAILABLE')
  const visual=visualRow.data?normalizeBDVisual(visualRow.data):null
  const after=await revision()
  if(before===after)return {revision:after,rows,visual:bdVisualActive(visual)?visual:null,mode:counterRow.data.mode}
 }
 throw Error('BD_PUBLIC_REVISION_CHANGED')
}
