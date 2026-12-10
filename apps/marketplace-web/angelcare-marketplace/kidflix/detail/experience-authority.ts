/** Presentation authority: category remains merchandising; published source selects compatible rendering.
 * Never infer permission from file existence, substitute a language, or flatten authored interactive semantics. */
import {asset,rows,str,clampIndex,type Row} from "./model";
import {visualDownloadPlan} from "./visual-collection";
export type SourceKind="image"|"pdf"|"audio"|"video";
export type SourceUnit={unit:Row;kind:SourceKind;asset:Row};
export function sourceKind(mime:unknown):SourceKind|null{
 if(mime==="application/pdf")return "pdf";
 if(typeof mime!=="string")return null;
 if(["image/png","image/jpeg","image/webp","image/avif"].includes(mime))return "image";
 if(mime.startsWith("audio/"))return "audio";
 if(mime.startsWith("video/"))return "video";
 return null;
}
const unitFamilies=new Set(["documents","printables","stories","video","audio"]);
const collection=(family:string)=>family==="visual-cards"?"cards":family==="presentations"?"frames":"units";
export function experienceSource(m:Row,d:Row,engine=""){
 const explicit=d.delivery?.kind;
 // HTML delivery stays with its native sandbox, including invalid/missing package diagnostics.
 const html=explicit==="html"||(explicit!=="native"&&!!str(d.interactivePackage?.id));
 const source=rows(d[collection(m.family)]),units:SourceUnit[]=[];
 for(const unit of source){
  const a=asset(m,unit.assetId),kind=sourceKind(a?.mime);
  if(a&&kind)units.push({unit,kind,asset:a});
 }
 const kinds=[...new Set(units.map(u=>u.kind))];
 // Preserve authored readings, story narration/choices, course locks, quizzes, activities,
 // visual-card study/flip semantics and native presentation navigation.
 const authoredStory=m.family==="stories"&&(str(d.narrationAssetId)||rows(d.storyChoices).length||["read_aloud","slideshow"].includes(engine));
 const authoredText=source.some(u=>str(u.text)||str(u.contentId)||Object.values(u.locales||{}).some((v:any)=>str(v?.text)));
 const mismatch=unitFamilies.has(m.family)&&!authoredStory&&!authoredText&&source.length>0&&units.length===source.length&&
  (["audio","video"].includes(m.family)?kinds.some(k=>k!==m.family):kinds.some(k=>k==="audio"||k==="video"));
 return {mode:html?"html":mismatch?"mixed":"native",units,kinds,missing:source.filter(u=>str(u.assetId)&&!asset(m,u.assetId)).length} as const;
}
export function sourcePosition(units:SourceUnit[],state:Row){
 const byId=units.findIndex(u=>u.unit.id===state.readerUnitId);
 return byId>=0?byId:clampIndex(state.index,units.length);
}
export function sourcePatch(unit:Row,index:number){return {index,readerUnitId:unit.id,mediaContinue:false};}
export function experienceActions(m:Row,outputs:Row[]){
 const visual=visualDownloadPlan(m),unique=new Set([...outputs.map(o=>str(o.assetId)),...visual.files.map(f=>f.id)].filter(Boolean));
 return {visual,download:unique.size>0,downloadCount:unique.size,print: m.definition?.printAllowed===true&&(visual.print||outputs.some(o=>["application/pdf","image/png","image/jpeg"].includes(o.mime))),classroom:m.definition?.kidflixClassroom!==false};
}
