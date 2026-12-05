import 'server-only';
import {createClient} from '@supabase/supabase-js';
import {getSupabaseEnv} from '@/lib/supabase/env';
import {dependencyError} from './http';
import {PublicReadCache} from './public-read-cache-r25';

// Never share the cookie-bound client, saved records, applications, account or command RPCs.
type PublicReadName='jobkix_search'|'jobkix_public_employers'|'jobkix_public_geography'|'jobkix_public_taxonomy';
const publicReads=new Set<string>(['jobkix_search','jobkix_public_employers','jobkix_public_geography','jobkix_public_taxonomy']);
const requestedTtl=Number(process.env.JOBKIX_PUBLIC_LIST_CACHE_MS??5000);
const cache=new PublicReadCache(Number.isFinite(requestedTtl)?Math.min(5000,Math.max(0,requestedTtl)):5000);
function createAnonymousClient(){
 const env=getSupabaseEnv();if(!env.url||!env.anonKey)throw Error('Public Supabase configuration missing');
 return createClient(env.url,env.anonKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:'no-store'})}});
}
let client:ReturnType<typeof createAnonymousClient>|undefined;
function anon(){
 if(!client)client=createAnonymousClient();
 return client;
}
function canonical(v:unknown):string{
 if(v===null||typeof v!=='object')return JSON.stringify(v)??'null';
 if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';
 const x=v as Record<string,unknown>;
 return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
}
export async function publicReadR25(name:PublicReadName,args:Record<string,unknown>):Promise<unknown>{
 if(!publicReads.has(name))throw Error('PUBLIC_READ_NOT_ALLOWED');
 try{return await cache.read(name+':'+canonical(args),async()=>{
   const result=await anon().rpc(name,args);
   if(result.error)throw result.error;
   return result.data;
 })}catch(e){throw dependencyError(e)}
}
