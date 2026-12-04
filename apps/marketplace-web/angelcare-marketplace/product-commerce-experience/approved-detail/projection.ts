import { compactFacts } from '../../atomic-dossier/facts';
import { cleanPublicStructure } from '../../atomic-dossier/structured';
import { localized, printable, publicUrl, type ProductView, type Fact, type Locale } from '../model';
export const L = (locale: Locale, fr: string, en: string, ar: string) => locale === 'fr' ? fr : locale === 'ar' ? ar : en;
const object = (v: unknown): Record<string, unknown> => v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {};
export type ContentEntry = {
    key: string;
    title: string;
    body: string;
    image: string | null;
    included: boolean;
};
/** Enumerate only published content; never manufacture a pack size or duplicate component. */
export function contentEntries(view: ProductView): ContentEntry[] {
    const output: ContentEntry[] = [];
    const add = (key: string, value: unknown, label: string) => { const r = object(value), title = localized(r.title || r.label || r.name, view.locale) || (typeof value === 'string' ? value.trim() : ''), image = publicUrl(r.image || r.image_url), body = localized(r.description || r.body, view.locale); if (title)
        output.push({ key, title, body, image, included: true });
    else if (typeof value === 'boolean')
        output.push({ key, title: label, body: value ? '' : L(view.locale, 'Non inclus', 'Not included', 'غير مشمول'), image: null, included: value }); };
    for (const fact of [...view.contents, ...view.specs.filter(f => f.key === 'kit_contents')]) {
        const raw = cleanPublicStructure(fact.raw), r = object(raw);
        const nested = r.included_booklets ?? r.components ?? r.items ?? r.contents;
        if (Array.isArray(nested))
            nested.forEach((v, i) => add(fact.key + '-' + i, v, fact.label));
        else if (Array.isArray(raw))
            raw.forEach((v, i) => add(fact.key + '-' + i, v, fact.label));
        else if (typeof raw === 'boolean')
            add(fact.key, raw, fact.label);
        else {
            const value = printable(raw ?? fact.value, view.locale);
            if (value)
                output.push({ key: fact.key, title: fact.label, body: value === fact.label ? '' : value, image: publicUrl(r.image || r.image_url), included: true });
        }
    }
    return [...new Map(output.map(e => [e.title + '|' + e.body, e])).values()];
}
export function displayFacts(rows: Fact[], locale: Locale): Fact[] { return rows.map(row => { const raw = row.raw; if (raw === undefined || raw === null || typeof raw !== 'object' || Array.isArray(raw) && raw.every(v => typeof v !== 'object'))
    return { ...row, value: row.value || printable(raw, locale), raw: undefined }; return row; }); }
export function allFacts(view: ProductView) { return [...new Map([...view.specs, ...view.usage, ...view.conditions].map(f => [f.key, f])).values()]; }
export function essentialFacts(view: ProductView): Fact[] {
    const rows = allFacts(view), preferred = ['age_min', 'age_max', 'materials', 'material', 'difficulty', 'level', 'kit_type', 'number_of_cards', 'file_formats', 'access_format', 'supervision_level', 'learning_domains', 'competency_domains'];
    const ordered = [...preferred.flatMap(k => rows.filter(f => f.key === k)), ...view.facts];
    return compactFacts(displayFacts([...new Map(ordered.map(f => [f.key, f])).values()], view.locale), view.locale).slice(0, 6);
}
export function productReference(view: ProductView) { return view.specs.find(f => f.key === 'sku')?.value || view.reference; }
export function preparedFacts(view: ProductView): Fact[] { return compactFacts(displayFacts(view.specs.filter(f => !['stock_quantity', 'kit_contents'].includes(f.key)), view.locale), view.locale); }
export function usageContexts(view: ProductView) {
    const source = [view.description, view.lead, ...view.usage.map(f => f.value)].join(' ');
    return [
        { key: 'home', icon: 'House', title: L(view.locale, 'Maison', 'Home', 'المنزل'), pattern: /maison|\bhome\b|المنزل|البيت/i },
        { key: 'nursery', icon: 'Baby', title: L(view.locale, 'Crèche', 'Nursery', 'الحضانة'), pattern: /crèche|creche|nursery|حضانة/i },
        { key: 'school', icon: 'School', title: L(view.locale, 'Maternelle & école', 'Preschool & school', 'التعليم الأولي والمدرسة'), pattern: /maternelle|école|school|preschool|مدرسة|الأولي/i },
        { key: 'group', icon: 'Users', title: L(view.locale, 'Petit groupe', 'Small group', 'مجموعة صغيرة'), pattern: /petit groupe|small group|مجموعة صغيرة/i },
    ].filter(c => c.pattern.test(source));
}
export function handoverSteps(view: ProductView) { const source = view.fulfillment.find(f => f.key === 'customer_handover' || f.key === 'fulfillment_customer_handover')?.value || ''; return source.split(/→|\n/).map(s => s.trim()).filter(Boolean); }
export function guidanceSteps(view: ProductView) {
    const matching=[...view.usage,...view.contents].filter(f=>/activity_suggestions|preparation|instructions|printing_instructions|التحضير/.test(f.key.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()));
    return [...new Set(matching.flatMap(row=>{const raw=cleanPublicStructure(row.raw);return (Array.isArray(raw)?raw.map(x=>printable(x,view.locale)):row.value.split(/\n|•/)).map(s=>s.trim()).filter(Boolean)}))];
}
export function safetyFacts(view: ProductView) { return view.conditions.filter(f => /supervision|safety|care|warning/.test(f.key)); }
export function editorialStory(view: ProductView, role: 'desire' | 'understand' | 'guidance') { return view.editorial.enabled ? view.editorial.stories.find(s => s.role === role && !s.hidden) : undefined; }
export function criticalAssets(view: ProductView) { const cover = view.media.find(m => (m.key === 'primary') && m.type.startsWith('image')) || view.media.find(m => m.type.startsWith('image')); return cover ? [cover.url] : []; }
