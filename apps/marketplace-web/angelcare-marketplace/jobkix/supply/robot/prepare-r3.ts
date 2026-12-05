import type {Data} from "./contracts";
const str=(v:unknown)=>typeof v==="string"?v.trim():"";
const fold=(v:unknown)=>str(v).normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
const iso=new Set("AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(" "));
const countryNames=new Map<string,string>();
for(const locale of ["en","fr","ar","sv","es","de"]){const names=new Intl.DisplayNames([locale],{type:"region"});for(const code of iso){const name=names.of(code);if(name)countryNames.set(fold(name),code)}}
countryNames.set("uk","GB");countryNames.set("usa","US");countryNames.set("united states of america","US");
export function prepareRobotSource(input:Data,taxonomy:Data[]):Data{
 const out={...input};
 const country=str(out.country),upper=country.toUpperCase();
 out.country=iso.has(upper)?upper:countryNames.get(fold(country))||"";
 const title=fold(out.title),description=str(out.description),body=fold(description);
 const published=(kind:string,key:string)=>taxonomy.some(x=>x.kind===kind&&x.key===key&&x.status==="published");
 const setting:[string,RegExp][]=[["households",/\b(nanny|childminder|nounou)\b/],["nurseries",/\b(nursery|daycare|day care|creche)\b/],["preschool",/\b(preschool|pre school|kindergarten|maternelle)\b/],["primary-schools",/\b(primary school|primary teacher|ecole primaire)\b/],["secondary-colleges",/\b(secondary school|secondary teacher|high school)\b/],["international-schools",/\binternational school\b/],["pediatrics",/\b(pediatrician|paediatrician|pediatric nurse|pediatre)\b/],["maternity-neonatal",/\b(neonatal nurse|maternity nurse)\b/],["school-operations",/\b(school bus driver|school cook)\b/]];
 const occupation:[string,RegExp][]=[["nanny",/\b(nanny|childminder|nounou)\b/],["montessori-guide",/\bmontessori (guide|teacher|educator)\b/],["early-childhood-educator",/\b(early childhood educator|early years practitioner|nursery practitioner|nursery teacher|preschool teacher|kindergarten teacher|childcare educator|educateur petite enfance)\b/],["teaching-assistant",/\b(teaching assistant|classroom assistant|assistant pedagogique)\b/],["teacher",/\b(teacher|enseignant|enseignante|professeur)\b/],["pediatrician",/\b(pediatrician|paediatrician|pediatre)\b/],["nurse",/\b(pediatric nurse|paediatric nurse|neonatal nurse|maternity nurse)\b/],["driver",/\bschool bus driver\b/],["cook",/\bschool cook\b/]];
 for(const [field,kind,patterns] of [["settingId","setting",setting],["occupationId","occupation",occupation]] as const){
  if(str(out[field]))continue;
  const matches=patterns.filter(([key,p])=>published(kind,key)&&p.test(title));
  const preferred=kind==="occupation"&&matches.length>1?matches.filter(([key])=>key!=="teacher"):matches;
  if(preferred.length===1)out[field]=preferred[0][0];
 }

 for(const [field,kind,haystack] of [["occupationId","occupation",title],["settingId","setting",title+" "+body]] as const){
  if(str(out[field]))continue;
  const matches=taxonomy.filter(x=>x.kind===kind&&x.status==="published").flatMap(x=>{
   const localized=x.localized_names&&typeof x.localized_names==="object"?Object.values(x.localized_names):[];
   const terms=[x.source_name_en,...localized,...(Array.isArray(x.synonyms)?x.synonyms:[])].map(fold).filter(v=>v.length>=4);
   const score=Math.max(0,...terms.filter(v=>(" "+haystack+" ").includes(" "+v+" ")).map(v=>v.length));
   return score?[{key:str(x.key),score}]:[];
  }).sort((a,b)=>b.score-a.score);
  if(matches[0]?.key&&(!matches[1]||matches[0].score>matches[1].score))out[field]=matches[0].key;
 }
 let field="";const extracted:Record<string,string[]>={duties:[],requirements:[],benefits:[]};
 const headings:Record<string,string>={"responsibilities":"duties","duties":"duties","key responsibilities":"duties","missions":"duties","responsabilites":"duties","requirements":"requirements","qualifications":"requirements","essential requirements":"requirements","profil recherche":"requirements","competences requises":"requirements","benefits":"benefits","avantages":"benefits"};
 for(const line of description.split(/\r?\n/)){
  const value=line.trim();if(!value)continue;
  const h=fold(value.replace(/:$/,""));
  if(headings[h]){field=headings[h];continue}
  if(field&&value.length<=1000&&/^[-•*]\s+/.test(value)){extracted[field].push(value.replace(/^[-•*]\s+/,""));continue}
  field="";
 }
 for(const key of Object.keys(extracted)){if((!out[key]||(Array.isArray(out[key])&&(out[key] as unknown[]).length===0))&&extracted[key].length)out[key]=extracted[key];}
 const infer=(field:string,choices:[string,RegExp][])=>{if(str(out[field]))return;const matched=choices.filter(([,pattern])=>pattern.test(title));if(matched.length===1)out[field]=matched[0][0]};
 infer("workSchedule",[["full_time",/\b(full time|temps plein)\b/],["part_time",/\b(part time|temps partiel)\b/]]);
 infer("contractType",[["permanent",/\b(permanent|cdi)\b/],["fixed_term",/\b(fixed term|cdd)\b/],["temporary",/\b(temporary|temporaire)\b/],["seasonal",/\b(seasonal|saisonnier)\b/]]);
 for(const field of ["duties","requirements","benefits","languages","ageCohorts"]){if(typeof out[field]==="string")out[field]=String(out[field]).split(/\r?\n/).map(v=>v.trim()).filter(Boolean)}
 return out;
}