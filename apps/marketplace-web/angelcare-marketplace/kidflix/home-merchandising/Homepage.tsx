"use client";

import Link from "next/link";
import { useEffect, type CSSProperties, type ReactNode } from "react";
import { BookOpen, Globe, House, Layers, PawPrint, Sprout, UserRound } from "lucide-react";
import { defaultHome, path, tr, WORLDS, type Catalogue, type HomeConfig, type Locale, type Resource, type Tri } from "../catalogue";
import { KidFlixExperienceCard360 } from "../card360/KidFlixExperienceCard360";
import { Artwork, HeroPlacement } from "../imagery/Runtime";
import { DiscoveryRail } from "../storefront-reference/DiscoveryRail";
import { ReferenceGallery } from "../ReferenceGallery";
import { GuidedDiscovery } from "../journey/Discovery";
import { PageAd } from "../journey/Runtime";
import { ReadFailure } from "../Discovery";
import { useDocumentsSettings } from "../documents/DocumentShell";
import type { DocumentsData } from "../documents/model";
import { href } from "../home-reference/content";
import { copy, HOME_ART, HOME_RAIL_LIMIT, LOCALE_NAMES, hasPublishedHero, magazineOrder, shelfRows, type ShelfKey } from "./model";
import s from "./home.module.css";

const T = (en: string, fr: string, ar: string): Tri => [en, fr, ar];
type Localized = { locale: Locale };

function Shelf({ items, locale, label }: Localized & { items: Resource[]; label: string }) {
  const rows = [...new Map(items.map(item => [item.key, item])).values()].slice(0, HOME_RAIL_LIMIT);
  if (!rows.length) return null;
  return <DiscoveryRail kind="experiences" locale={locale} label={label} className={s.cards}>
    {rows.map(item => <KidFlixExperienceCard360 key={item.key} item={item} locale={locale} rail className={s.compactCard} />)}
  </DiscoveryRail>;
}

function Feature({ locale, eyebrow, title, body, to, photo, slot, tone = "yellow", label }: Localized & {
  eyebrow?: Tri; title: Tri; body?: Tri; to?: string; photo?: string; slot?: string; tone?: string; label?: Tri;
}) {
  return <div className={s.feature} data-tone={tone} data-photo={Boolean(photo)}>
    {photo && slot ? <Artwork slot={slot} section="Homepage merchandising" label={title[0]} sequence src={photo} alt="" className={s.featurePhoto} width={540} height={600} loading="lazy" /> : null}
    <div className={s.featureCopy}>
      {eyebrow ? <small>{tr(eyebrow, locale)}</small> : null}
      <h2>{tr(title, locale)}</h2>
      {body ? <p>{tr(body, locale)}</p> : null}
      {to ? <Link className={s.button} href={to}>{tr(label || copy.discover, locale)}</Link> : null}
    </div>
  </div>;
}

function Chapter({ locale, id, title, body, eyebrow, items, photo, slot, tone = "yellow", railTitle, to, children, className = "" }: Localized & {
  id: string; title: Tri; body?: Tri; eyebrow?: Tri; items: Resource[]; photo?: string; slot?: string; tone?: string; railTitle?: Tri; to?: string; children?: ReactNode; className?: string;
}) {
  if (!items.length) return null;
  return <section className={`${s.chapter} ${className}`} id={`home-${id}`} aria-label={tr(title, locale)} data-home-section={id}>
    <Feature locale={locale} eyebrow={eyebrow} title={title} body={body} photo={photo} slot={slot} tone={tone} to={to} />
    <div className={s.shelf}>
      {railTitle ? <h3 className={s.railTitle}>{tr(railTitle, locale)}</h3> : null}
      <Shelf items={items} locale={locale} label={tr(title, locale)} />
    </div>
    {children}
  </section>;
}

function Guide({ item, locale, slot }: Localized & { item: Resource; slot: string }) {
  return <article className={s.guide}>
    <div>
      <small>{tr(copy.guide, locale)}</small>
      <h2>{item.title}</h2>
      {item.subject ? <p>{item.subject}</p> : null}
      <Link className={s.button} href={path(locale, "/experience/" + encodeURIComponent(item.key))}>{tr(copy.read, locale)}</Link>
    </div>
    {item.image ? <Artwork slot={slot} section="Parent guides" label={item.title} sequence src={item.image} alt={item.imageAlt || item.title} className={s.guidePhoto} width={420} height={420} loading="lazy" /> : null}
  </article>;
}

