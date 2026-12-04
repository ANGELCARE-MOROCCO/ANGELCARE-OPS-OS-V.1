import type { ProductView } from '../model';
/** Editorial illustrations from the approved cutting-booklet projection, never primary product media. */
export const BOOKLET_SHEET = '/angelcare-marketplace/product-detail-approved-r1/cutting-booklets-editorial.webp';
const titles = ['Premiers coups de ciseaux', 'Lignes droites', 'Courbes faciles', 'Formes à découper', 'Assemblages simples'];
export function bookletIllustration(view: ProductView, title: string) {
    if (view.schemaKey !== 'montessori-development-kit' || view.slug !== 'cahier-decoupage-securise')
        return null;
    const cell = titles.indexOf(title);
    return cell < 0 ? null : { src: BOOKLET_SHEET, x: (cell % 3) * 50, y: Math.floor(cell / 3) * 100 };
}
export function authoredContentImage(view: ProductView, key: string) { return view.media.find(m => m.key === 'contents:' + key && m.type.startsWith('image'))?.url || null; }
