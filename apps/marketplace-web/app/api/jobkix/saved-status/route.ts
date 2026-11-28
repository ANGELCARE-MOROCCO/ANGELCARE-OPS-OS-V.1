import { createUserClient } from '@/lib/supabase/server';
import { requireJobkixSession } from '@/angelcare-marketplace/jobkix/server/identity';
import { PRIVATE_HEADERS, failure, dependencyError } from '@/angelcare-marketplace/jobkix/server/http';
import { uuid } from '@/angelcare-marketplace/jobkix/validation';
import { JobkixFault } from '@/angelcare-marketplace/jobkix/contracts';
export const dynamic='force-dynamic';
export async function GET(request:Request){
  try{
    const session=await requireJobkixSession();if(session.pathway!=='candidate')throw new JobkixFault('FORBIDDEN');
    const query=new URL(request.url).searchParams;if(query.getAll('ids').length!==1)throw new JobkixFault('INVALID_INPUT');
    const raw=(query.get('ids')||'').split(',');if(raw.length<1||raw.length>50)throw new JobkixFault('INVALID_INPUT');
    const ids=[...new Set(raw.map(id=>uuid(id)))],db=await createUserClient();
    const rows=await Promise.all(['jobkix_saved_jobs','jobkix_r3_external_saved'].map(table=>db.from(table).select('vacancy_id,saved,version,collection').eq('user_id',session.userId).in('vacancy_id',ids)));
    for(const result of rows)if(result.error)throw dependencyError(result.error);
    const found=rows.flatMap(result=>result.data||[]);
    return Response.json({ok:true,items:ids.map(id=>{const row=found.find(value=>value.vacancy_id===id);return {id,saved:row?.saved===true,version:row?.version||0,collection:row?.collection||'default'};})},{headers:PRIVATE_HEADERS});
  }catch(error){return failure(error);}
}
