import {asset,obj,readyOutputs,rows,str,type Row} from "./model";
import {publishedMediaIds,primarySourceRows,primarySourceId,publishedMediaUuid} from "./published-media";
export function pdfViewingSource(m:Row,id:string){
 const d=obj(m.definition),primary=primarySourceRows(m.family,d).some(u=>primarySourceId(u)===id);
 const back=m.family==="visual-cards"&&rows(d.cards).some(u=>u.backAssetId===id);
 return (primary||back)&&publishedMediaIds(m).includes(id)&&asset(m,id)?.mime==="application/pdf"?asset(m,id):null;
}
export function pdfDownloadOutput(m:Row,id:string,outputId?:string){
 const matches=readyOutputs(m).filter(o=>o.mime==="application/pdf"&&o.assetId===id&&(!outputId||o.id===outputId));
 return matches.length===1&&rows(obj(m.definition).outputs).filter(o=>o.id===matches[0].id).length===1?matches[0]:null;
}
export function pdfHref(m:Row,id:string,locale:string,outputId?:string){
 if(!publishedMediaUuid(m.releaseId)||!publishedMediaUuid(id)||!/^[a-z0-9][a-z0-9._-]{1,119}$/.test(str(m.key)))return "";
 return "/api/kidflix/pdf-compat?"+new URLSearchParams({locale,key:m.key,release:m.releaseId,asset:id,...(outputId?{mode:"download",output:outputId}:{})});
}
export function pdfFilename(title:string){return (title.normalize("NFKC").replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g," ").replace(/\.pdf$/i,"").trim().slice(0,140)||"KidFlix")+".pdf";}
