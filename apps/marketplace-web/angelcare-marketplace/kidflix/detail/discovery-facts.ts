/** R9: allowlisted public card facts; no private values or raw definitions leave the catalogue. */
import { tr, type Locale, type Tri } from "../catalogue";
import { obj, rows, str, readingExtent, asset, type Row } from "./model";
const counts: Record<string, readonly [string,string,Tri]> = {
  documents:["units","BookOpen",["sections","parties","أجزاء"]],
  printables:["units","Printer",["worksheets","fiches","أوراق"]],
  stories:["units","BookOpen",["story pages","pages du récit","صفحات القصة"]],
  learning:["units","GraduationCap",["lessons","leçons","دروس"]],
  video:["units","Play",["videos","vidéos","فيديوهات"]],
  audio:["units","Headphones",["tracks","pistes","مقاطع"]],
  "visual-cards":["cards","Layers",["cards","cartes","بطاقات"]],
  presentations:["frames","Presentation",["slides","diapositives","شرائح"]],
  assessments:["questions","ClipboardCheck",["questions","questions","أسئلة"]],
  activities:["tasks","Puzzle",["tasks","tâches","مهام"]],
  tools:["inputs","Calculator",["inputs","entrées","مدخلات"]],
  planners:["items","CalendarDays",["items","éléments","عناصر"]],
  forms:["fields","ListChecks",["fields","champs","حقول"]],
  community:["rules","Users",["rules","règles","قواعد"]],
  bundles:["steps","Route",["steps","étapes","خطوات"]],
};
export function discoveryFacts(m: Row, locale: Locale) {
  const d=obj(m.definition), f=str(m.family), fmt=new Intl.NumberFormat(locale);
  const result: {icon:string;label:string}[]=[];
  const add=(icon:string,n:number,label:Tri)=>{if(Number.isSafeInteger(n)&&n>0)result.push({icon,label:fmt.format(n)+" "+tr(label,locale)})};
  const spec=counts[f], extent=readingExtent(m);
  if(extent) add(spec?.[1]||"BookOpen",extent.count,extent.label);
  else if(spec) {
    let units=rows(d[spec[0]]);
    if(f==="video"||f==="audio")units=units.filter(u=>!!asset(m,u.assetId,f==="video"?"video/":"audio/"));
    if(f==="forms")units=units.filter(u=>!["file","email","tel"].includes(u.type));
    if(f==="activities"&&d.engine==="bridge")units=rows(d.bridgeChallenges);
    if(f==="planners"&&!units.length)units=rows(d.units);
    add(spec[1],units.length,spec[2]);
  }
  if(f==="video"||f==="audio")add("List",rows(d.chapters).length,["chapters","chapitres","فصول"]);
  if(f==="learning")add("Layers",new Set(rows(d.units).map(u=>str(u.module)).filter(Boolean)).size,["modules","modules","وحدات"]);
  return result;
}
