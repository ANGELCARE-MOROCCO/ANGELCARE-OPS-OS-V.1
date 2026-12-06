import { opportunity, offerDate, compensationText, declaration } from '../opportunity';
import { opportunityText as o } from '../opportunity-copy';
import Link from 'next/link';
import {ArrowRight,ArrowUpRight,BriefcaseBusiness,MapPin,Clock3,Check,ShieldCheck,FileCheck2,Wallet,CalendarDays,UsersRound,GraduationCap,ClipboardList,Globe2} from 'lucide-react';
import type {Locale,FaultCode} from '../contracts';
import type {ReactNode} from 'react';
import type {DataRow} from '../server/repository';
import type {DocumentSelectionResult} from '../document-selection';
import {object} from '../validation';
import {str,number,JobCard,Empty} from './Public';
import {countryName} from '../country-format';
import {VacancyTerms} from './VacancyContent';
import {ApplicationWizard} from '../client/ApplicationWizard';
import {JobActions} from '../client/JobActions';
import {VacancyWorkspace,type VacancyPane} from '../client/VacancyWorkspace';
import {VacancySectorImage} from '../client/VacancySectorImage';
import {v7} from '../vacancy-pm7-copy';
import {e,employmentLabel} from '../experience-copy';
import {SETTING_NAMES,OCCUPATION_NAMES} from '../taxonomy-copy';
import {SETTINGS,OCCUPATIONS,AGE_COHORTS} from '../taxonomy';
import {AGE_NAMES} from '../age-copy';
import {t,errorText,formatDate,formatMoney,LANGUAGE_NAMES} from '../i18n';
import {href} from '../routes';
import s from '../vacancy-pm7.module.css';

