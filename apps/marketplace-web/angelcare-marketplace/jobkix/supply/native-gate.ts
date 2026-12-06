/** JOBKIX R3: pure, deterministic external-vacancy identity / rights / publication checks.
 * These checks do NOT turn aggregator advertisements into verified employer recruitment.
 * A source must be editorially approved and its official application host(s) approved by an operator.
 */

export type FieldMap=Record<string,unknown>;

const object=(x:unknown):FieldMap=>x!==null&&typeof x==='object'&&!Array.isArray(x)?x as FieldMap:{};
const string=(x:unknown)=>typeof x==='string'?x.trim():'';
const RESERVED_HOST=/(^localhost$|\.(local|internal|localhost|test|invalid|example)$)/i;
const TRACKING=/^(utm_[a-z0-9_]+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|yclid|_hsenc|_hsmi)$/i;
const VALID_HOST=/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

export function publicHttpsUrl(value:unknown):string|null{
 if(typeof value!=='string'||value.length>1400||/[\u0000-\u001f\u007f\s]/.test(value))return null;
 try{
  const u=new URL(value);
  if(u.protocol!=='https:'||u.username||u.password||u.hash||u.port||!VALID_HOST.test(u.hostname)||RESERVED_HOST.test(u.hostname))return null;
  return u.href;
 }catch{return null;}
}
export function publicationFreshnessDays(value:unknown):number{
 return typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<=365?value:60;
}
export function officialApplyHosts(config:unknown):string[]{
 const hosts=object(config).officialApplyHosts;
 if(!Array.isArray(hosts)||hosts.length>100)return [];
 return [...new Set(hosts.filter((h):h is string=>typeof h==='string').map(h=>h.toLowerCase().trim()).filter(h=>h.length<=253&&VALID_HOST.test(h)&&!RESERVED_HOST.test(h)))];
}
export function officialApplyUrl(value:unknown,config:unknown):string|null{
 const href=publicHttpsUrl(value);if(!href)return null;
 const host=new URL(href).hostname.toLowerCase();
 return officialApplyHosts(config).includes(host)?href:null;
}
export function canonicalIdentityUrl(value:unknown):string|null{
 const href=publicHttpsUrl(value);if(!href)return null;
 const u=new URL(href);
 // Tracking keys may change, but unknown query keys may identify DISTINCT vacancies.
 for(const name of [...u.searchParams.keys()])if(TRACKING.test(name))u.searchParams.delete(name);
 const pairs=[...u.searchParams.entries()].sort(([ak,av],[bk,bv])=>ak.localeCompare(bk)||av.localeCompare(bv));
 u.search='';for(const [k,v] of pairs)u.searchParams.append(k,v);
 return u.href;
}
export function sourceIdentityKey(sourceId:string,externalRef:unknown,url:unknown):string{
 const ref=string(externalRef),canonical=canonicalIdentityUrl(url);
 if(!canonical)throw Error('INVALID_EXTERNAL_VACANCY_URL');
 if(!/^[a-f0-9-]{36}$/i.test(sourceId))throw Error('INVALID_SOURCE_ID');
 const stable=ref?`ref:${ref}`:`url:${canonical}`;
 return `jobkix-r3\0${sourceId.toLowerCase()}\0${stable}`;
}
export const MANUAL_FIELDS=['settingId','occupationId','workSchedule','contractType','sponsorship','relocation'] as const;
/** Canonical sixteen child-related settings. Dynamic published occupations are supplied by the server. */
export const CHILD_SETTINGS=['households','nurseries','preschool','primary-schools','secondary-colleges','international-schools','public-education','pediatrics','maternity-neonatal','therapy-development','hospitality','camps-sports','ngo-child-welfare','school-operations','digital-learning','public-specialist'] as const;
const BUILTIN_OCCUPATIONS=['nanny','family-assistant','early-childhood-educator','montessori-guide','teacher','teaching-assistant','nurse','pediatrician','therapy-specialist','school-administrator','counselor','driver','cook','activity-leader','learning-designer','safeguarding-officer'];
export function childSectorEligible(normalized:unknown,canonical:unknown,publishedOccupations:readonly string[]=BUILTIN_OCCUPATIONS,publishedSettings:readonly string[]=CHILD_SETTINGS):boolean{
 const n=object(normalized),setting=string(n.settingId),occupation=string(n.occupationId);
 if(!CHILD_SETTINGS.some(id=>id===setting)||!publishedSettings.includes(setting)||!publishedOccupations.includes(occupation))return false;
 const overrides=object(n.manualOverrides),review=object(n.nicheReview);
 // Source-mapped classification is evidence. An editorial override needs its own exact-source review.
 if(Object.hasOwn(overrides,'settingId')||Object.hasOwn(overrides,'occupationId'))
  return Boolean(publicHttpsUrl(canonical))&&review.evidenceUrl===canonical&&review.settingId===setting&&review.occupationId===occupation;
 return true;
}
export function mergeEnrichment(sourceNormalized:unknown,previousNormalized:unknown,protectLegacy=false,sourceCanonicalUrl=''):FieldMap{
 const source=object(sourceNormalized),previous=object(previousNormalized),stored=object(previous.manualOverrides);
 const overrides:FieldMap={};
 for(const name of MANUAL_FIELDS){
  if(Object.prototype.hasOwnProperty.call(stored,name)&&typeof stored[name]==='string')overrides[name]=stored[name];
  else if(protectLegacy&&typeof previous[name]==='string'&&previous[name]!==''&&previous[name]!==null)overrides[name]=previous[name];
 }
 const editorial=object(previous.editorialOverrides);
 const verified=Boolean(sourceCanonicalUrl)&&string(editorial.evidenceUrl)===string(sourceCanonicalUrl)&&string(editorial.evidenceUrl)===string(previous.editorialEvidenceUrl)&&Boolean(publicHttpsUrl(editorial.evidenceUrl));
 const scope=object(previous.nicheReview),reviewed=scope.evidenceUrl===sourceCanonicalUrl&&scope.settingId===(overrides.settingId??source.settingId)&&scope.occupationId===(overrides.occupationId??source.occupationId);
 return {...source,...overrides,...(verified?{duties:editorial.duties,requirements:editorial.requirements,editorialOverrides:editorial,editorialEvidenceUrl:editorial.evidenceUrl}:{}),manualOverrides:overrides,...(reviewed?{nicheReview:scope}:{})};
}
export function withManualEnrichment(previousNormalized:unknown,patch:unknown):FieldMap{
 const previous=object(previousNormalized),patchData=object(patch),overrides:FieldMap={...object(previous.manualOverrides)};
 for(const name of MANUAL_FIELDS){
  if(Object.prototype.hasOwnProperty.call(patchData,name)){
   const proposed=string(patchData[name]).slice(0,100);
   overrides[name]=proposed||(name==='sponsorship'||name==='relocation'?'unknown':'');
  }
 }
 const verified=patchData.editorialVerified===true;
 const content=(key:'duties'|'requirements')=>{
  const value=patchData[key];if(typeof value!=='string')return Array.isArray(previous[key])?previous[key]:[];
  return value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,30).map(x=>x.slice(0,400));
 };
 const editorial=verified?{duties:content('duties'),requirements:content('requirements'),evidenceUrl:string(patchData.evidenceUrl)}:null;
 const scope=patchData.nicheVerified===true&&publicHttpsUrl(patchData.evidenceUrl)?{settingId:overrides.settingId??previous.settingId,occupationId:overrides.occupationId??previous.occupationId,evidenceUrl:patchData.evidenceUrl}:previous.nicheReview;
 return {...previous,...overrides,...(editorial?{duties:editorial.duties,requirements:editorial.requirements,editorialOverrides:editorial,editorialEvidenceUrl:editorial.evidenceUrl}:{}),manualOverrides:overrides,...(scope?{nicheReview:scope}:{})};
}