function AgeLanguage({ locale, ages, languages }: Localized & { ages: boolean; languages: boolean }) {
  return <div className={s.finders}>
    {ages ? <section className={s.finder} id="home-ages" data-home-section="ages">
      <small>{tr(copy.age, locale)}</small><h2>{tr(copy.ageTitle, locale)}</h2>
      <div>{[
        { value: "0", label: T("0–1 yr", "0–1 an", "0–1 سنة") },
        { value: "2", label: T("1–3 yrs", "1–3 ans", "1–3 سنوات") },
        { value: "4", label: T("3–6 yrs", "3–6 ans", "3–6 سنوات") },
        { value: "7", label: T("6–8 yrs", "6–8 ans", "6–8 سنوات") },
      ].map(age => <Link key={age.value} href={href(locale, { age: age.value })}>{tr(age.label, locale)}</Link>)}</div>
    </section> : null}
    {languages ? <section className={s.finder} id="home-skills" data-home-section="skills">
      <small>{tr(copy.language, locale)}</small><h2>{tr(copy.languageTitle, locale)}</h2>
      <div>{(["fr", "en", "ar"] as Locale[]).map(language => <Link href={path(language)} key={language} lang={language} dir={language === "ar" ? "rtl" : "ltr"}>{LOCALE_NAMES[language]}</Link>)}</div>
    </section> : null}
  </div>;
}

