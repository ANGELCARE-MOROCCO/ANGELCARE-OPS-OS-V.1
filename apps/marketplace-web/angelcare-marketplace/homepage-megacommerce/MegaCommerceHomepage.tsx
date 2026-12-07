'use client';
import {PromoSlot} from '../promo-studio/Runtime'
import {marketOfferLabel,useMarketCurrency} from '../one-world-currency/Runtime'
import Link from '@/angelcare-marketplace/navigation-care-orbit/CareOrbitLink';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Search, X } from 'lucide-react';
import type { HomepageExperience, HomepageItem, HomepageLocale } from '../homepage-flagship/types';
import { getPublicStorefrontNavigation } from '../public-experience-authority/storefront-navigation';
import { OfferCard, Photo, price, availability } from '../homepage-living-marketplace/immersive/ExperienceUI';
import { useCommerce, type CommerceState } from '../homepage-living-marketplace/immersive/useCommerce';
import { canonicalCollections, safeHref, schema } from '../homepage-living-marketplace/immersive/contract';
import { C, translate } from '../homepage-living-marketplace/immersive/content';
import { BUSINESS_RANGES, NATIVE_FAMILIES, RAIL_LIMIT, homeInventory, homePath, nativeItems, rangeItems, text, unique, type Copy } from './catalogue';
import { BANNERS, COPY, campaignAccessLabel } from './content';
import s from './megacommerce.module.css';
import { LIVING_MARKETPLACE_WORLD_ID } from '../homepage-living-marketplace/world';
import { LEGACY_HOME_SLOTS } from './imagery';
/** No offer copies or counter data are manufactured for the continuous feed. */
export function CompactOfferRail({ items, locale, commerce, label, id }: {
    items: readonly HomepageItem[];
    locale: HomepageLocale;
    commerce: CommerceState;
    label: string;
    id: string;
}) {
    const rail = useRef<HTMLDivElement>(null), paused = useRef(0), visible = useRef(false), drag = useRef<{
        x: number;
        scroll: number;
        moved: boolean;
    } | null>(null);
    const rows = useMemo(() => unique(items).slice(0, RAIL_LIMIT), [items]);
    const pause = () => { paused.current = performance.now() + 5000; };
    useEffect(() => {
        const node = rail.current;
        if (!node)
            return;
        const reduced = matchMedia('(prefers-reduced-motion: reduce)'), observer = new IntersectionObserver(entries => { visible.current = entries[0]?.isIntersecting ?? false; }, { rootMargin: '80px' });
        observer.observe(node);
        let frame = 0, previous = 0, offset = 0;
        const tick = (now: number) => {
            const dt = previous ? Math.min(now - previous, 64) : 0;
            previous = now;
            if (visible.current && !document.hidden && !reduced.matches && now > paused.current && !node.matches(':hover') && !node.contains(document.activeElement)) {
                const max = node.scrollWidth - node.clientWidth;
                if (max > 1) {
                    const current = node.scrollLeft;
                    if (Math.abs(current - offset) > 2)
                        offset = current;
                    offset += dt * .014;
                    if (offset > max)
                        offset = 0;
                    node.scrollLeft = offset;
                }
            }
            frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => { cancelAnimationFrame(frame); observer.disconnect(); };
    }, [rows.map(item => item.id).join('|')]);
    const move = (direction: number) => { pause(); rail.current?.scrollBy({ left: direction * (rail.current.clientWidth * .8), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); };
    return <div className={s.railShell} data-home-rail={id}>
  <div id={id} className={s.rail} ref={rail} dir="ltr" role="region" aria-label={label} tabIndex={0} onDragStart={event => event.preventDefault()} onPointerDown={event => { pause(); if (event.pointerType === 'mouse' && event.button === 0 && !(event.target as HTMLElement).closest('button'))
        drag.current = { x: event.clientX, scroll: event.currentTarget.scrollLeft, moved: false }; }} onPointerMove={event => { const state = drag.current; if (!state)
        return; const delta = event.clientX - state.x; if (Math.abs(delta) > 6) {
        state.moved = true;
        event.currentTarget.scrollLeft = state.scroll - delta;
        event.preventDefault();
    } }} onPointerUp={() => { if (!drag.current?.moved)
        drag.current = null; }} onPointerLeave={() => { drag.current = null; }} onClickCapture={event => { if (drag.current?.moved) {
        event.preventDefault();
        event.stopPropagation();
        drag.current = null;
    } }} onWheel={pause} onFocusCapture={pause} onKeyDown={event => { pause(); if (event.target === event.currentTarget && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
        event.preventDefault();
        move(event.key === 'ArrowRight' ? 1 : -1);
    } }}>
   {rows.map(item => <div className={s.cardSlot} key={item.id} data-half-card={item.id}><div className={s.cardScale}><OfferCard item={item} locale={locale} commerce={commerce}/></div></div>)}
  </div>
  <div className={s.railControls}><button type="button" aria-label={`${translate(C.previous, locale)} · ${label}`} aria-controls={id} onClick={() => move(-1)}><ArrowLeft /></button><button type="button" aria-label={`${translate(C.next, locale)} · ${label}`} aria-controls={id} onClick={() => move(1)}><ArrowRight /></button></div>
 </div>;
}
/** The twelve native gateways always occupy a single row. Overflow moves the original links left to right, without duplicate destinations. */
function WorldAccess({ worlds, locale, label, photoForWorld }: {
    worlds: ReturnType<typeof getPublicStorefrontNavigation>;
    locale: HomepageLocale;
    label: string;
    photoForWorld: (world: string) => string;
}) {
    const viewport = useRef<HTMLDivElement>(null), pausedUntil = useRef(0);
    const pause = () => { pausedUntil.current = performance.now() + 3000; };
    useEffect(() => {
        const node = viewport.current;
        if (!node) return;
        const reduced = matchMedia('(prefers-reduced-motion: reduce)');
        let visible = false, frame = 0, last = 0, offset = 0, hadOverflow = false;
        const observer = new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting ?? false; });
        observer.observe(node);
        const tick = (now: number) => {
            const dt = last ? Math.min(now - last, 64) : 0;
            last = now;
            const keyboardFocus = node.matches(':focus-visible') || Boolean(node.querySelector(':focus-visible'));
            const max = node.scrollWidth - node.clientWidth;
            if (max <= 1) {
                hadOverflow = false;
                offset = 0;
            } else if (!reduced.matches && visible && !document.hidden && now > pausedUntil.current && !keyboardFocus && !node.matches(':hover')) {
                if (!hadOverflow) {
                    hadOverflow = true;
                    offset = max;
                } else {
                    if (Math.abs(node.scrollLeft - offset) > 2) offset = node.scrollLeft;
                    // Decreasing scrollLeft moves the visible photographs physically left to right.
                    offset -= dt * .008;
                    if (offset < 0) offset = max;
                }
                node.scrollLeft = Math.max(0, Math.min(max, offset));
            }
            frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => { cancelAnimationFrame(frame); observer.disconnect(); };
    }, []);
    return <div ref={viewport} className={s.worldFeed} data-home-world-feed dir="ltr" role="region" aria-label={label} tabIndex={0} onPointerDown={pause} onWheel={pause} onFocusCapture={pause} onKeyDown={event => {
        if (event.target !== event.currentTarget || !['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
        event.preventDefault(); pause();
        event.currentTarget.scrollBy({ left: (event.key === 'ArrowRight' ? 1 : -1) * event.currentTarget.clientWidth * .7, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }}><div className={s.worldLinks} data-home-world-links>{worlds.map((world, index) => <Link key={world.key} href={world.href} data-storefront-gateway={world.key} dir={locale === 'ar' ? 'rtl' : 'ltr'} title={world.label}><Photo slot={`visual.living-commerce-homepage.3.${index}`} src={photoForWorld(world.key)} alt=""/><b>{world.label}</b></Link>)}</div></div>;
}

type HomeScope = {
    locale: HomepageLocale;
    t: (copy: Copy) => string;
    link: (world: string) => string;
    reveal: (items: readonly HomepageItem[], title: string) => void;
    selectFamily: (key: string) => void;
    items: HomepageItem[];
    commerce: CommerceState;
};
const HomeContext = createContext<HomeScope | null>(null);
const RETIRED_HOME_SHORTCUTS = new Set(['flagship-family', 'flagship-academy', 'flagship-partner-os']);
function useHome() { const value = useContext(HomeContext); if (!value)
    throw Error('Missing homepage context'); return value; }
function Banner({ name, small = false, children }: {
    name: string;
    small?: boolean;
    children?: ReactNode;
}) {
    const { t, link } = useHome();
    const b = BANNERS[name];
    const Heading = name === 'hero' ? 'h1' : 'h2';
    return <section className={`${s.banner} ${small ? s.smallBanner : ''}`} data-promo={name} data-tone={b.tone}>
   <div className={s.bannerPhoto}><Photo slot={LEGACY_HOME_SLOTS[name] || `commerce.r1.${name}`} src={b.image} alt="" priority={name === 'hero'}/></div>
   <div className={s.bannerCopy}><Heading>{t(b.title)}</Heading><p>{t(b.lead)}</p><div className={s.bannerActions}><Link className={s.action} href={link(name === 'hero' ? 'marketplace' : b.world)}>{t(name === 'hero' ? COPY.explore : COPY.discover)}<ArrowRight /></Link>{name === 'hero' ? <a className={s.secondary} href="#home-discovery">{t(COPY.need)}</a> : null}</div></div>{children}
  </section>;
}
function Families({ keys }: {
    keys: readonly string[];
}) { const { t, selectFamily } = useHome(); return <div className={s.familyLinks}>{keys.map(key => { const f = NATIVE_FAMILIES.find(f => f.key === key); return f ? <button type="button" key={key} data-native-family={key} onClick={() => selectFamily(key)}><span>{t(f.label)}</span><ArrowRight /></button> : null; })}</div>; }
function Shelf({ id, title, items, world = 'marketplace', side, inspectable = true }: {
    id: string;
    title: Copy;
    items: readonly HomepageItem[];
    world?: string;
    side?: ReactNode;
    inspectable?: boolean;
}) {
    const { t, link, reveal, locale, commerce } = useHome();
    return <section id={`home-${id}`} className={s.shelf} data-home-module={id}><div className={s.sectionHead}><h2>{t(title)}</h2>{items.length && inspectable ? <button type="button" onClick={() => reveal(items, t(title))}>{t(COPY.all)}<ArrowRight /></button> : <Link href={link(world)}>{t(COPY.gateway)}<ArrowRight /></Link>}</div><div className={side ? s.withSide : ''}>{side}{items.length ? <CompactOfferRail items={items} locale={locale} commerce={commerce} label={t(title)} id={`rail-${id}`}/> : <Link className={s.emptyGateway} href={link(world)}>{t(COPY.empty)}<ArrowRight /></Link>}</div></section>;
}
function Range({ name }: {
    name: string;
}) { const { items } = useHome(); const range = BUSINESS_RANGES.find(value => value.key === name)!; return <div data-business-range={name}><Shelf id={`business-${name}`} title={range.label} items={rangeItems(items, name)} world="establishments"/></div>; }
export function MegaCommerceHomepage({ experience }: {
    experience: HomepageExperience;
}) {
  const owcMarket=useMarketCurrency();
    const locale = experience.locale, t = (copy: Copy) => copy[locale], base = homePath(locale), inventory = useMemo(() => homeInventory(experience), [experience]);
    const commerce = useCommerce(experience, inventory.items), worlds = getPublicStorefrontNavigation(locale);
    // Permanently retire only these three legacy shortcuts; do not affect other published campaigns.
    const campaigns = experience.campaigns.filter(campaign => !RETIRED_HOME_SHORTCUTS.has(campaign.campaign_key));
    const [resultPage, setResultPage] = useState(0);
    const [family, setFamily] = useState(''), [query, setQuery] = useState(''), [focused, setFocused] = useState<{
        title: string;
        ids: string[];
    } | null>(null);
    const familyRef = useRef<HTMLDivElement>(null);
    const reveal = (items: readonly HomepageItem[], title: string) => { setResultPage(0); setFamily(''); setQuery(''); setFocused({ title, ids: items.map(item => item.id) }); requestAnimationFrame(() => familyRef.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' })); };
    const selectFamily = (key: string) => { setFocused(null); setQuery(''); setFamily(key); requestAnimationFrame(() => familyRef.current?.scrollIntoView({ block: 'start' })); };
    useEffect(() => setResultPage(0), [family, query]);
    const selectedFamily = NATIVE_FAMILIES.find(value => value.key === family);
    const filtered = inventory.items.filter(item => (!family || schema(item) === family) && (!focused || focused.ids.includes(item.id)) && (!query || `${item.name} ${item.short_description || ''} ${item.category_title || ''}`.toLocaleLowerCase(locale).includes(query.toLocaleLowerCase(locale))));
    const photoForWorld = (world: string) => `/angelcare-marketplace/discovery-r1/${world}.webp`;
    const link = (world: string) => homePath(locale, world);
    const children = nativeItems(inventory.items, ['learning-homework-support']), development = nativeItems(inventory.items, ['montessori-home-service', 'non-medical-support-service']), cards = nativeItems(inventory.items, ['flashcards-learning-product']), kits = nativeItems(inventory.items, ['montessori-development-kit']), events = nativeItems(inventory.items, ['events-group-childcare']), courses = nativeItems(inventory.items, ['academy-course', 'academy-cohort', 'certification-pathway', 'institutional-training']);
    const collectionItems = canonicalCollections(experience, inventory.items);
    const selections = (ids: readonly string[]) => ids.flatMap(id => inventory.items.find(item => item.id === id) || []);
    return <HomeContext.Provider value={{ locale, t, link, reveal, selectFamily, items: inventory.items, commerce }}><div className={s.page} dir={locale === 'ar' ? 'rtl' : 'ltr'} lang={locale} data-ac-homepage-world={LIVING_MARKETPLACE_WORLD_ID} data-home-body="megacommerce-r1" data-home-card-scale="0.5">
  <div className={s.hero} data-home-module="hero"><Banner name="hero"/><div className={s.heroStack}><Banner name="heroKits" small/><Banner name="heroCare" small/></div></div>
  <PromoSlot anchor="after-hero"/><section className={s.worlds} data-home-module="worlds"><h2>{t(COPY.worlds)}</h2><WorldAccess worlds={worlds} locale={locale} label={t(COPY.worlds)} photoForWorld={photoForWorld}/></section>
  <PromoSlot anchor="after-worlds"/>{campaigns.length ? <section className={s.campaigns} aria-label={t(COPY.campaigns)}>{campaigns.map(campaign => <Link key={campaign.id} href={safeHref(campaign.primary_cta_href, link('marketplace'))} data-home-campaign={campaign.campaign_key} title={campaign.title} aria-label={campaign.title}><b>{campaignAccessLabel(campaign.campaign_key, campaign.title, locale)}</b><ArrowRight /></Link>)}</section> : null}
  <div className={s.finder} id="home-discovery" ref={familyRef}><label><Search aria-hidden="true"/><input type="search" value={query} onChange={event => { setFocused(null); setQuery(event.target.value); }} placeholder={t(COPY.search)} aria-label={t(COPY.search)}/></label><select value={family} aria-label={t(COPY.familyDirectory)} onChange={event => { setFocused(null); setFamily(event.target.value); }}><option value="">{t(COPY.familyDirectory)}</option>{NATIVE_FAMILIES.map(value => <option key={value.key} value={value.key}>{t(value.label)}</option>)}</select>{family || query || focused ? <button type="button" onClick={() => { setFamily(''); setQuery(''); setFocused(null); }}>{t(COPY.reset)}<X /></button> : null}</div>
  {family || query || focused ? <div className={s.results} role="region" aria-live="polite" aria-label={t(COPY.results)}><Shelf id="search-results" title={focused ? text(focused.title, focused.title, focused.title) : selectedFamily?.label || COPY.results} items={filtered.slice(resultPage * RAIL_LIMIT, (resultPage + 1) * RAIL_LIMIT)} world={selectedFamily?.world || 'marketplace'} inspectable={false}/>{filtered.length > RAIL_LIMIT ? <div className={s.pagination}><button type="button" disabled={resultPage === 0} onClick={() => setResultPage(page => page - 1)}>{translate(C.previous, locale)}</button><span>{resultPage + 1} / {Math.ceil(filtered.length / RAIL_LIMIT)}</span><button type="button" disabled={(resultPage + 1) * RAIL_LIMIT >= filtered.length} onClick={() => setResultPage(page => page + 1)}>{translate(C.next, locale)}</button></div> : null}</div> : null}
  <Shelf id="selections" title={COPY.picks} items={inventory.picks}/>
  <Banner name="care"><Families keys={NATIVE_FAMILIES.slice(0, 6).map(f => f.key)}/></Banner>
  <Shelf id="care" title={COPY.care} items={inventory.care} world="home-services"/>
  <div className={s.split}><Banner name="homework" small/><Banner name="baby" small/></div>
  <div className={s.split} data-home-rail-group="2"><Shelf id="homework" title={COPY.homework} items={children} world="home-services"/><Shelf id="baby" title={COPY.baby} items={inventory.baby} world="families"/></div>
  <Banner name="development"/>
  <Families keys={['montessori-home-service', 'learning-homework-support', 'non-medical-support-service']}/>
  <Shelf id="development" title={COPY.development} items={development} world="development"/>
  <Banner name="flashcards"/>
  <Shelf id="flashcards" title={COPY.flashcards} items={cards} world="kits"/>
  <div className={s.department}><Banner name="kits" small/><Shelf id="kits" title={COPY.kits} items={kits} world="kits"/></div>
  <Families keys={['flashcards-learning-product', 'montessori-development-kit', 'development-game', 'activity-subscription-box', 'digital-learning-resource', 'parent-workshop']}/>
  <div className={s.split}><Banner name="events" small/><Banner name="holidays" small/></div>
  <Families keys={['events-group-childcare', 'holiday-excursion-programme', 'preschool-admission']}/>
  <Shelf id="events" title={COPY.events} items={events} world="families"/>
  <section className={s.transition}><h2>{t(COPY.proTransition)}</h2><div>{worlds.filter(w => ['academy', 'establishments', 'hospitality', 'corporates', 'health-partners'].includes(w.key)).map(w => <Link key={w.key} href={w.href}>{w.label}<ArrowRight /></Link>)}</div></section>
  <Banner name="academy"/>
  <Shelf id="academy" title={COPY.courses} items={courses} world="academy"/>
  <Families keys={['academy-course', 'academy-cohort', 'certification-pathway', 'institutional-training']}/>
  <Banner name="professional"/>
  <Families keys={['school-managed-programme', 'school-staff-reinforcement', 'event-venue-programme', 'custom-managed-solution']}/>
  <Banner name="welcome"/>
  <Range name="welcome"/>
  <div className={s.split}><Banner name="furniture" small/><Banner name="merchandise" small/></div>
  <div className={s.split} data-home-rail-group="2"><Range name="furniture"/><Range name="gifts"/></div>
  <Range name="merchandise"/>
  <Banner name="meals"/><Range name="meals"/>
  <div className={s.department}><Banner name="seasonal" small/><div className={s.split} data-home-rail-group="2"><Range name="seasonal"/><Range name="events"/></div></div>
  <Banner name="progress"/>
  <div className={s.thirds} data-home-rail-group="3"><Range name="writing"/><Range name="progress"/><Range name="observation"/></div>
  <Banner name="parenttrust"/>
  <div className={s.thirds} data-home-rail-group="3"><Range name="messages"/><Range name="reports"/><Range name="engagement"/></div>
  <Banner name="parenttrustBreak" small/>
  <div className={s.split} data-home-rail-group="2"><Range name="relationships"/><Range name="privacy"/></div>
  <div className={s.department}><Banner name="hospitality" small/><Shelf id="hospitality" title={COPY.hospitality} items={nativeItems(inventory.items, ['hospitality-kids-programme'])} world="hospitality"/></div>
  <Families keys={['hospitality-kids-programme']}/>
  <div className={s.split}><Banner name="corporate" small/><Banner name="health" small/></div>
  <div className={s.split} data-home-rail-group="2"><Shelf id="corporate" title={COPY.corporate} items={nativeItems(inventory.items, ['corporate-childcare-benefit'])} world="corporates"/><Shelf id="health" title={COPY.health} items={nativeItems(inventory.items, ['health-adjacent-programme'])} world="health-partners"/></div>
  <Families keys={['corporate-childcare-benefit', 'health-adjacent-programme']}/>
  <div className={s.split}><div><Banner name="os" small/>{experience.partnerPlans.length ? <div className={s.plans}>{experience.partnerPlans.map(plan => <Link key={plan.id} href={link('partner-os')}><b>{plan.name}</b><span>{t(COPY.plans)}</span><ArrowRight /></Link>)}</div> : null}</div><Banner name="quality" small/></div>
  <Families keys={['partner-os-plan', 'quality-check-assessment']}/>
  <Link className={s.custom} href={link('professionals')}>{t(COPY.custom)}<ArrowRight /></Link>
  {experience.composition.filter(section => section.visible && section.items.length).map(section => <Shelf key={section.id} id={`published-${section.section_key}`} title={text(section.title, section.title, section.title)} items={inventory.items.filter(item => section.items.some(candidate => candidate.id === item.id))}/>)}
  <section className={s.collections} data-home-module="collections"><h2>{t(COPY.collections)}</h2><div>{collectionItems.map(collection => <button type="button" key={collection.id} onClick={() => reveal(collection.items, collection.title)}><Photo src={collection.items[0]?.media_url || null} alt="" contain/><b>{collection.title}</b><ArrowRight /></button>)}{worlds.slice(0, 5).map(world => <Link key={world.key} href={world.href}><Photo slot={`commerce.r1.closing-${world.key}`} src={photoForWorld(world.key)} alt=""/><b>{world.label}</b><ArrowRight /></Link>)}</div></section>
  {commerce.saved.length ? <Shelf id="saved" title={COPY.saved} items={selections(commerce.saved)}/> : null}
  {commerce.recent.length ? <><Shelf id="continue" title={COPY.recent} items={selections(commerce.recent)}/><button className={s.textButton} type="button" onClick={commerce.clearRecent}>{t(COPY.clear)}</button></> : null}
  {commerce.compared.length ? <section className={s.comparison} data-home-module="comparison"><div className={s.sectionHead}><h2>{t(COPY.compare)}</h2><Link href={`${base}/marketplace/compare`}>{t(COPY.compare)}<ArrowRight /></Link></div><div>{selections(commerce.compared).map(item => <article key={item.id}><Link href={`${base}/marketplace/item/${encodeURIComponent(item.slug)}`}>{item.name}</Link><strong>{marketOfferLabel(item,locale,price(item, locale),owcMarket)}</strong><span>{availability(item, locale)}</span><button type="button" disabled={commerce.pending.some(key => key.startsWith('compare:'))} aria-label={`${t(COPY.close)} · ${item.name}`} onClick={() => void commerce.select(item.id, 'compare')}><X /></button></article>)}</div></section> : null}

  <section className={s.transition} data-home-module="finale"><h2>{t(COPY.finder)}</h2><div>{worlds.filter(w => ['families', 'establishments', 'academy', 'professionals'].includes(w.key)).map(w => <Link key={w.key} href={w.href}>{w.label}<ArrowRight /></Link>)}</div></section>
  {commerce.error ? <div className={s.toast} role="alert"><p>{translate(C[commerce.error], locale)}</p><button type="button" onClick={commerce.dismissError} aria-label={t(COPY.close)}><X /></button></div> : null}
 </div></HomeContext.Provider>;
}
