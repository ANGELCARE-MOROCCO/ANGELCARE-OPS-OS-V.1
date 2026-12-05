// Controlled load test for YOUR staging endpoint only. No credentials or mutations.
import {performance} from 'node:perf_hooks';
const base=new URL(process.env.JOBKIX_LOAD_BASE||'http://127.0.0.1:3000');
if(!['http:','https:'].includes(base.protocol)||base.username||base.password)throw Error('Invalid origin');
if(!['127.0.0.1','localhost','[::1]'].includes(base.hostname)&&process.env.JOBKIX_ALLOW_REMOTE_LOAD!=='1')throw Error('Remote load requires explicit authorization of your staging host');
const rate=Number(process.env.JOBKIX_LOAD_RPS||50),seconds=Number(process.env.JOBKIX_LOAD_SECONDS||60),maxInFlight=Number(process.env.JOBKIX_LOAD_CONCURRENCY||200);
if(!Number.isInteger(rate)||rate<1||rate>1000||!Number.isInteger(seconds)||seconds<1||seconds>1800||!Number.isInteger(maxInFlight)||maxInFlight<1||maxInFlight>2000)throw Error('Invalid test bounds');
const paths=['?sort=newest&page=1',...['MA','FR','GB','US','CA','DE','IN','SG','AE','AU','ZA','BR','JP','NZ'].map(c=>'?destination='+c+'&sort=newest&page=1')];
const samples=[];const pending=new Set();let sent=0,ok=0,failed=0,shed=0;
const start=performance.now(),end=start+seconds*1000;
let next=0;
while(performance.now()<end){
 const elapsed=performance.now()-start,due=Math.floor(elapsed*rate/1000);
 while(next<due){const i=next++;if(pending.size>=maxInFlight){shed++;continue}sent++;
 const t=performance.now();const task=(async()=>{try{
  const res=await fetch(new URL('/api/jobkix/search'+paths[i%paths.length],base),{signal:AbortSignal.timeout(10000),redirect:'error'});
  const body=await res.json();if(res.ok&&body.ok===true&&Array.isArray(body.result?.items))ok++;else failed++;
 }catch{failed++}finally{samples.push(performance.now()-t)}})();
 pending.add(task);task.finally(()=>pending.delete(task));
 }
 await new Promise(r=>setTimeout(r,10));
}
await Promise.all(pending);samples.sort((a,b)=>a-b);
const percentile=p=>Math.round(samples[Math.min(samples.length-1,Math.floor(samples.length*p))]||0);
const output={targetRps:rate,seconds,sent,ok,failed,shed,successfulRps:ok/seconds,p50ms:percentile(.5),p95ms:percentile(.95),p99ms:percentile(.99)};
console.log(JSON.stringify(output,null,2));
if(failed+ shed>Math.max(1,rate*seconds*.001)||output.successfulRps<rate*.98||output.p95ms>500||output.p99ms>1500)process.exitCode=1;
