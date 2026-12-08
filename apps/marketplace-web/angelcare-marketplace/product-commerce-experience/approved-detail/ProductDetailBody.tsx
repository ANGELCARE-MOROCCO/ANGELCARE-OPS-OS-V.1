'use client';
import {BDBadge} from '../../bd-network/Badge';
import { useState, type ReactNode } from 'react';
import { preload } from 'react-dom';
import { ArrowRight, ArrowUpRight, Baby, BookOpen, CheckCircle2, ChevronRight, ClipboardCheck, Headphones, House, Layers3, Package, School, Scissors, Star, Truck, Users } from 'lucide-react';
import { Gallery, DetailFacts, FieldSymbol, InformationAccordion, Description } from '../../atomic-dossier/CommerceDesign';
import { localCopy } from '../../atomic-merchandising/model';
import { OfferDiscovery } from '../../offer-discovery/OfferDiscovery';
import type { DiscoverySelection } from '../../offer-discovery/model';
import { schemaLabel } from '../../atomic-dossier/contract';
import {marketPriceLabel,useMarketCurrency} from '../../one-world-currency/Runtime';
import { visibleSection, formatPrice, type ProductSection, type ProductView } from '../model';
import { heading } from '../copy';
import { contentEntries, criticalAssets, displayFacts, editorialStory, essentialFacts, guidanceSteps, handoverSteps, L, preparedFacts, productReference, safetyFacts, usageContexts } from './projection';
import { ProductReviews } from './ProductReviews';
import s from './approved-detail.module.css';
import { BOOKLET_SHEET, bookletIllustration, authoredContentImage } from './assets';
const contextsIcons = { House, Baby, School, Users };
export function ProductDetailBody({ view, prefix, purchase, previewOnly, previewDiscovery, onAdvice, onPurchase, summary, onSummary }: {
    view: ProductView;
    prefix: string;
    purchase: ReactNode;
    previewOnly: boolean;
    previewDiscovery?: DiscoverySelection;
    onAdvice: () => void;
    onPurchase: () => void;
    summary: {
        rating: number | null;
        count: number | null;
    };
    onSummary: (v: {
        rating: number | null;
        count: number;
    }) => void;
}) {
 const market=useMarketCurrency();
    const l = view.locale, roles = new Set(view.sections.filter(role => visibleSection(view, role))), enabled = (r: ProductSection) => roles.has(r), title = (r: ProductSection) => view.titles[r] || heading(l, r), entries = contentEntries(view), facts = essentialFacts(view), reference = productReference(view), contexts = usageContexts(view), steps = guidanceSteps(view), handover = handoverSteps(view), safety = safetyFacts(view), desire = editorialStory(view, 'desire'), understand = editorialStory(view, 'understand'), guidance = editorialStory(view, 'guidance'), [query, setQuery] = useState('');
    const id = (r: string) => prefix + '-' + r, reviewId = id('reviews'), specs = preparedFacts(view).filter(f => (f.label + ' ' + f.value).toLocaleLowerCase(l).includes(query.toLocaleLowerCase(l))), photo = view.slots.description || view.slots.context;
    for (const url of criticalAssets(view))
        preload(url, { as: 'image', fetchPriority: 'high' });
    if (entries.some(e => !e.image && !authoredContentImage(view, e.key) && bookletIllustration(view, e.title)))
        preload(BOOKLET_SHEET, { as: 'image', fetchPriority: 'low' });
    const navigation = [['description', L(l, 'Présentation', 'Overview', 'نظرة عامة')], ['contents', L(l, 'Contenu', 'Contents', 'المحتويات')], ['specifications', L(l, 'Caractéristiques', 'Specifications', 'المواصفات')], ['usage', L(l, 'Utilisation', 'Use', 'الاستخدام')], ['fulfillment', L(l, 'Livraison & conditions', 'Delivery & terms', 'التسليم والشروط')], ['conditions', L(l, 'Informations importantes', 'Important information', 'معلومات مهمة')], ['faq', L(l, 'Questions', 'Questions', 'الأسئلة')], ['reviews', L(l, 'Avis clients', 'Customer reviews', 'آراء العملاء')]].filter(([r]) => enabled(r as ProductSection));
    return <>
 {enabled('opening') ? <section className={s.hero} data-approved-product-hero>
  <div className={s.gallery}><Gallery media={view.media} name={view.name} locale={l}/></div>
  <div className={s.identity}><div className={s.identityTop}><span className={s.category}>{schemaLabel(view.schemaKey, l) || L(l, 'Produit', 'Product', 'منتج')}</span>{reference ? <small>{L(l, 'Réf.', 'Ref.', 'المرجع')} : {reference}</small> : null}{enabled('reviews') ? <a href={'#' + reviewId} className={s.reviewAccess}><Star />{summary.rating !== null ? summary.rating.toLocaleString(l, { maximumFractionDigits: 1 }) + ' / 5 · ' : ''}{L(l, 'Consulter les avis', 'Read reviews', 'قراءة الآراء')}</a> : null}</div>
   {!previewOnly&&<BDBadge kind="product" id={view.id}/>}<h1>{view.name}</h1>{view.lead ? <p className={s.lead}>{view.lead}</p> : null}{view.promise && view.promise !== view.lead ? <p className={s.promise}>{view.promise}</p> : null}
   {view.benefits.length ? <ul className={s.benefits}>{view.benefits.slice(0, 3).map((value, i) => <li key={i}><CheckCircle2 />{value}</li>)}</ul> : null}
   {facts.length ? <div className={s.identityFacts}><DetailFacts rows={facts.slice(0, 5)} compact locale={l}/></div> : null}
   {enabled('contents') && entries.length ? <a className={s.contentsPeek} href={'#' + id('contents')}><BookOpen /><div><strong>{title('contents')}</strong><span>{entries.slice(0, 5).map(e => e.title).join(' · ')}</span></div><ChevronRight /></a> : null}
  </div>
  <div className={s.purchase}>{purchase}</div>
 </section> : null}
 {navigation.length ? <nav className={s.anchors} aria-label={L(l, 'Rubriques du produit', 'Product sections', 'أقسام المنتج')}>{navigation.map(([r, label]) => <a key={r} href={'#' + id(r)}>{label}</a>)}</nav> : null}
 {facts.length ? <div className={s.factsStrip} data-product-essential-facts><DetailFacts rows={facts} compact locale={l}/></div> : null}
 {enabled('description') ? <section className={`${s.section} ${s.overview}`} id={id('description')}><div><h2>{desire ? localCopy(desire.heading, l) : title('description')}</h2><Description text={view.description}/>{view.benefits.length > 3 ? <ul className={s.moreBenefits}>{view.benefits.slice(3).map((value, i) => <li key={i}><CheckCircle2 />{value}</li>)}</ul> : null}</div>{photo || desire ? <EditorialPhoto src={photo?.url || desire!.image} alt={photo?.alt || ''} focus={photo ? undefined : desire?.focus} locale={l} editorial={!photo}/> : null}</section> : null}
 {enabled('context') && !enabled('description') && view.slots.context ? <section className={s.section}><h2>{title('context')}</h2><EditorialPhoto src={view.slots.context.url} alt={view.slots.context.alt} locale={l}/></section> : null}
 {enabled('contents') ? <section className={s.section} id={id('contents')} data-product-contents><h2>{title('contents')}</h2><div className={s.contentRail}>{entries.map((entry, i) => { const image = entry.image || authoredContentImage(view, entry.key), illustration = image ? null : bookletIllustration(view, entry.title); return <article key={entry.key} className={s.contentItem} data-included={entry.included}><header><b>{String(i + 1).padStart(2, '0')}</b><h3>{entry.title}</h3></header>{image ? <img src={image} alt={entry.title} width={260} height={150} loading="lazy"/> : illustration ? <div className={s.contentSprite} role="img" aria-label={L(l, 'Illustration du contenu : ', 'Content illustration: ', 'رسم توضيحي للمحتوى: ') + entry.title} data-content-illustration style={{ backgroundImage: `url("${illustration.src}")`, backgroundPosition: `${illustration.x}% ${illustration.y}%` }}/> : <div className={s.componentArtwork} aria-hidden="true" style={{ '--component-index': i % 5 } as React.CSSProperties}>{/ciseau|cut|قص/i.test(entry.title) ? <Scissors /> : <BookOpen />}<span>{entry.title}</span></div>}{entry.body ? <p>{entry.body}</p> : null}{illustration ? <small className={s.illustrationCaption}>{L(l, 'Illustration du contenu', 'Content illustration', 'رسم توضيحي للمحتوى')}</small> : null}</article>; })}</div>{view.slots.contents ? <EditorialPhoto src={view.slots.contents.url} alt={view.slots.contents.alt} locale={l}/> : null}</section> : null}
 <div className={s.detailPair}>
  {enabled('specifications') ? <section className={s.section} id={id('specifications')} data-product-full-specs><div className={s.sectionTop}><h2>{title('specifications')}</h2><label className={s.specSearch}><span className={s.srOnly}>{L(l, 'Filtrer les caractéristiques', 'Filter specifications', 'تصفية المواصفات')}</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder={L(l, 'Filtrer…', 'Filter…', 'تصفية…')}/></label></div><DetailFacts rows={specs} locale={l}/>{!specs.length ? <p>{L(l, 'Aucune caractéristique ne correspond.', 'No matching specification.', 'لا توجد مواصفة مطابقة.')}</p> : null}{view.slots.detail ? <EditorialPhoto src={view.slots.detail.url} alt={view.slots.detail.alt} locale={l}/> : null}</section> : null}
  {contexts.length ? <section className={s.section} data-product-uses><h2>{L(l, 'Pour quels usages ?', 'Where can it be used?', 'ما استخداماته؟')}</h2><div className={s.contexts}>{contexts.map(c => { const Icon = contextsIcons[c.icon as keyof typeof contextsIcons]; return <article key={c.key}><Icon /><div><h3>{c.title}</h3><small>{L(l, 'Selon l’âge et le niveau indiqué', 'Follow the stated age and level', 'وفق العمر والمستوى المحددين')}</small></div></article>; })}</div>{safety.length ? <div className={s.safety}>{safety.map(f => <p key={f.key}><FieldSymbol field={f.key}/>{f.value}</p>)}</div> : null}</section> : null}
  {understand ? <section className={`${s.section} ${s.campaign}`} data-product-campaign="understand"><EditorialPhoto src={understand.image} alt="" focus={understand.focus} locale={l} editorial/><div><h2>{localCopy(understand.heading, l)}</h2><p>{localCopy(understand.body, l)}</p><a href={'#' + id(enabled('usage') ? 'usage' : 'specifications')}>{L(l, 'Explorer les détails', 'Explore details', 'استكشاف التفاصيل')}<ArrowRight /></a></div></section> : null}
 </div>
 {enabled('usage') ? <section className={s.section} id={id('usage')} data-product-usage><h2>{title('usage')}</h2>{steps.length ? <ol className={s.steps}>{steps.map((step, i) => <li key={i}><b>{String(i + 1).padStart(2, '0')}</b><BookOpen /><p>{step}</p></li>)}</ol> : null}<div className={s.usageFacts}><DetailFacts rows={displayFacts(view.usage.filter(f=>!steps.includes(f.value)), l)} locale={l}/></div></section> : null}
 {enabled('fulfillment') || enabled('conditions') ? <div className={s.fulfillmentRow}>
  {enabled('fulfillment') ? <section className={s.section} id={id('fulfillment')}><h2>{title('fulfillment')}</h2>{handover.length ? <ol className={s.handover}>{handover.map((step, i) => <li key={i}>{i === 0 ? <ClipboardCheck /> : i === handover.length - 1 ? <Package /> : <Truck />}<span>{step}</span>{i < handover.length - 1 ? <ArrowRight /> : null}</li>)}</ol> : null}<DetailFacts rows={displayFacts(view.fulfillment.filter(f => !['customer_handover', 'fulfillment_customer_handover'].includes(f.key)), l)} locale={l}/>{view.afterPurchase ? <p>{view.afterPurchase}</p> : null}</section> : null}
  {enabled('conditions') ? <section className={s.section} id={id('conditions')}><h2>{title('conditions')}</h2><InformationAccordion rows={displayFacts(view.conditions, l)} locale={l}/>{view.proof.length ? <div className={s.proof}>{view.proof.map(p => <span key={p.key}><CheckCircle2 />{p.value}</span>)}</div> : null}</section> : null}
 </div> : null}
 {enabled('faq') ? <section className={s.section} id={id('faq')}><h2>{title('faq')}</h2><InformationAccordion rows={view.faq} locale={l}/></section> : null}
 {enabled('reviews') ? <ProductReviews view={view} id={reviewId} previewOnly={previewOnly} onSummary={onSummary}/> : null}
 {enabled('recommended') || enabled('bundle') || enabled('accessories') || enabled('alternatives') || enabled('assistance') ? <div className={s.discoveryRow}>
  {(enabled('recommended') || enabled('bundle') || enabled('accessories') || enabled('alternatives')) ? <div className={s.discovery}><OfferDiscovery slug={view.slug} currentId={view.id} locale={l} domain="product" previewSelection={previewDiscovery} allowedModes={[
                    ...(enabled('recommended') ? ['related' as const] : []),
                    ...(enabled('recommended') || enabled('alternatives') ? ['similar' as const] : []),
                    ...(enabled('bundle') || enabled('accessories') ? ['complementary' as const] : []),
                ]}/></div> : null}
  {enabled('assistance') ? <aside className={s.advice} data-product-advice><Headphones /><h2>{guidance ? localCopy(guidance.heading, l) : L(l, 'Besoin de choisir le bon support ?', 'Need help choosing?', 'هل تحتاج المساعدة في الاختيار؟')}</h2>{guidance ? <><p>{localCopy(guidance.body, l)}</p><EditorialPhoto src={view.slots.help?.url || guidance.image} alt="" focus={guidance.focus} locale={l} editorial/></> : null}<button type="button" className={s.primary} onClick={onAdvice}>{L(l, 'Parler à AngelCare', 'Talk to AngelCare', 'تواصل مع AngelCare')}<ArrowUpRight /></button></aside> : null}
 </div> : null}
 {enabled('recap') ? <div className={s.recap}><strong>{view.name}</strong><span>{facts.slice(0, 2).map(f => f.value).join(' · ')}</span><b>{marketPriceLabel(view,market,formatPrice)}</b><button className={s.primary} onClick={onPurchase}>{L(l, 'Votre sélection', 'Your selection', 'اختيارك')}<ArrowRight /></button></div> : null}
 </>;
}
function EditorialPhoto({ src, alt, focus, locale, editorial = false }: {
    src: string;
    alt: string;
    focus?: string;
    locale: ProductView['locale'];
    editorial?: boolean;
}) { const [failed, setFailed] = useState(false); if (failed)
    return null; return <figure className={s.editorialPhoto}><img src={src} alt={alt} loading="lazy" decoding="async" width={960} height={480} style={{ objectPosition: focus || '50% 50%' }} onError={() => setFailed(true)}/>{editorial ? <figcaption>{L(locale, 'Suggestion de mise en situation · les éléments inclus sont précisés dans le contenu.', 'Illustrative setting · included items are listed in the contents.', 'صورة توضيحية؛ العناصر المشمولة مذكورة في المحتويات.')}</figcaption> : null}</figure>; }
