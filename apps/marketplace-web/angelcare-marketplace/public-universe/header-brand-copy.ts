export const HEADER_BRAND_COPY = Object.freeze({
  audience: 'Kids, Families, Professionals',
  promise: 'Growing Together',
})

export type MarketplaceHeaderLocale = 'fr' | 'en' | 'ar'

// Preserve the original English brand-copy export for existing consumers.
export const HEADER_LOCALIZED_BRAND_COPY = Object.freeze({
  en: HEADER_BRAND_COPY,
  fr: { audience: 'Enfants, familles, professionnels', promise: 'Grandir ensemble' },
  ar: { audience: 'الأطفال والعائلات والمهنيون', promise: 'ننمو معًا' },
} satisfies Record<MarketplaceHeaderLocale, { audience: string; promise: string }>)

export const HEADER_LOCALE_COPY = Object.freeze({
  fr: { trust: 'Confiance & qualité', support: 'Assistance', professionals: 'Professionnels', menu: 'Ouvrir la navigation', searchLabel: 'Rechercher dans le Marketplace', account: 'Mon compte', publicNav: 'Navigation publique', contact: 'Contact', localeNav: 'Langue du Marketplace', languageNames: { fr: 'Français', en: 'Anglais', ar: 'Arabe' } },
  en: { trust: 'Trust & Quality', support: 'Support', professionals: 'Professionals', menu: 'Open navigation', searchLabel: 'Search the Marketplace', account: 'My account', publicNav: 'Public navigation', contact: 'Contact', localeNav: 'Marketplace language', languageNames: { fr: 'French', en: 'English', ar: 'Arabic' } },
  ar: { trust: 'الثقة والجودة', support: 'الدعم', professionals: 'المحترفون', menu: 'فتح قائمة التنقل', searchLabel: 'البحث في سوق أنجل كير', account: 'حسابي', publicNav: 'التنقل العام', contact: 'اتصل بنا', localeNav: 'لغة السوق', languageNames: { fr: 'الفرنسية', en: 'الإنجليزية', ar: 'العربية' } },
} satisfies Record<MarketplaceHeaderLocale, { trust: string; support: string; professionals: string; menu: string; searchLabel: string; account: string; publicNav: string; contact: string; localeNav: string; languageNames: Record<MarketplaceHeaderLocale, string> }>)
