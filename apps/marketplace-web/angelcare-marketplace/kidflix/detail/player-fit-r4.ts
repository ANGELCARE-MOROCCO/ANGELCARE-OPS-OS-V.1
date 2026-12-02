/** R4 pure host sizing, with bounded untrusted geometry. */
export type Size={width:number;height:number};
export type FitMode="smart"|"width"|"height"|"entire"|"actual"|"manual";
export const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
export function baseViewport(space:Size):Size {
 const width=Math.round(clamp(space.width,320,1440));
 return {width,height:Math.round(clamp(width*.75,320,800))};
}
export function validGeometry(raw:unknown):{width:number;height:number;viewportWidth:number;viewportHeight:number}|null {
 if(!raw||typeof raw!=="object")return null;
 const r=raw as Record<string,unknown>;
 const keys=["width","height","viewportWidth","viewportHeight"] as const;
 for(const k of keys)if(typeof r[k]!=="number"||!Number.isFinite(r[k])||(r[k] as number)<1||(r[k] as number)>12000)return null;
 return {width:Math.ceil(r.width as number),height:Math.ceil(r.height as number),viewportWidth:Math.round(r.viewportWidth as number),viewportHeight:Math.round(r.viewportHeight as number)};
}
export function fitScale(mode:FitMode,content:Size,space:Size,manual:number):number {
 const w=space.width/content.width,h=space.height/content.height;
 const long=content.height>content.width*1.45;
 const scale=mode==="manual"?clamp(manual,.25,3):mode==="actual"?1:mode==="width"?w:mode==="height"?h:mode==="entire"?Math.min(w,h):long?Math.min(1,w):Math.min(1,w,h);
 return clamp(Number.isFinite(scale)?scale:1,.001,3);
}
export function scaledSize(content:Size,scale:number):Size {
 return {width:Math.max(1,Math.ceil(content.width*scale)),height:Math.max(1,Math.ceil(content.height*scale))};
}
export function stageHeight(rendered:Size,space:Size):number{return Math.max(1,Math.min(rendered.height,space.height));}