/** One public/Studio presentation; original native card, media and publication authorities remain in charge. */
export function MagazineHome({ locale, config, catalogue, documents }: Localized & { config: HomeConfig; catalogue: Catalogue; documents?: DocumentsData }) {
  const e = config.edition, baseline = defaultHome(locale).edition, settings = useDocumentsSettings();
  useEffect(() => { settings.publish(documents?.edition || {}); return () => settings.publish({}); }, [documents?.edition, settings.publish]);
  const rows = catalogue.rows.filter(item => !e.hidden.includes(item.family));
  const order = magazineOrder(e.sections), has = (section: string) => order.includes(section);
  const selection = (key: ShelfKey) => shelfRows(rows, key);
  const destination = (key: ShelfKey) => href(locale, { keys: selection(key).map(item => item.key).join(",") }, "visual-cards");
  const visualVisible = !e.hidden.includes("visual-cards"), guideVisible = !e.hidden.includes("documents");
  const customHero = hasPublishedHero(e);
  const heroSource = customHero ? e.gallery[0]?.desktop : HOME_ART + "hero.webp";
  const guides = rows.filter(item => item.family === "documents");
  const baby = guides.find(item => item.key === "kf-dg-dev-01") || guides[0];
  const shapes = guides.find(item => item.key === "kf-dg-mot-04") || guides.find(item => item.key !== baby?.key);
  const otherFamilies = e.familyOrder.map(key => WORLDS.find(world => world.key === key))
    .filter(world => world && !["documents", "visual-cards", "video", "bundles"].includes(world.key) && rows.some(item => item.family === world.key));
  const gateways = [
    { key: "visual", family: "visual-cards", Icon: Layers, title: copy.visual, body: copy.visualSub, to: href(locale, {}, "visual-cards"), color: "#ee1788" },
    { key: "guides", family: "documents", Icon: BookOpen, title: copy.guides, body: copy.guidesSub, to: href(locale, {}, "documents"), color: "#0095db" },
    { key: "world", family: "visual-cards", Icon: Globe, title: copy.world, body: copy.worldSub, to: destination("world"), color: "#ffdb00" },
    { key: "animals", family: "visual-cards", Icon: PawPrint, title: copy.animals, body: copy.animalsSub, to: destination("animals"), color: "#61b92e" },
    { key: "everyday", family: "visual-cards", Icon: House, title: copy.everyday, body: copy.everydaySub, to: destination("everyday"), color: "#ed2190" },
    { key: "nature", family: "visual-cards", Icon: Sprout, title: copy.nature, body: copy.natureSub, to: href(locale, { keys: [...selection("time"), ...selection("fruits"), ...selection("vegetables")].map(item => item.key).join(",") }, "visual-cards"), color: "#00b8d4" },
  ].filter(gateway => !e.hidden.includes(gateway.family));

  const sections: Record<string, ReactNode> = {
    worlds: <nav className={s.gateways} aria-label={tr(T("Discovery gateways", "Portes de découverte", "بوابات الاكتشاف"), locale)} data-home-section="worlds">
      {gateways.map(({ key, Icon, title, body, to, color }) => <Link key={key} href={to} style={{ "--gateway": color } as CSSProperties} data-gateway={key}><Icon aria-hidden="true" /><strong>{tr(title, locale)}</strong><span>{tr(body, locale)}</span></Link>)}
    </nav>,
    "visual-cards": <Chapter id="visual-cards" locale={locale} title={copy.animalTitle} eyebrow={copy.animalEyebrow} body={copy.animalBody} items={selection("animals")} photo={HOME_ART + "animals.webp"} slot="magazine.animals.feature" tone="green" to={destination("animals")} railTitle={copy.animalRail} />,
    today: <Chapter id="today" locale={locale} title={copy.basicsTitle} eyebrow={copy.basicsEyebrow} body={copy.basicsBody} items={selection("basics")} />,
    learning: <Chapter id="learning" locale={locale} title={copy.worldTitle} eyebrow={copy.worldEyebrow} body={copy.worldBody} items={selection("world")} photo={HOME_ART + "world.webp"} slot="magazine.world.feature" tone="blue" to={destination("world")} />,
    grownups: <Chapter id="grownups" locale={locale} title={copy.everydayTitle} body={copy.everydayBody} items={selection("everyday")} />,
    challenge: <Chapter id="challenge" locale={locale} title={copy.emotionsTitle} body={copy.emotionsBody} items={selection("emotions")} tone="pink" className={s.emotions}><UserRound className={s.bodyMotif} aria-hidden="true" /></Chapter>,
    activities: visualVisible && (selection("fruits").length || selection("vegetables").length) ? <div className={s.produce} data-home-section="activities" id="home-activities">
      <Chapter id="fruits" locale={locale} title={copy.fruitTitle} eyebrow={copy.fruitEyebrow} body={copy.fruitBody} photo={HOME_ART + "fruits.webp"} slot="magazine.fruits.feature" tone="fruit" items={selection("fruits")} />
      <Chapter id="vegetables" locale={locale} title={copy.vegetableTitle} eyebrow={copy.vegetableEyebrow} body={copy.vegetableBody} photo={HOME_ART + "vegetables.webp"} slot="magazine.vegetables.feature" tone="fruit" items={selection("vegetables")} />
    </div> : null,
    new: <Chapter id="new" locale={locale} title={copy.timeTitle} body={copy.timeBody} items={selection("time")} />,
    tools: <Chapter id="tools" locale={locale} title={copy.leisureTitle} body={copy.leisureBody} items={selection("leisure")} />,
    continuity: guideVisible && guides.length ? <section className={s.guides} data-home-section="continuity" id="home-continuity" aria-label={tr(copy.guides, locale)}>
      {baby ? <Guide item={baby} locale={locale} slot="magazine.guides.baby" /> : null}
      {shapes ? <Guide item={shapes} locale={locale} slot="magazine.guides.shapes" /> : null}
    </section> : null,
    ages: <AgeLanguage locale={locale} ages languages={has("skills")} />,
    skills: has("ages") ? null : <AgeLanguage locale={locale} ages={false} languages />,
    printables: selection("more").length ? <section className={s.wideShelf} data-home-section="printables" id="home-printables"><h2 className={s.railTitle}>{tr(copy.more, locale)}</h2><Shelf items={selection("more")} locale={locale} label={tr(copy.more, locale)} /></section> : null,
    storytime: <div data-home-section="storytime" id="home-storytime">
      {selection("also").length ? <section className={s.wideShelf}><h2 className={s.railTitle}>{tr(copy.also, locale)}</h2><Shelf items={selection("also")} locale={locale} label={tr(copy.also, locale)} /></section> : null}
      {otherFamilies.map(world => world ? <section className={s.wideShelf} key={world.key} data-home-native-family={world.key}>
        <h2 className={s.railTitle} style={{ background: world.color }}>{tr(world.title, locale)}</h2>
        <Shelf items={rows.filter(item => item.family === world.key)} locale={locale} label={tr(world.title, locale)} />
      </section> : null)}
    </div>,
    video: rows.some(item => item.family === "video") ? <section className={s.wideShelf} data-home-section="video"><h2 className={s.railTitle}>{tr(copy.videos, locale)}</h2><Shelf items={rows.filter(item => item.family === "video")} locale={locale} label={tr(copy.videos, locale)} /></section> : null,
    bundles: rows.some(item => item.family === "bundles") ? <section className={s.wideShelf} data-home-section="bundles"><h2 className={s.railTitle}>{tr(copy.bundles, locale)}</h2><Shelf items={rows.filter(item => item.family === "bundles")} locale={locale} label={tr(copy.bundles, locale)} /></section> : null,
    closing: <details className={s.closing} data-home-section="closing"><summary>{tr(copy.choose, locale)}</summary><GuidedDiscovery locale={locale} /></details>,
  };

  return <div className={s.home} data-home-merchandising="r1" dir={locale === "ar" ? "rtl" : "ltr"} lang={locale}>
    <section className={s.hero} aria-labelledby="kidflix-home-title">
      <HeroPlacement src={heroSource} className={s.heroArtwork} style={{ position: "absolute", inset: 0 }}>
        {customHero ? <ReferenceGallery scenes={e.gallery} locale={locale} /> : <img src={heroSource} alt="" className={s.heroArtwork} width={2172} height={724} fetchPriority="high" />}
      </HeroPlacement>
      <div className={s.heroCopy}>
        <small>{e.eyebrow !== baseline.eyebrow ? e.eyebrow : tr(copy.eyebrow, locale)}</small>
        <h1 id="kidflix-home-title">{e.headline !== baseline.headline ? e.headline : tr(copy.headline, locale)}</h1>
        <p>{e.description !== baseline.description ? e.description : tr(copy.intro, locale)}</p>
        <Link className={s.button} href={href(locale)}>{tr(copy.explore, locale)}</Link>
      </div>
    </section>
    {catalogue.error ? <ReadFailure locale={locale} /> : null}
    {order.map(key => <div key={key} className={s.sectionHost}>
      {sections[key] || null}
      {(e.adSlots.includes(key) || e.adSlots.includes("after-" + key)) && sections[key] ? <PageAd locale={locale} slot={`home:${key}`} /> : null}
    </div>)}
  </div>;
}
