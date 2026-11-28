import { OpportunityCard } from './OpportunityCard';
import Link from 'next/link';
import { ArrowRight,BriefcaseBusiness,MapPin,Globe2,TriangleAlert,Search } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Locale } from '../contracts';
import type { DataRow } from '../server/repository';
import { CountryFlag } from '../Country';
import { countryName } from '../country-format';
import { href,safeReturnTo } from '../routes';
import { t,formatDate,formatMoney } from '../i18n';
import { employmentLabel } from '../experience-copy';
import { SETTINGS } from '../taxonomy';
import { SETTING_NAMES } from '../taxonomy-copy';
import s from '../jobkix.module.css';
export const str=(row:DataRow,key:string)=>typeof row[key]==='string'?row[key]:'';
export const number=(row:DataRow,key:string)=>typeof row[key]==='number'?row[key]:null;
export function SectionHeading({title,description,action}:{title:string;description?:string;action?:ReactNode}){return <div className={s.sectionHeading}><div><h2>{title}</h2>{description?<p>{description}</p>:null}</div>{action}</div>;}
export function PageHero({locale,title,description,eyebrow,children}:{locale:Locale;title:string;description?:string;eyebrow?:string;children?:ReactNode}){return <section className={s.pageHero}><div className={s.container}><nav className={s.breadcrumbs} aria-label={t(locale,'menu')}><Link href={href(locale)}>JOBKIX</Link><span aria-hidden="true">/</span><span>{title}</span></nav>{eyebrow?<span className={s.eyebrow}>{eyebrow}</span>:null}<h1>{title}</h1>{description?<p>{description}</p>:null}{children}</div></section>;}
export function Empty({locale,problem=false,title,description,children}:{locale:Locale;problem?:boolean;title?:string;description?:string;children?:ReactNode}){const Icon=problem?TriangleAlert:Search;return <div className={`${s.empty} ${problem?s.error:''}`} role={problem?'alert':undefined}><Icon aria-hidden="true"/><div><h3>{title||t(locale,problem?'unavailable':'noJobs')}</h3><p>{description||t(locale,problem?'inputPreserved':'noJobsHelp')}</p>{children}</div></div>;}
export function JobCard({locale,job,returnTo,variant='discovery',compact=false}:{locale:Locale;job:DataRow;returnTo?:string;variant?:'discovery'|'search'|'saved';compact?:boolean}){return <OpportunityCard locale={locale} job={job} returnTo={returnTo} variant={variant} compact={compact}/>;}
export const SETTING_IMAGES:Readonly<Partial<Record<string,string>>>=Object.fromEntries(SETTINGS.map(([id])=>[id,'setting-'+id]));
export function SettingTiles({locale,rail=false,context}:{locale:Locale;rail?:boolean;context?:URLSearchParams}){return <div className={rail?s.worldRail:s.worldGrid}>{SETTINGS.map(([id])=><Link className={s.worldTile} href={href(locale,'sectors/'+id,context)} key={id}><picture><source media="(max-width:767px)" srcSet={`/jobkix/editorial/setting-${id}-mobile.webp`}/><img src={`/jobkix/editorial/setting-${id}.webp`} alt="" width={450} height={300} loading="lazy" style={{objectPosition:'50% 45%'}}/></picture><strong>{SETTING_NAMES[id][locale]}</strong></Link>)}</div>;}
export function CountryLinks({locale,codes}:{locale:Locale;codes:readonly string[]}){return <div className={s.geographyLinks}>{codes.map(code=><Link href={href(locale,'countries/'+code.toLowerCase())} key={code}><CountryFlag code={code}/><span>{countryName(code,locale)}</span><ArrowRight size={16} aria-hidden="true"/></Link>)}</div>;}
