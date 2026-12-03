import type { ReactNode } from 'react';
import s from './marketplace-entry.module.css';

type MarketplaceLocale = 'fr' | 'en' | 'ar';
const entryLabels = { en: 'JOBKIX · GLOBAL CAREERS PLATFORM', fr: 'JOBKIX · Plateforme mondiale de carrières', ar: 'JOBKIX · منصة عالمية للتوظيف' } as const;

/** The brand pair deliberately stays physically LTR in Arabic Marketplace.
 * This is a shortcut outside the twelve-storefront registry. */
export function MarketplaceBrandPair({children,locale='en'}:{children:ReactNode;locale?:MarketplaceLocale}){
 return <span className={s.pair} dir="ltr">{children}<a href={`/jobkix/${locale}`} className={s.entry} aria-label={entryLabels[locale]}><img src="/jobkix/brand/jobkix-logo-color.png" width={1349} height={518} alt={entryLabels[locale]}/></a></span>;
}