type Prepared={profile:DataRow|null;documents:DocumentSelectionResult;draft:DataRow|null;existing:DataRow|null};
type Props={locale:Locale;id:string;job:DataRow;active:boolean;external:boolean;originalLink?:boolean;apply:boolean;applyUrl:string;returnUrl:string;preparation:Prepared|null;prepareError:FaultCode|null;sessionState:string;savedJob:DataRow|null;savedError:FaultCode|null;related:DataRow[]|null;fitProfile:DataRow|null;preview?:boolean};
const items=(row:DataRow,key:string):string[]=>Array.isArray(row[key])?row[key].filter((v):v is string=>typeof v==='string'&&v.trim().length>0):[];
const contentObject=(value:unknown):DataRow=>value&&typeof value==='object'&&!Array.isArray(value)?object(value):{};
function Explanation({label,title,lead,children}:{label:string;title:string;lead?:string;children:ReactNode}){return <div className={s.contentBox}><div className={s.eyebrow}>{label}</div><h2>{title}</h2>{lead?<p className={s.lead}>{lead}</p>:null}{children}</div>}
function BulletRows({values,empty,lang}:{values:string[];empty:string;lang?:string}){return values.length?<ul className={s.bulletList} lang={lang||undefined}>{values.map((v,i)=><li key={`${i}-${v}`}><span className={s.bulletMark}><Check size={13}/></span><span className={s.authored}>{v}</span></li>)}</ul>:<p className={s.muted}>{empty}</p>}
function Fact({label,value,icon,highlight=false}:{label:string;value:string;icon:ReactNode;highlight?:boolean}){return <div className={`${s.fact} ${highlight?s.factHighlight:''}`}>{icon}<div><small>{label}</small><strong>{value}</strong></div></div>}
function Field({label,value}:{label:string;value:string}){return <div className={s.pair}><span>{label}</span><strong>{value}</strong></div>}
function applicableLanguage(code:string,locale:Locale){if(!code)return '';if(Object.hasOwn(LANGUAGE_NAMES,code))return LANGUAGE_NAMES[code as Locale];try{return new Intl.DisplayNames([locale],{type:'language'}).of(code)||code;}catch{return code;}}
export function VacancyExperience({locale,id,job,active,external,originalLink=false,apply,applyUrl,returnUrl,preparation,prepareError,sessionState,savedJob,savedError,related,fitProfile,preview=false}:Props){
 const copy={...v7(locale),...(preview?{closed:o(locale,'preview')}:{}),role:o(locale,'role'),fit:o(locale,'fit'),conditionsTitle:o(locale,'conditions')},v=opportunity(job,locale),employer=str(job,'employerName'),title=str(job,'title'),setting=SETTINGS.find(([key])=>key===job.settingId)?.[0]||'',occupation=OCCUPATIONS.find(([key])=>key===job.occupationId)?.[0],country=str(job,'country');
 const fullLocation=[str(job,'city'),country?countryName(country,locale):''].filter(Boolean).join(', ')||t(locale,'notDeclared');
 const destination=href(locale,'employers/'+str(job,'organizationId'));
 const salary=compensationText(job.compensation,locale);
 const schedule=employmentLabel(locale,str(job,'workSchedule'))||t(locale,'notDeclared'),contract=employmentLabel(locale,str(job,'contractType'))||t(locale,'notDeclared'),workplace=employmentLabel(locale,str(job,'workLocation'))||t(locale,'notDeclared'),deadline=str(job,'expiresAt')?formatDate(str(job,'expiresAt'),locale):t(locale,'notDeclared');
 const duties=items(job,'duties'),requirements=items(job,'requirements'),benefits=items(job,'benefits'),languages=items(job,'languages'),ages=items(job,'ageCohorts');
 const originalLocale=str(job,'originalLocale'),originalName=originalLocale?applicableLanguage(originalLocale,locale):t(locale,'notDeclared');
 const identity=contentObject(job.identityReview),identityExists=v.identityReviewed;
 const profileSkills=fitProfile?items(fitProfile,'skills'):[],profileLanguages=fitProfile?items(fitProfile,'languages'):[];
 const cohortLabels=ages.map(value=>{const k=AGE_COHORTS.find(x=>x===value);return k?AGE_NAMES[k][locale]:value});
 const group=setting?SETTING_NAMES[setting][locale]:occupation?OCCUPATION_NAMES[occupation][locale]:t(locale,'findJobs');
 const panes:VacancyPane[]=[
  {id:'overview',label:copy.overview,content:<>
    <Explanation label={v.setting||copy.overview} title={o(locale,'opportunity')}>
      <p className={s.authored} lang={originalLocale||undefined}>{str(job,'description')||copy.noInfo}</p>
      <div className={s.sourceHint}>{copy.sourceLanguage}: {originalName}</div>
    </Explanation>
    <div className={s.twoColTiles}>
      <div className={s.smallPanel}><h3><ClipboardList size={19}/>{e(locale,'responsibilities')}</h3><BulletRows values={duties.slice(0,3)} empty={copy.noDuties} lang={originalLocale}/>{duties.length>3?<a className={s.inlineLink} href="#role">{copy.role}<ArrowRight size={14}/></a>:null}</div>
      <div className={s.smallPanel}><h3><GraduationCap size={19}/>{e(locale,'requirements')}</h3><BulletRows values={requirements.slice(0,3)} empty={copy.noRequirements} lang={originalLocale}/>{requirements.length>3?<a className={s.inlineLink} href="#role">{copy.role}<ArrowRight size={14}/></a>:null}</div>
    </div>
    <section className={s.contextStrip} aria-label={o(locale,'childContext')}><h3><UsersRound size={19}/>{o(locale,'childContext')}</h3><Field label={t(locale,'sectors')} value={v.setting||copy.noInfo}/><Field label={copy.age} value={cohortLabels.join(' · ')||copy.noInfo}/><Field label={copy.language} value={languages.map(l=>applicableLanguage(l,locale)).join(' · ')||copy.noInfo}/></section>
    <div className={`${s.twoColTiles} ${s.summaryTables}`}><div className={s.smallPanel}><h3><BriefcaseBusiness size={19}/>{o(locale,'conditions')}</h3><div className={s.fieldGrid}><Field label={copy.pay} value={salary}/><Field label={copy.contract} value={contract}/><Field label={copy.schedule} value={schedule}/><Field label={e(locale,'workLocation')} value={workplace}/></div><a className={s.inlineLink} href="#terms">{copy.terms}<ArrowRight size={14}/></a></div><div className={s.smallPanel}><h3><Globe2 size={19}/>{copy.internationalTitle}</h3><div className={s.fieldGrid}>{(['overseasApplicants','sponsorship','relocation'] as const).map(key=><Field key={key} label={key==='overseasApplicants'?copy.eligibility:t(locale,key)} value={t(locale,declaration(job[key]))}/>)}</div><a className={s.inlineLink} href="#international">{copy.international}<ArrowRight size={14}/></a></div></div>
  </>},
  {id:'role',label:copy.role,content:<>
    <Explanation label={copy.roleDetails} title={copy.roleDetails} lead={e(locale,'description')}>
     <div className={s.roleSplit}><section><h3>{e(locale,'responsibilities')}</h3><BulletRows values={duties} empty={copy.noDuties} lang={originalLocale}/></section><section><h3>{e(locale,'requirements')}</h3><BulletRows values={requirements} empty={copy.noRequirements} lang={originalLocale}/></section></div>
    </Explanation><Explanation label={copy.language} title={copy.language}><div className={s.tagList}>{languages.length?languages.map((l,i)=><span className={s.keyword} key={i}>{applicableLanguage(l,locale)}</span>):<span className={s.muted}>{copy.noInfo}</span>}</div>{cohortLabels.length?<><h3 className={s.midHead}>{copy.age}</h3><div className={s.tagList}>{cohortLabels.map((a,i)=><span className={s.keyword} key={i}>{a}</span>)}</div></>:null}</Explanation>
  </>},
  {id:'fit',label:copy.fit,content:<>
    <div className={s.fitHero}><div className={s.eyebrow}>{t(locale,'careerStudio')}</div><h2>{copy.fitTitle}</h2><p>{copy.fitSubtitle}</p><div className={s.fitBadge}><FileCheck2 size={14}/>{copy.noScore}</div></div>
    <Explanation label={copy.fit} title={copy.employerRequires}>
     <div className={s.comparison}><div><h3>{copy.requirements}</h3><BulletRows values={requirements} empty={copy.noRequirements} lang={originalLocale}/></div><div><h3>{copy.yourProfile}</h3>
      {fitProfile?<><p className={s.profileName}>{str(fitProfile,'display_name')||copy.profileHeadline}</p>{str(fitProfile,'headline')?<p className={s.lead}>{str(fitProfile,'headline')}</p>:null}<div className={s.sourceHint}>{copy.profileSkills}</div><div className={s.tagList}>{profileSkills.length?profileSkills.map((k,i)=><span className={s.keyword} key={i}>{k}</span>):<span className={s.muted}>{copy.noInfo}</span>}</div><div className={s.sourceHint}>{copy.profileLanguages}</div><div className={s.tagList}>{profileLanguages.length?profileLanguages.map((k,i)=><span className={s.keyword} key={i}>{k}</span>):<span className={s.muted}>{copy.noInfo}</span>}</div><Link href={href(locale,'career/passport')} className={s.inlineLink}>{e(locale,'editProfile')} <ArrowUpRight size={15}/></Link></>:<><p>{copy.fitGuest}</p><Link className={s.inlineLink} href={href(locale,'candidate/sign-in',new URLSearchParams({next:href(locale,'jobs/'+id)+'#fit'}))}>{t(locale,'signIn')} <ArrowRight size={15}/></Link></>}
     </div></div><p className={s.notice}>{copy.fitNotice}</p>
    </Explanation>
  </>},
  {id:'terms',label:copy.terms,content:<>
    <Explanation label={copy.terms} title={copy.conditionsTitle} lead={copy.declared}><div className={s.salaryHighlight}><Wallet size={21}/><div><span>{copy.pay}</span><strong>{salary}</strong></div></div><div className={s.termsWrap}><VacancyTerms locale={locale} job={job}/></div></Explanation>
    <Explanation label={e(locale,'benefits')} title={e(locale,'benefits')}><BulletRows values={benefits} empty={copy.noBenefits} lang={originalLocale}/></Explanation>
  </>},
  {id:'international',label:copy.international,content:<Explanation label={copy.international} title={copy.internationalTitle} lead={copy.declared}>
    <div className={s.fieldGrid}><Field label={copy.eligibility} value={t(locale,job.overseasApplicants==='yes'?'yes':job.overseasApplicants==='no'?'no':'unknown')}/><Field label={copy.sponsorship} value={t(locale,job.sponsorship==='yes'?'yes':job.sponsorship==='no'?'no':'unknown')}/><Field label={copy.relocation} value={t(locale,job.relocation==='yes'?'yes':job.relocation==='no'?'no':'unknown')}/><Field label={copy.location} value={fullLocation}/><Field label={e(locale,'workLocation')} value={workplace}/><Field label={copy.contract} value={contract}/></div><p className={s.notice}>{t(locale,'noVisaGuarantee')}</p>
   </Explanation>},
  {id:'employer',label:copy.employer,content:<Explanation label={copy.employer} title={copy.employerTitle}>
    <div className={s.employerFeature}><div className={s.employerInitial} aria-hidden="true">{employer?employer.slice(0,1).toUpperCase():'J'}</div><div><h3>{employer}</h3><p>{fullLocation}</p></div></div>
    <div className={s.fieldGrid}><Field label={copy.company} value={employer||copy.noInfo}/><Field label={copy.location} value={fullLocation}/><Field label={copy.identity} value={identityExists?copy.identity:copy.identityUnverified}/></div>
    {identityExists?<p className={s.notice}>{t(locale,'identityReviewed')} · {str(identity,'validUntil')?formatDate(str(identity,'validUntil'),locale,undefined,true):copy.noInfo}</p>:<p className={s.notice}>{copy.identityUnverified}</p>}
    {external?<div className={s.sourceHint}><strong>{o(locale,'curated')}</strong><p>{o(locale,originalLink?'originalVacancyNotice':'externalNotice')}</p>{v.sourceUrl?<a href={v.sourceUrl} rel="noopener noreferrer nofollow">{v.sourceName||o(locale,'source')} ↗</a>:v.sourceName}</div>:<Link href={destination} className={s.inlineLink}>{copy.viewEmployer}<ArrowUpRight size={17}/></Link>}
   </Explanation>},
  {id:'apply',label:copy.apply,content:<Explanation label={copy.apply} title={copy.applyTitle} lead={copy.applyIntro}>
    {!external?<div className={s.steps}><span>01 · {e(locale,'answers')}</span><span>02 · {e(locale,'review')}</span><span>03 · {e(locale,'sent')}</span></div>:null}
    {active?(external?<div id="application" className={s.applicationIntro}><FileCheck2 size={24} aria-hidden="true"/><p>{o(locale,originalLink?'originalVacancyNotice':'externalNotice')}</p><a className={s.primaryLink} href={applyUrl} rel="noopener noreferrer nofollow">{originalLink?o(locale,'originalVacancy'):o(locale,'externalApply')}<ArrowUpRight size={16}/></a></div>:apply?<div id="application" className={s.applicationReal}>
      <p className={s.notice} role="status">{prepareError?errorText(locale,prepareError):sessionState==='restricted'?errorText(locale,'ACCOUNT_RESTRICTED'):sessionState==='verification_pending'?errorText(locale,'EMAIL_UNCONFIRMED'):t(locale,'profileControl')}</p>
      {preparation?.existing?<div className={s.innerPanel}><h3>{errorText(locale,'ALREADY_APPLIED')}</h3><Link className={s.primaryLink} href={href(locale,'career/applications/'+str(preparation.existing,'id'))}>{t(locale,'careerStudio')} <ArrowRight size={15}/></Link></div>:preparation?.profile?<ApplicationWizard key={str(preparation.profile,'user_id')+':'+id} locale={locale} job={job} profile={preparation.profile} documents={preparation.documents} draft={preparation.draft}/>:<div className={s.innerPanel}><h3>{e(locale,'profileRequired')}</h3><Link className={s.primaryLink} href={href(locale,sessionState==='onboarding'||sessionState==='active'?'onboarding':'candidate/sign-in',new URLSearchParams({intent:'candidate',next:applyUrl}))}>{t(locale,sessionState==='active'||sessionState==='onboarding'?'continue':'signIn')}<ArrowRight size={15}/></Link></div>}
     </div>:<div className={s.applicationIntro}><FileCheck2 size={24} aria-hidden="true"/><p>{copy.applyIntro}</p><Link className={s.primaryLink} href={applyUrl+'#apply'}>{copy.startApplication}<ArrowRight size={16}/></Link></div>):<p className={s.notice}>{copy.closed}</p>}
   </Explanation>}
 ];
 return <div className={s.page} data-jobkix-opportunity-r8 data-offer-origin={external?'external':'native'}>
   <div className={s.shell}>
    {preview?<p className={s.notice} role="status">{o(locale,'previewNotice')}</p>:null}
    <nav className={s.breadcrumb} aria-label={t(locale,'menu')}><Link href={href(locale)}>JOBKIX</Link><span>/</span><Link href={returnUrl}>{t(locale,'findJobs')}</Link>{setting?<><span>/</span><Link href={href(locale,'sectors/'+setting)}>{group}</Link></>:null}<span>/</span><b>{title}</b></nav>
    <div className={s.hero}>
      <div className={s.heroText}><div className={s.heroTop}><span className={s.employerMonogram} aria-hidden="true">{v.initials}</span><div className={s.headerEmployer}>{external?<strong>{employer}</strong>:<Link href={destination}>{employer}</Link>}{identityExists?<small><ShieldCheck size={13} aria-hidden="true"/>{t(locale,'identityReviewed')}</small>:null}</div><span className={active?s.statusOpen:s.statusClosed}>{active?copy.open:copy.closed}</span></div>
       <h1 className={s.jobTitle}>{title}</h1><div className={s.employerLine}><MapPin size={15} aria-hidden="true"/><span>{fullLocation} · {workplace}</span></div>
       <div className={s.heroProvenance}><BriefcaseBusiness size={14} aria-hidden="true"/><strong>{v.provenance}</strong><span>·</span><span>{v.applicationMode}</span></div>
       <div className={s.heroDates}><span>{copy.published}: <time dateTime={v.publishedAt||undefined}>{offerDate(v.publishedAt,locale)}</time></span>{external&&v.sourceObserved?<span>{o(locale,'sourceObserved')}: {offerDate(v.sourceObserved,locale)}</span>:null}<Link href={returnUrl}>{o(locale,'previousResults')}<ArrowRight size={13}/></Link></div>
      </div><VacancySectorImage setting={setting} description={o(locale,'editorial')}/>
    </div>
    <div className={s.factStrip}><Fact label={copy.pay} value={salary} icon={<Wallet size={20}/>} highlight/><Fact label={copy.contract} value={contract} icon={<BriefcaseBusiness size={20}/>}/><Fact label={copy.schedule} value={schedule} icon={<Clock3 size={20}/>}/><Fact label={copy.age} value={cohortLabels.join(' · ')||copy.noInfo} icon={<UsersRound size={20}/>}/><Fact label={copy.deadline} value={deadline} icon={<CalendarDays size={20}/>}/></div>
    <VacancyWorkspace preview={preview} locale={locale} panels={panes} active={active} alreadyApplied={Boolean(preparation?.existing)} applyHref={applyUrl} external={external} originalLink={originalLink} employerHref={external?null:destination} employerName={employer} applyOpen={apply}
     requirements={<><h4>{o(locale,'requirements')}</h4>{external?<p>{o(locale,originalLink?'originalVacancyNotice':'externalNotice')}</p>:<ul className={s.requirementsList}><li><FileCheck2 size={16}/>{t(locale,'careerStudio')}</li>{job.requiredDocument===true?<li><FileCheck2 size={16}/>{e(locale,'document')}</li>:null}{Array.isArray(job.questions)&&job.questions.length?<li><FileCheck2 size={16}/><bdi>{job.questions.length}</bdi> · {e(locale,'answers')}</li>:null}</ul>}<div className={s.applicationDeadline}><Clock3 size={17}/><span>{copy.deadline}<strong>{deadline}</strong></span></div></>}
     identity={identityExists?<><strong>{t(locale,'identityReviewed')}</strong><p>{o(locale,'identityScope')}</p><small>{offerDate(identity.validUntil,locale)}</small></>:external?<><strong>{o(locale,'source')}</strong>{v.sourceUrl?<a className={s.inlineLink} href={v.sourceUrl} rel="noopener noreferrer nofollow">{v.sourceName||o(locale,'source')}<ArrowUpRight size={14}/></a>:<p>{v.sourceName}</p>}</>:null}
     actions={preview?null:<JobActions external={external} locale={locale} id={id} initialSaved={savedJob?.saved===true} initialVersion={savedJob?number(savedJob,'version')||0:0} initialCollection={savedJob?str(savedJob,'collection'):'default'} initialError={savedError}/>}/>
    {!preview?<><div className={s.relatedHeading}><div><span className={s.eyebrow}>JOBKIX</span><h2>{copy.related}</h2><p>{copy.relatedIntro}</p></div><Link href={href(locale,'jobs')} className={s.ghostLink}>{t(locale,'findJobs')}<ArrowRight size={15}/></Link></div>
    {related?.length?<div className={s.relatedRows}>{related.map(item=><JobCard key={str(item,'id')} job={item} locale={locale} variant="search" compact/>)}</div>:<Empty locale={locale} problem={related===null}/>}</>:null}
   </div>
 </div>;
}
