import Link from 'next/link';
import { ArrowUpRight, BriefcaseBusiness, FileCheck2 } from 'lucide-react';
import type { Locale } from '../contracts';
import { opportunityText as o } from '../opportunity-copy';
import css from './recruitment-dossier.module.css';

/** Identity and navigation only; callers retain native record visibility and command authority. */
export function RecruitmentDossierHeader({locale,title,subtitle,status,reference,links}:{locale:Locale;title:string;subtitle?:string;status:string;reference?:string;links:{label:string;href:string}[]}){
 return <section className={css.header} data-jobkix-recruitment-dossier><div className={css.identity}><span className={css.icon}><BriefcaseBusiness size={21} aria-hidden="true"/></span><div><span className={css.eyebrow}>JOBKIX · {o(locale,'lifecycle')}</span><h2>{title}</h2>{subtitle?<p>{subtitle}</p>:null}</div><span className={css.state}><FileCheck2 size={14} aria-hidden="true"/>{status}</span></div><div className={css.continuity}>{reference?<small><bdi>{reference}</bdi></small>:null}<nav aria-label={o(locale,'decisionContext')}>{links.map(link=><Link key={link.href} href={link.href}>{link.label}<ArrowUpRight size={14} aria-hidden="true"/></Link>)}</nav></div></section>;
}
