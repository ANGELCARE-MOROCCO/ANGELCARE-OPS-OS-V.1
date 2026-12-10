"use client";
const endpoint="/api/angelcare-marketplace/admin/digital-customer-experience/bd-network-kidflix/r2";
export async function bdCall<T>(action:string,payload:Record<string,unknown>={},write=false):Promise<T>{
 const query=new URLSearchParams({action,...(!write?{payload:JSON.stringify(payload)}:{})});
 const r=await fetch(endpoint+"?"+query,{cache:"no-store",credentials:"same-origin",...(write?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,...payload})}:{})});
 const result=await r.json();if(!r.ok||result.error)throw Error(result.error?.message||"BD Network unavailable");
 if(write&&action!=="export"){try{localStorage.setItem("kidflix.bd.revision",String(Date.now()))}catch{}window.dispatchEvent(new Event("kidflix:bd-changed"));}
 return result.data as T;
}
