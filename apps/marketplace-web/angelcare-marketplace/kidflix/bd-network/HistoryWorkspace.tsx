"use client";
import {useEffect,useState} from "react";
import {bdCall} from "./client";
import css from "../../bd-network/workspace.module.css";
type Receipt={id:string;actor:string;operation:string;created_at:string;result:Record<string,unknown>};
type Page={rows:Receipt[];total:number};
export default function HistoryWorkspace(){
 const [page,setPage]=useState(0),[size,setSize]=useState(100),[data,setData]=useState<Page|null>(null),[error,setError]=useState(""),[refresh,setRefresh]=useState(0);
 useEffect(()=>{let live=true;bdCall<Page>("history",{page,size}).then(v=>{if(live){setData(v);setError("")}}).catch(e=>{if(live)setError(String(e.message||e))});return()=>{live=false}},[page,size,refresh]);
 return <section className={css.ruleRoot}><header className={css.ruleHead}><h2>Historique opérationnel · BD Network KidFlix</h2><button onClick={()=>setRefresh(n=>n+1)}>Actualiser</button></header>{error?<p role="alert">{error}</p>:null}<div className={css.ruleTable}><table><thead><tr><th>UTC</th><th>Action</th><th>Opérateur</th><th>Référence / reçu</th><th>Résultat</th></tr></thead><tbody>{data?.rows.map(r=><tr key={r.id}><td>{r.created_at}</td><td>{r.operation}</td><td>{r.actor}</td><td>{r.id}</td><td>{JSON.stringify(r.result)}</td></tr>)}</tbody></table></div><footer className={css.pager}><span>{data?.total??"—"} · {page+1}</span><select value={size} onChange={e=>{setSize(Number(e.target.value));setPage(0)}}>{[20,100,1000].map(n=><option key={n}>{n}</option>)}</select><button disabled={page===0} onClick={()=>setPage(n=>n-1)}>Précédent</button><button disabled={(page+1)*size>=(data?.total??0)} onClick={()=>setPage(n=>n+1)}>Suivant</button></footer></section>
}
