/** Physical right-to-left motion, with one DOM card per experience. */
export const RAIL_LIMIT = 10;
export const RAIL_IDLE_MS = 3000;
export const RAIL_SPEED = 22; // CSS pixels per second
export const wrap = (value:number,cycle:number) => cycle>0 ? ((value%cycle)+cycle)%cycle : 0;
export function railX(index:number,step:number,count:number,offset:number,loop:boolean) {
  return loop ? wrap(index*step-offset+step,step*count)-step : index*step;
}
export function railMayMove(visible:boolean,reduced:boolean,interacting:boolean,keyboardPaused:boolean,now:number,last:number) {
  return visible&&!reduced&&!interacting&&!keyboardPaused&&now-last>=RAIL_IDLE_MS;
}
