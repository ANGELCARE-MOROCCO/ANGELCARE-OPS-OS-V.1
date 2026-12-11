import {WORLDS,tr,type Locale,type Resource,type Tri} from "../catalogue";
export const CATEGORY_ATLAS="/kidflix/home-reference-r2/icons.png";
export const CARD_FAMILIES=WORLDS.map(w=>w.key);
// Accessible category-specific CTA tones; native category tints remain unchanged.
export const EXPLORE_COLORS: Readonly<Record<string,string>> = {
  "documents": "#1749b5",
  "printables": "#c51e65",
  "stories": "#7038ba",
  "learning": "#08766f",
  "video": "#b9500c",
  "audio": "#a62a83",
  "visual-cards": "#126bbb",
  "presentations": "#5147c6",
  "assessments": "#936208",
  "activities": "#bc4027",
  "tools": "#007f68",
  "planners": "#ad3464",
  "forms": "#47679a",
  "community": "#91428e",
  "commerce": "#9e5812",
  "bundles": "#347332"
};
export function exploreColor(family:string){return EXPLORE_COLORS[family]||"#5147c6"}
export const safeCount=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0;
const finite=(n:unknown):n is number=>typeof n==="number"&&Number.isFinite(n)&&n>=0;
const record=(v:unknown):Record<string,unknown>=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
const text=(v:unknown)=>typeof v==="string"?v.trim().slice(0,240):"";
export type Fact={icon:string;label:string};
export type CardResource=Resource&{facts?:unknown;discovery?:unknown;previewImages?:unknown;contentLocale?:Locale;rating?:number|null;ratingCount?:number;downloadTotal?:number;todayDownloads?:number};
const audiences:Record<string,Tri>={family:["Family","Famille","العائلة"],child:["Children","Enfants","الأطفال"],parent:["Parents","Parents","الآباء"],educator:["Educators","Éducateurs","المربّون"],learner:["Learners","Apprenants","المتعلمون"],professional:["Professionals","Professionnels","المهنيون"],school:["Schools","Écoles","المدارس"],adult:["Adults","Adultes","البالغون"]};
const levels:Record<string,Tri>={introductory:["Introductory","Initiation","تمهيدي"],developing:["Developing","En développement","قيد التطور"],confident:["Confident","Autonome","متمكن"],advanced:["Advanced","Avancé","متقدم"]};
const counts:Record<string,[string,string,Tri]>={documents:["units","BookOpen",["pages","pages","صفحات"]],printables:["units","FileText",["pages","pages","صفحات"]],stories:["units","BookOpen",["pages","pages","صفحات"]],learning:["units","GraduationCap",["lessons","leçons","دروس"]],video:["units","Play",["segments","séquences","مقاطع"]],audio:["units","Headphones",["episodes","épisodes","حلقات"]],"visual-cards":["cards","Layers",["cards","cartes","بطاقات"]],presentations:["frames","Presentation",["slides","diapositives","شرائح"]],assessments:["questions","ClipboardCheck",["questions","questions","أسئلة"]],activities:["steps","Puzzle",["steps","étapes","خطوات"]],planners:["items","CalendarDays",["items","éléments","عناصر"]],forms:["fields","ListChecks",["fields","champs","حقول"]],commerce:["items","Package",["items","éléments","عناصر"]],bundles:["steps","Route",["steps","étapes","خطوات"]]};
export function projectCard(item:CardResource,locale:Locale){
 const format=new Intl.NumberFormat(locale),facts=record(item.facts),nativeCounts=record(facts.counts),discovery=record(item.discovery);
 const category=WORLDS.find(w=>w.key===item.family);
 const primary:Fact[]=[],details:Fact[]=[];
 const add=(list:Fact[],icon:string,label:string)=>{if(label&&!primary.some(f=>f.label===label)&&!details.some(f=>f.label===label))list.push({icon,label})};
 if(finite(item.ageMin)&&finite(item.ageMax)&&item.ageMax>=item.ageMin)add(primary,"Users",format.format(item.ageMin)+"–"+format.format(item.ageMax)+" "+tr(["yrs","ans","سنوات"],locale));
 const projected=(Array.isArray(item.discoveryFacts)?item.discoveryFacts:[]).filter(f=>f&&text(f.label)&&text(f.icon));
 if(projected.length)add(primary,projected[0].icon,text(projected[0].label));
 else{const spec=counts[item.family];if(spec){const n=nativeCounts[spec[0]]||(item.family==="visual-cards"?nativeCounts.units:undefined);if(safeCount(n)&&n>0)add(primary,spec[1],format.format(n)+" "+tr(spec[2],locale))}}
 if(finite(item.duration)&&item.duration>0)add(primary,"Clock",format.format(item.duration)+" "+tr(["min","min","د"],locale));
 add(primary,"Target",text(item.subject));
 for(const f of projected.slice(1))add(details,f.icon,text(f.label));
 if(Object.hasOwn(levels,item.difficulty))add(details,"Target",tr(levels[item.difficulty],locale));
 for(const [flag,icon,label] of [
 ["narration","Headphones",["Narration","Narration","سرد صوتي"]],["captions","FileText",["Captions","Sous-titres","ترجمة مكتوبة"]],["transcript","FileText",["Transcript","Transcription","نص مفرغ"]],["editable","Pencil",["Editable","Modifiable","قابل للتعديل"]],["certificate","GraduationCap",["Certificate","Certificat","شهادة"]]
 ] as [string,string,Tri][])if(facts[flag]===true&&!(item.family==="visual-cards"&&flag==="narration"))add(details,icon,tr(label,locale));
 const contentLocale=item.contentLocale??discovery.contentLocale??locale;
 if(contentLocale==="en"||contentLocale==="fr"||contentLocale==="ar")add(details,"Languages",contentLocale.toUpperCase());
 for(const v of Array.isArray(item.skills)?item.skills:[])add(details,"Sparkles",text(v));
 const formats=[...new Set((Array.isArray(item.formats)?item.formats:[]).map(f=>text(f).toUpperCase()).filter(f=>["PDF","PNG","JPEG","WEBP","AVIF","MP3","MP4","HTML"].includes(f)&&!(item.formatsVerified!==true&&item.family==="visual-cards"&&["MP3","MP4"].includes(f))))];
 const rating=typeof item.rating==="number"&&Number.isFinite(item.rating)&&item.rating>=1&&item.rating<=5&&safeCount(item.ratingCount)&&item.ratingCount>0?{value:item.rating,count:item.ratingCount}:null;
 return {category,primary,details,formats,rating,audience:Object.hasOwn(audiences,item.audience)?tr(audiences[item.audience],locale):"",contentLocale:contentLocale==="fr"||contentLocale==="ar"||contentLocale==="en"?contentLocale:locale,likes:safeCount(item.loveCount)?item.loveCount:null,weekly:safeCount(item.recentStarts)&&item.recentStarts>=5?item.recentStarts:null};
}
export function categoryPosition(family:string){const i=CARD_FAMILIES.indexOf(family);return i<0?null:{x:(i%4)*100/3,y:Math.floor(i/4)*100/3}}
