import Link from 'next/link';
import { ArrowRight, ArrowUpRight, MapPin, BriefcaseBusiness, CalendarDays, UsersRound, Wallet, Link2 } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Locale } from '../contracts';
import { opportunity, offerString, offerDate, type OfferData } from '../opportunity';
import { opportunityText as o } from '../opportunity-copy';
import { href, safeReturnTo } from '../routes';
import { applicationStatus } from '../application-copy';
import { t } from '../i18n';
import { OfferBookmark } from '../client/OfferBookmark';
import css from './opportunity.module.css';

export function OpportunityCard({locale,job,returnTo,variant='discovery',actions,preview=false,application,compact=false,collectionLabel,savedAt}:{locale:Locale;job:OfferData;returnTo?:string;variant?:'discovery'|'search'|'saved';actions?:ReactNode;preview?:boolean;application?:{id:string;state:string};compact?:boolean;collectionLabel?:string;savedAt?:string}){
  const v=opportunity(job,locale),query=returnTo?new URLSearchParams({returnTo:safeReturnTo(returnTo,locale,'jobs')}):undefined;
  const destination=href(locale,'jobs/'+encodeURIComponent(v.id),query),row=variant==='search',description=offerString(job,'description');
  return <article className={`${css.card} ${row?css.row:''} ${variant==='saved'?css.saved:''} ${compact?css.compact:''}`} data-vacancy-id={v.id} data-offer-origin={v.external?'external':'native'} data-offer-variant={variant}>
    {!row&&v.settingId?<div className={css.artwork} aria-label={o(locale,'editorial')}><img src={`/jobkix/editorial/setting-${v.settingId}.webp`} alt="" width={450} height={100} loading="lazy"/><span>{o(locale,'editorial')}</span></div>:null}
    <div className={css.body}>
      <div className={css.identity}><span className={css.monogram} aria-hidden="true">{v.initials}</span><div><strong>{v.employer||t(locale,'notDeclared')}</strong>{v.setting?<small>{v.setting}</small>:null}</div>{collectionLabel?<span className={css.collectionLabel}>{collectionLabel}</span>:null}{!preview&&!actions?<OfferBookmark id={v.id} external={v.external} locale={locale} returnTo={destination}/>:null}</div>
      <div className={css.titleBlock}><h3>{preview?v.title:<Link href={destination}>{v.title}</Link>}</h3><p className={css.location}><MapPin size={15} aria-hidden="true"/>{v.location}</p></div>
      <div className={css.salary}><Wallet size={18} aria-hidden="true"/><strong>{v.salary}</strong></div>
      <div className={css.facts}><span><BriefcaseBusiness size={14} aria-hidden="true"/>{v.schedule}</span><span>{v.contract}</span>{v.ages[0]?<span><UsersRound size={14} aria-hidden="true"/>{v.ages[0]}</span>:null}</div>
      <div className={css.provenance}><span>{v.external?<Link2 size={14} aria-hidden="true"/>:<BriefcaseBusiness size={14} aria-hidden="true"/>}{v.external?v.provenance:v.applicationMode}</span>{v.external?<small>{v.applicationMode}<ArrowUpRight size={13} aria-hidden="true"/></small>:null}</div>
      {application&&!v.external?<div className={css.applicationState}><span>{applicationStatus(locale,application.state)}</span></div>:null}
      {!row&&description?<p className={css.description} lang={offerString(job,'originalLocale')||undefined}>{description}</p>:null}
      <footer className={css.footer}><span>{variant==='saved'&&savedAt?<time dateTime={savedAt}>{o(locale,'savedOn')} · {offerDate(savedAt,locale)}</time>:v.publishedAt?<time dateTime={v.publishedAt}>{offerDate(v.publishedAt,locale)}</time>:null}{v.expiresAt?<small><CalendarDays size={12} aria-hidden="true"/>{offerDate(v.expiresAt,locale)}</small>:null}</span>{preview?<span className={css.previewLabel}>{o(locale,'preview')}</span>:<Link className={css.view} href={application&&!v.external?href(locale,'career/applications/'+encodeURIComponent(application.id)):destination}>{application&&!v.external?o(locale,'viewApplication'):t(locale,'viewJob')}<ArrowRight size={16} aria-hidden="true"/></Link>}</footer>

      {actions?<div className={css.savedActions}>{actions}</div>:null}
    </div>
  </article>;
}
