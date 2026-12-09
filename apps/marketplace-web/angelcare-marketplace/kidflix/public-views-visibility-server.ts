import "server-only";
import {createServiceClient} from "@/lib/supabase/server";
// The same single persisted display bit serves all languages and all KidFlix cards.
// Collection, counters, historical estimate eligibility and release records never depend on it.
export async function readPublicViewsVisibility():Promise<boolean>{
 const db=await createServiceClient();
 const {data,error}=await db.rpc("ac_kidflix_public_views_visibility").abortSignal(AbortSignal.timeout(4000));
 if(error||typeof data!=="boolean")throw Error("KIDFLIX_VIEWS_VISIBILITY_UNAVAILABLE");
 return data;
}
export async function writePublicViewsVisibility(visible:boolean):Promise<boolean>{
 const db=await createServiceClient();
 const {data,error}=await db.rpc("ac_kidflix_set_public_views_visibility",{p_visible:visible}).abortSignal(AbortSignal.timeout(5000));
 if(error||data!==visible)throw Error("KIDFLIX_VIEWS_VISIBILITY_WRITE_FAILED");
 return data;
}
