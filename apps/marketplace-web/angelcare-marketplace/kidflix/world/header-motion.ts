/** KidFlix mobile header gesture physics. All distances are CSS px; time is ms. */
export type SwipeSample={x:number;t:number};
export const HEADER_AUTO_SPEED=14;
export const HEADER_AUTO_RAMP_MS=350;
export const HEADER_DRAG_THRESHOLD=3;
const SWIPE_WINDOW=100, SWIPE_STALE=90, MAX_VELOCITY=2.4, MIN_VELOCITY=0.035, DECAY_MS=220;
export function recordSwipe(samples:SwipeSample[],x:number,t:number){
  if(!Number.isFinite(x)||!Number.isFinite(t))return;
  const last=samples.at(-1);
  if(last&&t<last.t)return;
  if(last&&t===last.t){last.x=x;return;}
  samples.push({x,t});
  while(samples.length>1&&(t-samples[0].t>SWIPE_WINDOW||samples.length>24))samples.shift();
}
export function releaseVelocity(samples:SwipeSample[],now:number){
  const last=samples.at(-1);
  if(!last||!Number.isFinite(now)||now<last.t||now-last.t>SWIPE_STALE)return 0;
  const first=samples.find(s=>s.t>=last.t-75&&last.t-s.t>=12)||samples[0];
  const dt=now-first.t;
  if(dt<12||last.t-first.t<12)return 0;
  const v=Math.max(-MAX_VELOCITY,Math.min(MAX_VELOCITY,(first.x-last.x)/dt));
  return Math.abs(v)>=MIN_VELOCITY?v:0;
}
export function advanceMomentum(velocity:number,dt:number){
  const elapsed=Math.max(0,Math.min(50,dt));
  if(!Number.isFinite(velocity)||Math.abs(velocity)<MIN_VELOCITY)return {delta:0,velocity:0};
  const decay=Math.exp(-elapsed/DECAY_MS),next=velocity*decay;
  return {delta:velocity*DECAY_MS*(1-decay),velocity:Math.abs(next)<MIN_VELOCITY?0:next};
}
export function autoDelta(dt:number,elapsed:number){
  const x=Math.max(0,Math.min(1,elapsed/HEADER_AUTO_RAMP_MS));
  return HEADER_AUTO_SPEED*Math.max(0,Math.min(50,dt))/1000*x*x*(3-2*x);
}
