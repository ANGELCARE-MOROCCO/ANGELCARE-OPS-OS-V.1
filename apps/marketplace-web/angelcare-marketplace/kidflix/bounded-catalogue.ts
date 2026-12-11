/** Preserve result order, continue on individual page failure, and bound DB fanout. */
export async function settledCataloguePages<T,R>(pages:readonly T[],load:(page:T)=>Promise<R>,limit=4):Promise<PromiseSettledResult<R>[]>{
 const result:PromiseSettledResult<R>[]=new Array(pages.length);
 let next=0;const count=Math.min(pages.length,Math.max(1,Math.min(8,Math.floor(limit)||4)));
 await Promise.all(Array.from({length:count},async()=>{while(next<pages.length){const i=next++;try{result[i]={status:"fulfilled",value:await load(pages[i])}}catch(reason){result[i]={status:"rejected",reason}}}}));
 return result;
}
