'use client';
import {PromoSlot} from '../../promo-studio/Runtime'
import Link from 'next/link';
import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { ArrowRight, Building2, ClipboardCheck, Compass, GraduationCap, House, Users } from 'lucide-react';
import { defaultHome, path, tr, WORLDS, type Catalogue, type HomeConfig, type Locale, type Resource, type Tri } from '../catalogue';
import { I } from '../Icons';
import { KidFlixExperienceCard360 } from '../card360/KidFlixExperienceCard360';
import { Artwork, HeroPlacement } from '../imagery/Runtime';
import { DiscoveryRail } from '../storefront-reference/DiscoveryRail';
import { ReferenceGallery } from '../ReferenceGallery';
import { GuidedDiscovery } from '../journey/Discovery';
import { PageAd } from '../journey/Runtime';
import { ReadFailure } from '../Discovery';
import { useDocumentsSettings } from '../documents/DocumentShell';
import type { DocumentsData } from '../documents/model';
import { customFamilyImage, href } from '../home-reference/content';
import { copy, HOME_ART, HOME_RAIL_LIMIT, LOCALE_NAMES, hasPublishedHero, magazineOrder } from './model';
import { AUDIENCES, BROAD_COPY as C, DOMAIN_TOPICS, FAMILY_STORIES, PROMOTIONS, familyResources, openingResources, type HomeTopic } from './broad-model';
import s from './home.module.css';
type Localized = {
    locale: Locale;
};
const T = (en: string, fr: string, ar: string): Tri => [en, fr, ar];
const audienceIcons = { House, GraduationCap, Building2, ClipboardCheck, Users, Compass };
function Shelf({ items, locale, label }: Localized & {
    items: readonly Resource[];
    label: string;
}) {
    const rows = [...new Map(items.map(item => [item.key, item])).values()].slice(0, HOME_RAIL_LIMIT);
    return <div className={s.experienceShelf} data-kf-home-offer-rail>
  <DiscoveryRail kind="experiences" locale={locale} label={label} className={s.cards}>
   {rows.map(item => <KidFlixExperienceCard360 key={item.key} item={item} locale={locale} rail className={s.compactCard}/>)}
  </DiscoveryRail>
 </div>;
}
function Topics({ topics, family, locale, compact = false }: Localized & {
    topics: readonly HomeTopic[];
    family?: string;
    compact?: boolean;
}) {
    return <div className={compact ? s.topicChips : s.topicGrid}>{topics.map(topic => <Link key={topic.key} href={href(locale, { q: tr(topic.query, locale) }, family)} data-home-topic={topic.key}><span>{tr(topic.title, locale)}</span><ArrowRight aria-hidden="true"/></Link>)}</div>;
}
function Family({ family, locale, rows, config }: Localized & {
    family: string;
    rows: readonly Resource[];
    config: HomeConfig;
}) {
    const world = WORLDS.find(world => world.key === family), story = FAMILY_STORIES.find(story => story.key === family);
    if (!world || !story || config.edition.hidden.includes(family))
        return null;
    const items = familyResources(rows, family), photo = customFamilyImage(config.edition, family) || story.image;
    return <section className={s.family} id={`home-family-${family}`} data-home-native-family={family} style={{ '--family-color': world.color, '--family-tint': world.tint } as CSSProperties}>
  <div className={s.familyHead}><h2><I name={world.icon} size={17}/>{tr(world.title, locale)}</h2><Link href={href(locale, {}, family)}>{tr(C.explore, locale)}<ArrowRight /></Link></div>
  <div className={s.familyBody}>
   <div className={s.familyFeature}>
    <Artwork slot={`broad.r2.family.${family}`} section="Native category showcases" label={world.title[0]} sequence src={photo} alt="" className={s.featurePhoto} width={700} height={460} loading="lazy"/>
    <div><h3>{tr(story.title, locale)}</h3><p>{tr(story.body, locale)}</p></div>
   </div>
   <div className={s.familyShelf} data-kf-prepared-family={family} data-published={items.length ? 'true' : 'false'}>
    {items.length ? <Shelf items={items} locale={locale} label={tr(world.title, locale)}/> : <div className={s.prepared}>
     <div className={s.preparedHeading}><I name={world.icon} size={22}/><b>{tr(C.topics, locale)}</b></div>
     <DiscoveryRail kind="focus" locale={locale} label={tr(world.title, locale) + ' · ' + tr(C.topics, locale)} className={s.preparedTrack}>
      {story.topics.map(topic => <Link key={topic.key} className={s.themeGateway} href={href(locale, { q: tr(topic.query, locale) }, family)} data-planned-topic={topic.key}><I name={world.icon} size={23}/><strong>{tr(topic.title, locale)}</strong><span>{tr(C.topicAction, locale)}<ArrowRight /></span></Link>)}
     </DiscoveryRail>
     <p className={s.publicationNote}>{tr(C.ready, locale)}</p>
    </div>}
    {items.length ? <Topics topics={story.topics} family={family} locale={locale} compact/> : null}
   </div>
  </div>
 </section>;
}
function Promotion({ id, locale, hidden }: {
    id: string;
    hidden: readonly string[];
} & Localized) {
    const p = PROMOTIONS.find(p => p.key === id);
    if (!p || hidden.includes(p.family))
        return null;
    return <section className={s.promotion} data-home-promotion={id}>
  <Artwork slot={`broad.r2.promo.${id}`} section="Audience and use-case campaigns" label={p.title[0]} sequence src={p.image} alt="" className={s.promotionPhoto} width={1536} height={500} loading="lazy"/>
  <div><small>{tr(C.free, locale)}</small><h2>{tr(p.title, locale)}</h2><p>{tr(p.body, locale)}</p><Link className={s.button} href={href(locale, {}, p.family)}>{tr(C.explore, locale)}<ArrowRight /></Link></div>
 </section>;
}
function Worlds({ locale, config }: Localized & {
    config: HomeConfig;
}) {
    const ordered = [...new Set([...config.edition.familyOrder, ...WORLDS.map(world => world.key)])].map(key => WORLDS.find(world => world.key === key)).filter(world => world && !config.edition.hidden.includes(world.key));
    return <section className={s.worlds} id="home-worlds" data-home-directory="native-worlds"><h2>{tr(C.directory, locale)}</h2>
  <DiscoveryRail kind="categories" locale={locale} label={tr(C.directory, locale)} className={s.worldTrack}>
   {Array.from({ length: Math.ceil(ordered.length / 2) }, (_, column) => <div className={s.worldColumn} key={column}>{ordered.slice(column * 2, column * 2 + 2).map(world => world ? <Link key={world.key} href={href(locale, {}, world.key)} data-kf-native-world={world.key} style={{ '--family-color': world.color } as CSSProperties}>
    <Artwork slot={`worlds.category.${world.key}`} section="Category directory" label={world.title[0]} src={FAMILY_STORIES.find(f => f.key === world.key)?.image || world.image} alt="" className={s.worldPhoto} width={64} height={64} loading="lazy"/>
    <span>{tr(world.title, locale)}</span>
   </Link> : null)}</div>)}
  </DiscoveryRail>
 </section>;
}
function AudienceAccess({ locale, config, detailed = false }: Localized & {
    config: HomeConfig;
    detailed?: boolean;
}) {
    return <section className={detailed ? s.useCases : s.audiences} id={detailed ? 'home-use-cases' : 'home-audiences'} data-home-audiences={detailed ? 'detailed' : 'quick'}><h2>{tr(detailed ? C.contexts : C.audience, locale)}</h2><div>
  {AUDIENCES.map(a => {
            const families = a.families.filter(f => !config.edition.hidden.includes(f));
            if (!families.length)
                return null;
            const Icon = audienceIcons[a.icon];
            return <article key={a.key} data-home-audience={a.key}>
   <div><Icon aria-hidden="true"/><h3>{tr(a.title, locale)}</h3></div>
   {detailed ? <><p>{tr(a.body, locale)}</p><ul>{a.uses.map(use => <li key={use[0]}>{tr(use, locale)}</li>)}</ul><div className={s.audienceLinks}>{families.map(family => { const world = WORLDS.find(w => w.key === family)!; return <Link key={family} href={href(locale, {}, family)}>{tr(world.short, locale)}<ArrowRight /></Link>; })}</div></> : <Link href="#home-use-cases">{tr(C.explore, locale)}<ArrowRight /></Link>}
  </article>;
        })}
 </div></section>;
}
function AgeLanguage({ locale, ages, languages }: Localized & {
    ages: boolean;
    languages: boolean;
}) {
    return <div className={s.finders}>
  {ages ? <section className={s.finder} id="home-ages"><h2>{tr(C.ages, locale)}</h2><div>{[
                ['2', T('Early discovery', 'Premières découvertes', 'الاكتشافات الأولى')], ['4', T('3–6 years', '3–6 ans', '3–6 سنوات')], ['7', T('6–9 years', '6–9 ans', '6–9 سنوات')], ['10', T('9–12 years', '9–12 ans', '9–12 سنة')], ['14', T('Teenagers', 'Adolescents', 'المراهقون')],
            ].map(([age, label]) => <Link key={age as string} href={href(locale, { age: age as string })}>{tr(label as Tri, locale)}</Link>)}<Link href={href(locale, { audience: 'adult' })}>{tr(T('Adults', 'Adultes', 'الكبار'), locale)}</Link></div></section> : null}
  {languages ? <section className={s.finder} id="home-languages"><h2>{tr(C.languages, locale)}</h2><div>{(['fr', 'en', 'ar'] as Locale[]).map(language => <Link key={language} href={path(language)} lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>{LOCALE_NAMES[language]}</Link>)}</div></section> : null}
 </div>;
}
/** Static native-category and audience architecture; only experience-card content depends on releases. */
export function MagazineHome({ locale, config, catalogue, documents }: Localized & {
    config: HomeConfig;
    catalogue: Catalogue;
    documents?: DocumentsData;
}) {
    const e = config.edition, baseline = defaultHome(locale).edition, settings = useDocumentsSettings();
    useEffect(() => { settings.publish(documents?.edition || {}); return () => settings.publish({}); }, [documents?.edition, settings.publish]);
    const rows = catalogue.rows.filter(item => !e.hidden.includes(item.family)), order = magazineOrder(e.sections), has = (key: string) => order.includes(key), customHero = hasPublishedHero(e), heroSource = customHero ? e.gallery[0]?.desktop : HOME_ART + 'hero.webp';
    const family = (key: string) => <Family family={key} locale={locale} rows={rows} config={config}/>;
    const promo = (id: string) => <Promotion id={id} locale={locale} hidden={e.hidden}/>;
    const pair = (...children: ReactNode[]) => <div className={s.pair}>{children.map((child, index) => <div key={index}>{child}</div>)}</div>;
    const selected = openingResources(rows);
    const sections: Record<string, ReactNode> = {
        worlds: <><Worlds locale={locale} config={config}/><AudienceAccess locale={locale} config={config}/></>,
        today: <><div className={s.freeStrip}><I name="Gift" size={18}/><b>{tr(C.free, locale)}</b><span>{tr(T('For families, schools and professionals.', 'Pour les familles, les écoles et les professionnels.', 'للأسر والمدارس والمهنيين.'), locale)}</span><Link href={href(locale)}>{tr(C.all, locale)}<ArrowRight /></Link></div><section className={s.live}><h2>{tr(C.live, locale)}</h2>{selected.length ? <Shelf items={selected} locale={locale} label={tr(C.live, locale)}/> : <Topics topics={DOMAIN_TOPICS.slice(0, 6)} locale={locale}/>}</section></>,
        'visual-cards': family('visual-cards'),
        printables: family('printables'),
        storytime: <>{promo('family')}{pair(family('stories'), family('audio'))}</>,
        video: <>{promo('classroom')}{pair(family('video'), family('presentations'))}</>,
        learning: family('learning'),
        challenge: family('assessments'),
        activities: family('activities'),
        tools: <>{promo('practice')}{family('tools')}</>,
        grownups: <>{promo('professional')}{pair(family('documents'), family('planners'))}{pair(family('forms'), family('community'))}</>,
        bundles: <>{promo('journeys')}{pair(family('commerce'), family('bundles'))}</>,
        new: <section className={s.domains}><h2>{tr(C.domains, locale)}</h2><Topics topics={DOMAIN_TOPICS} locale={locale}/></section>,
        continuity: <AudienceAccess locale={locale} config={config} detailed/>,
        ages: <AgeLanguage locale={locale} ages languages={has('skills')}/>,
        skills: <>{has('ages') ? null : <AgeLanguage locale={locale} ages={false} languages/>}{promo('open')}</>,
        closing: <section className={s.closing}><h2>{tr(C.closing, locale)}</h2><form action={path(locale, '/explore')}><label><I name="Search" size={16}/><input name="q" aria-label={tr(C.search, locale)} placeholder={tr(C.search, locale)}/></label><button className={s.button} type="submit">{tr(C.explore, locale)}<ArrowRight /></button></form><details><summary>{tr(C.guide, locale)}</summary><GuidedDiscovery locale={locale}/></details></section>,
    };
    return <div className={s.home} data-home-merchandising="r2" data-home-doctrine="native-worlds-and-use-cases" dir={locale === 'ar' ? 'rtl' : 'ltr'} lang={locale}>
  <div className={s.opening}>
   <section className={s.hero} aria-labelledby="kidflix-home-title"><HeroPlacement src={heroSource} className={s.heroArtwork} style={{ position: 'absolute', inset: 0 }}>{customHero ? <ReferenceGallery scenes={e.gallery} locale={locale}/> : <img src={heroSource} alt="" className={s.heroArtwork} width={2172} height={724} fetchPriority="high"/>}</HeroPlacement><div className={s.heroCopy}><small>{e.eyebrow !== baseline.eyebrow ? e.eyebrow : tr(copy.eyebrow, locale)}</small><h1 id="kidflix-home-title">{e.headline !== baseline.headline ? e.headline : tr(copy.headline, locale)}</h1><p>{e.description !== baseline.description ? e.description : tr(copy.intro, locale)}</p><div><Link className={s.button} href={href(locale)}>{tr(C.all, locale)}</Link><Link className={s.softButton} href="#home-worlds">{tr(C.worlds, locale)}</Link></div></div></section>
   <PromoSlot anchor="after-hero"/><div className={s.openingPromos}>{[{ key: 'family', title: T('At home, every discovery can be shared.', 'À la maison, chaque découverte se partage.', 'في المنزل، كل اكتشاف قابل للمشاركة.'), family: 'stories' }, { key: 'professional', title: T('For your classroom, your team and your next workshop.', 'Pour votre classe, votre équipe et votre prochain atelier.', 'لصفكم وفريقكم وورشتكم القادمة.'), family: 'documents' }].filter(p => !e.hidden.includes(p.family)).map(p => <Link key={p.key} href={href(locale, {}, p.family)}><Artwork slot={`broad.r2.hero.${p.key}`} section="Opening campaigns" label={p.title[0]} sequence src={p.key === 'family' ? PROMOTIONS[0].image : PROMOTIONS[3].image} alt="" className={s.promotionPhoto} width={600} height={280} loading="lazy"/><div><small>{tr(C.free, locale)}</small><h2>{tr(p.title, locale)}</h2><span>{tr(C.explore, locale)}<ArrowRight /></span></div></Link>)}</div>
  </div>
  <PromoSlot anchor="after-opening"/>{catalogue.error ? <ReadFailure locale={locale}/> : null}
  {order.map(key => <div className={s.sectionHost} key={key} data-home-section={key}>{sections[key] || null}{(e.adSlots.includes(key) || e.adSlots.includes('after-' + key)) && sections[key] ? <PageAd locale={locale} slot={`home:${key}`}/> : null}</div>)}
 </div>;
}
