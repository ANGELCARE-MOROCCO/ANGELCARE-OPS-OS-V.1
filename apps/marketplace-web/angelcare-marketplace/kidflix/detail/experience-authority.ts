/** Public delivery selection. Source MIME comes from authorized published bindings.
 * Category, release, language, progress and all native renderer implementations remain unchanged. */
import {asset,rows,str,clampIndex,type Row} from "./model";
import {downloadMimeAllowed,sourceKind,type SourceKind,sourceCollectionKey,primarySourceRows,primarySourceId,htmlDeliverySelected} from "./published-media";
import {visualDownloadPlan} from "./visual-collection";
export {sourceKind};
export type {SourceKind};
export type SourceUnit={unit:Row;kind:SourceKind|"unavailable";asset:Row};
const collection=sourceCollectionKey;
const reference=primarySourceId;
/** Ephemeral public presentation projection: keep existing authored players,
 * including course locks, while resolving legacy primary reference aliases.
 * Never writes the root, revision, snapshot or persisted manifest. */
export function presentationDefinition(family:string,d:Row):Row {
 const key=collection(family),source=rows(d[key]);
 if(!source.some(u=>reference(u)&&str(u.assetId)!==reference(u)))return d;
 return {...d,[key]:source.map(u=>reference(u)&&str(u.assetId)!==reference(u)?{...u,assetId:reference(u)}:u)};
}
export function experienceSource(m:Row,d:Row,engine=""){
 // Preserve the existing sandbox and its validation; never execute a raw HTML asset.
 const html=htmlDeliverySelected(d);
 const source=primarySourceRows(m.family,d);
 const units:SourceUnit[]=source.map(u=>{
  const id=reference(u),a=asset(m,id),kind=sourceKind(a?.mime);
  return {unit:id&&u.assetId!==id?{...u,assetId:id}:u,kind:kind||"unavailable",asset:a||{}};
 });
 const kinds=[...new Set(units.flatMap(u=>u.kind==="unavailable"?[]:[u.kind]))];
 const missing=units.filter(u=>u.kind==="unavailable"&&!!reference(u.unit)).length;
 // Native authored workflows keep their own sequencing, scoring, narration and locks.
 // They are not interchangeable with a file-only dossier.
 const authoredStory=m.family==="stories"&&(!!asset(m,d.narrationAssetId,"audio/")||source.some(u=>!!asset(m,u.narrationAssetId,"audio/"))||rows(d.storyChoices).length>0);
 const authoredCard=m.family==="visual-cards"&&(d.sortingEnabled===true||source.some(u=>!!str(u.back)||!!str(u.backAssetId)));
 const authoredLearning=m.family==="learning"&&rows(d.units).length>0;
 const fileOnly=source.length>0&&source.every(u=>!!reference(u)&&!str(u.contentId));
 const compatible=(kind:SourceKind|"unavailable")=>{
  if(kind==="unavailable")return false;
  if(m.family==="audio"||m.family==="video")return kind===m.family;
  if(m.family==="learning")return true; // The existing lesson player already dispatches all native file formats.
  return ["documents","printables","stories","visual-cards","presentations"].includes(m.family)&&(kind==="pdf"||kind==="image");
 };
 // Existing native players retain their rich behavior for compatible sources.
 // The existing SourceAwarePlayer is only a selector of Source / MediaPlayer for incompatible file-only sources.
 const adapted=!authoredStory&&!authoredCard&&!authoredLearning&&fileOnly&&(source.some(u=>!str(u.assetId))||!rows(d[collection(m.family)]).length||units.some(u=>!compatible(u.kind)));
 return {mode:html?"html":adapted?"mixed":"native",units,kinds,missing} as const;
}
export function sourcePosition(units:SourceUnit[],state:Row){
 const id=str(state.readerUnitId),byId=id?units.findIndex(u=>str(u.unit.id)===id):-1;
 return byId>=0?byId:clampIndex(state.index,units.length);
}
export function sourcePatch(unit:Row,index:number){return {index,readerUnitId:str(unit.id)||null,mediaContinue:false};}
export function experienceActions(m:Row,outputs:Row[]){
 const visual=visualDownloadPlan(m),allowed=m.definition?.downloadAllowed===true?outputs.filter(o=>downloadMimeAllowed(o.mime)&&o.enabled!==false):[];
 const unique=new Set([...allowed.map(o=>str(o.assetId)),...visual.files.map(f=>f.id)].filter(Boolean));
 return {visual,download:unique.size>0,downloadCount:unique.size,print:m.definition?.printAllowed===true&&(visual.print||allowed.length>0),classroom:m.definition?.kidflixClassroom!==false};
}
