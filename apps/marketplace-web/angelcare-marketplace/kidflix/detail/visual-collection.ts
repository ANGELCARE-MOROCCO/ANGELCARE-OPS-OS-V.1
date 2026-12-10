/** Only media bound to published visual cards can be projected as collection downloads. */
import {publishedMediaUuid} from "./published-media";
import {safeMediaUrl} from "../media-url";
type Data=Record<string,any>;
const list=(v:unknown):Data[]=>Array.isArray(v)?v.filter(x=>x&&typeof x==="object"):[];
const imageMimes=["image/png","image/jpeg"];
const media=(m:Data,id:unknown)=>typeof id==="string"?m.bindings?.media?.[id]:null;
export const visualImageMime=(mime:unknown):mime is "image/png"|"image/jpeg"=>imageMimes.includes(String(mime));
export function visualArtworkMode(m:Data,d:Data){
 const cards=list(d.cards);
 if(m.family!=="visual-cards"||d.interactivePackage?.id||!cards.length)return false;
 return cards.every(c=>!c.backAssetId&&!String(c.back||"").trim()&&
   ["image/png","image/jpeg","image/webp","image/avif","application/pdf"].includes(media(m,c.assetId)?.mime)&&safeMediaUrl(media(m,c.assetId)?.url));
}
export type VisualFile={id:string;mime:"image/png"|"image/jpeg";url:string;name:string};
export const VISUAL_MAX_FILES=100,VISUAL_MAX_BYTES=75*1024*1024,VISUAL_MAX_FILE_BYTES=25*1024*1024;
export function visualDownloadPlan(m:Data){
 const d=m.definition||{},files:VisualFile[]=[],seen=new Set<string>();let complete=true;
 if(m.family!=="visual-cards"||d.downloadAllowed!==true||d.interactivePackage?.id||!publishedMediaUuid(m.releaseId)||typeof m.key!=="string"||!/^[a-z0-9][a-z0-9._-]{1,119}$/.test(m.key))return {files,complete:false,print:false};
 const disabled=new Set(list(d.outputs).filter(o=>o.enabled===false).map(o=>o.assetId));
 const cards=list(d.cards);let knownBytes=0;
 for(const card of cards)for(const id of [card.assetId,card.backAssetId]){
  if(!id){if(id===card.assetId)complete=false;continue;}
  if(seen.has(id))continue;seen.add(id);
  const a=media(m,id);
  if(!publishedMediaUuid(id)||disabled.has(id)||!visualImageMime(a?.mime)||!safeMediaUrl(a?.url)||Number(a?.bytes)>VISUAL_MAX_FILE_BYTES){complete=false;continue;}
  knownBytes+=Math.max(0,Number(a.bytes)||0);
  files.push({id,mime:a.mime,url:a.url,name:String(a.title||card.title||"KidFlix").slice(0,140)});
 }
 complete=complete&&cards.length>0&&files.length>0&&files.length<=VISUAL_MAX_FILES&&knownBytes<=VISUAL_MAX_BYTES;
 return {files,complete,print:complete&&d.printAllowed===true};
}
export function visualDownloadHref(m:Data,locale:string,format:"image"|"zip"|"pdf"|"print",id?:string){
 return "/api/kidflix/visual-collection/download?"+new URLSearchParams({locale,key:m.key,release:m.releaseId,format,...(id?{asset:id}:{})});
}
export function visualFilename(name:string,mime:string,index?:number){
 const base=name.normalize("NFKC").replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g," ").trim().replace(/\.(png|jpe?g|pdf|zip)$/i,"").slice(0,120)||"KidFlix";
 return (index===undefined?"":String(index+1).padStart(3,"0")+"-")+base+(mime==="image/png"?".png":mime==="image/jpeg"?".jpg":mime==="application/pdf"?".pdf":".zip");
}
