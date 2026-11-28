import Link from 'next/link';
import { Database, ShieldCheck, ExternalLink, Clock3, LockKeyhole } from 'lucide-react';
import type { OpsPayload } from './server';
import { metricDomain, METRIC_CONTRACTS } from './metric-contract';
import { getTabSpec } from './TabRegistry';
import { nativeHref } from './contracts';
import css from './metric-workspace.module.css';

/** Four evidence lenses. A historical count is never labelled a prediction or conversion rate. */
export function OperationalMetrics({data,tab,activeView,onViewChange}:{data:OpsPayload;tab:string;activeView:number;onViewChange:(index:number)=>void}){
 const domain=metricDomain(data.workspace,tab),spec=getTabSpec(data.workspace,tab);
 if(!domain||!spec)return null;
 const contract=METRIC_CONTRACTS[domain],metrics=data.metrics?.domain===domain?data.metrics:undefined,states=Object.entries(metrics?.states||{}),max=Math.max(1,...states.map(([,count])=>count));
 const fmt=(count:number)=>new Intl.NumberFormat('en',{numberingSystem:'latn'}).format(count);
 const unavailable=data.metricState==='permission_required'?'This aggregate requires the native '+contract.area+' workspace permission.':data.metricState==='activation_required'?'Apply the reviewed R8 operational read-model migration before using these aggregates.':'The aggregate source could not be read. No zero or successful result is assumed.';
 return <div className={css.workspace} data-jobkix-metric-domain={domain}><nav className={css.lenses} aria-label={tab+' evidence views'}>{spec.lenses.map((label,index)=><button type="button" key={label} aria-pressed={activeView===index} onClick={()=>onViewChange(index)}>{label}</button>)}</nav>
  {!metrics?<div className={css.unavailable} role="status"><LockKeyhole size={22}/><div><h3>Source access and activation</h3><p>{unavailable}</p><Link href={nativeHref(contract.area)}>Open native authority <ExternalLink size={14}/></Link></div></div>:<>
   <div className={css.scope}><Database size={16}/><span>Complete source aggregate · {domain} · Current state of {fmt(metrics.total)} records</span><time dateTime={metrics.asOf}>{new Date(metrics.asOf).toLocaleString('en-GB',{timeZone:'UTC'})} UTC</time></div>
   <p className={css.notice}>{contract.meaning}</p>
   {activeView===0?<><div className={css.stats}><article><small>Source total</small><strong>{fmt(metrics.total)}</strong><span>All records in this authorized source</span></article><article><small>Recorded states</small><strong>{fmt(states.length)}</strong><span>Current state, not cumulative transitions</span></article><article><small>Historical window</small><strong>8 weeks</strong><span>Creation dates · UTC calendar weeks</span></article></div><section className={css.panel}><h3>Recorded state distribution</h3><div className={css.bars}>{states.map(([state,count])=><div key={state}><span>{state.replaceAll('_',' ')}</span><div><i style={{width:Math.max(1,count/max*100)+'%'}}/></div><strong>{fmt(count)}</strong></div>)}</div>{!states.length?<p>No recorded states in this source.</p>:null}</section></>:null}
   {activeView===1?<section className={css.panel}><h3><Clock3 size={17}/> Recorded creation history</h3><p>Records created in the last 8 UTC calendar weeks. This is a historical baseline, not a forecast, retention cohort or acquisition attribution.</p><table><thead><tr><th>Week beginning (UTC)</th><th>Records created</th></tr></thead><tbody>{metrics.createdByWeek.map(row=><tr key={row.week}><td>{row.week}</td><td>{fmt(row.count)}</td></tr>)}</tbody></table>{!metrics.createdByWeek.length?<p>No recorded creations in this window.</p>:null}</section>:null}
   {activeView===2?<section className={css.panel}><h3>Metric definition and evidence limits</h3><dl><div><dt>Current state scope</dt><dd>{metrics.scope}</dd></div><div><dt>History scope</dt><dd>{metrics.historyScope}</dd></div><div><dt>Source meaning</dt><dd>{contract.meaning}</dd></div><div><dt>Private records</dt><dd>No names, email addresses, CVs, file keys, message bodies or search text are projected.</dd></div></dl><p>Advanced outcomes require their own evidence: confirmed hiring, attribution, cohort retention, matching effectiveness, experiments, release identity and backup restoration are not established by these counts.</p></section>:null}
   {activeView===3?<section className={css.panel}><h3><ShieldCheck size={17}/> Native controls and governance</h3><p>Inspection is recorded in the native audit trail. Existing native workspaces remain the owners of decisions and sensitive evidence.</p><Link className={css.action} href={nativeHref(contract.area)}>Open {contract.area} authority <ExternalLink size={15}/></Link><ul>{spec.controls.map(control=><li key={control}>{control}</li>)}</ul>{contract.area==='vacancies'?<Link className={css.action} href="/angelcare-marketplace/admin/jobkix/strategic-supply">Strategic Supply Command <ExternalLink size={15}/></Link>:null}</section>:null}
  </>}
 </div>;
}
