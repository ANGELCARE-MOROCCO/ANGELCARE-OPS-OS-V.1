const API='/api/angelcare-marketplace/admin/sanila/imagery'
async function request<T>(url:string,init?:RequestInit):Promise<T>{const r=await fetch(url,{cache:'no-store',...init,signal:AbortSignal.timeout(60000)});const j=await r.json().catch(()=>({}));if(!r.ok||!j.ok)throw Error(j.error||'SANILA imagery unavailable');return j.data}
export function query<T=any>(params:Record<string,unknown>):Promise<T>{return request(API+'?'+new URLSearchParams(Object.entries(params).map(([k,v])=>[k,String(v)])))}
export function mutate<T=any>(command:Record<string,unknown>):Promise<T>{return request(API,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(command)})}
