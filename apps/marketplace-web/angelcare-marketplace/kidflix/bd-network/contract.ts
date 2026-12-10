import {defaultBDVisual,normalizeBDVisual, type BDVisual} from "../../bd-network/visual";
import {validCounterMode,type BDCounterMode} from "../../bd-network/counter";
export const BD_KF_UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export const BD_KF_KEY=/^[a-z0-9][a-z0-9._-]{1,119}$/;
export const BD_KF_REFERENCE=/^[0-9]{0,64}$/;
export type KFBDConfig={visible:boolean;visual:BDVisual;mode:BDCounterMode};
export type KFBDRow={id:string;key:string;title:string;family:string;locales:string[];reference:string};
export type KFBDChange={id:string;reference:string};
export const defaultKFBD=():KFBDConfig=>({visible:true,visual:defaultBDVisual(),mode:"none"});
export function normalizeKFBD(v:unknown):KFBDConfig{
 if(!v||typeof v!=="object")throw Error("Invalid BD configuration");
 const x=v as KFBDConfig;
 if(typeof x.visible!=="boolean"||!validCounterMode(x.mode))throw Error("Invalid BD configuration");
 return {visible:x.visible,visual:normalizeBDVisual(x.visual),mode:x.mode};
}
export function validateKFBDChanges(v:unknown):KFBDChange[]{
 if(!Array.isArray(v)||v.length<1||v.length>1000)throw Error("Expected 1–1000 references");
 const ids=new Set<string>();
 return v.map(x=>{if(!x||typeof x.id!=="string"||!BD_KF_UUID.test(x.id)||typeof x.reference!=="string"||!BD_KF_REFERENCE.test(x.reference)||ids.has(x.id.toLowerCase()))throw Error("Invalid or duplicate reference row");ids.add(x.id.toLowerCase());return {id:x.id.toLowerCase(),reference:x.reference};});
}
export function sequentialKFBD(ids:string[],start:string,step:string){
 if(!/^[0-9]{1,64}$/.test(start)||!/^[0-9]{1,64}$/.test(step)||BigInt(step)<=BigInt(0))throw Error("Invalid numeric sequence");
 return validateKFBDChanges(ids.map((id,i)=>({id,reference:(BigInt(start)+BigInt(step)*BigInt(i)).toString().padStart(start.length,"0")})));
}
export function csvKFBD(rows:KFBDRow[]){
 const quote=(s:string)=>'"'+s.replaceAll('"','""')+'"';
 return "\uFEFFid,key,title,family,reference\r\n"+rows.map(r=>[r.id,r.key,/^[=+\-@\t\r]/.test(r.title)?"'"+r.title:r.title,r.family,r.reference].map(quote).join(",")).join("\r\n")+"\r\n";
}
export function parseKFBD(source:string):KFBDChange[]{
 const raw=source.replace(/^\uFEFF/,""),rows:string[][]=[];let row:string[]=[],cell="",quoted=false,closed=false;
 for(let i=0;i<raw.length;i++){const c=raw[i];if(quoted){if(c==='"'){if(raw[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=c;}
 else if(c===","){row.push(cell);cell="";closed=false;}
 else if(c==="\r"||c==="\n"){if(c==="\r"&&raw[i+1]==="\n")i++;row.push(cell);if(row.some(Boolean))rows.push(row);row=[];cell="";closed=false;}
 else if(c==='"'){if(cell||closed)throw Error("Invalid CSV quotes");quoted=true;}
 else{if(closed)throw Error("Invalid CSV cell");cell+=c;}}
 if(quoted)throw Error("Unclosed CSV quote");row.push(cell);if(row.some(Boolean))rows.push(row);
 const h=rows.shift();if(h?.join(",")!=="id,key,title,family,reference")throw Error("Use the exported CSV template");
 if(rows.some(r=>r.length!==5))throw Error("Invalid CSV row");
 return validateKFBDChanges(rows.map(r=>({id:r[0],reference:r[4].trim()})));
}
