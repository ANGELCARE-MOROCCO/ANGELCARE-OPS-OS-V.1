import type { HomepageExperience, HomepageItem, HomepageLocale } from '../homepage-flagship/types';
import { canonicalItems, configuration, matchesNeed, schema, showcaseItems } from '../homepage-living-marketplace/immersive/contract';
export type Copy = Record<HomepageLocale, string>;
export const text = (fr: string, en: string, ar: string): Copy => ({ fr, en, ar });
export const NATIVE_FAMILIES = [
    {
        "key": "home-childcare-one-time",
        "label": {
            "fr": "Garde d’enfants à domicile · ponctuelle",
            "en": "One-time home childcare",
            "ar": "رعاية الأطفال المنزلية لمرة واحدة"
        },
        "world": "home-services",
        "segment": "b2c_family"
    },
    {
        "key": "home-childcare-recurring",
        "label": {
            "fr": "Garde d’enfants à domicile · récurrente",
            "en": "Recurring home childcare",
            "ar": "رعاية أطفال منزلية متكررة"
        },
        "world": "home-services",
        "segment": "b2c_family"
    },
    {
        "key": "school-pickup-care",
        "label": {
            "fr": "Sortie d’école & garde après l’école",
            "en": "School pickup and after-school care",
            "ar": "الاستلام من المدرسة والرعاية بعدها"
        },
        "world": "home-services",
        "segment": "b2c_family"
    },
    {
        "key": "overnight-extended-care",
        "label": {
            "fr": "Garde de nuit & horaires étendus",
            "en": "Overnight and extended-hours care",
            "ar": "الرعاية الليلية والممتدة"
        },
        "world": "home-services",
        "segment": "b2c_family"
    },
    {
        "key": "emergency-last-minute-care",
        "label": {
            "fr": "Garde urgente & dernière minute",
            "en": "Emergency and last-minute childcare",
            "ar": "رعاية طارئة وفي اللحظة الأخيرة"
        },
        "world": "home-services",
        "segment": "b2c_family"
    },
    {
        "key": "hotel-travel-childcare",
        "label": {
            "fr": "Garde hôtel, voyage & lieu temporaire",
            "en": "Hotel and travel childcare",
            "ar": "رعاية الأطفال في الفندق والسفر"
        },
        "world": "home-services",
        "segment": "b2c_family"
    },
    {
        "key": "events-group-childcare",
        "label": {
            "fr": "Garde événementielle & groupe",
            "en": "Event and group childcare",
            "ar": "رعاية الأطفال للفعاليات والمجموعات"
        },
        "world": "families",
        "segment": "b2c_family"
    },
    {
        "key": "holiday-excursion-programme",
        "label": {
            "fr": "Programmes vacances & excursions",
            "en": "Holiday and excursion programmes",
            "ar": "برامج العطل والرحلات"
        },
        "world": "families",
        "segment": "b2c_family"
    },
    {
        "key": "montessori-home-service",
        "label": {
            "fr": "Montessori à domicile",
            "en": "Montessori at home",
            "ar": "مونتيسوري في المنزل"
        },
        "world": "development",
        "segment": "b2c_family"
    },
    {
        "key": "learning-homework-support",
        "label": {
            "fr": "Soutien scolaire & devoirs",
            "en": "Learning and homework support",
            "ar": "الدعم الدراسي والواجبات"
        },
        "world": "home-services",
        "segment": "b2c_family"
    },
    {
        "key": "non-medical-support-service",
        "label": {
            "fr": "Support enfant non médical",
            "en": "Non-medical child support",
            "ar": "دعم الطفل غير الطبي"
        },
        "world": "families",
        "segment": "b2c_family"
    },
    {
        "key": "flashcards-learning-product",
        "label": {
            "fr": "Flashcards & cartes pédagogiques",
            "en": "Flashcards and learning cards",
            "ar": "بطاقات تعليمية"
        },
        "world": "kits",
        "segment": "b2c_product_buyer"
    },
    {
        "key": "montessori-development-kit",
        "label": {
            "fr": "Kits Montessori & développement",
            "en": "Montessori and development kits",
            "ar": "أطقم مونتيسوري والتطوير"
        },
        "world": "kits",
        "segment": "b2c_product_buyer"
    },
    {
        "key": "development-game",
        "label": {
            "fr": "Jeux de développement",
            "en": "Development games",
            "ar": "ألعاب التطوير"
        },
        "world": "kits",
        "segment": "b2c_product_buyer"
    },
    {
        "key": "activity-subscription-box",
        "label": {
            "fr": "Box d’activités & abonnement",
            "en": "Activity and subscription boxes",
            "ar": "صناديق الأنشطة والاشتراك"
        },
        "world": "kits",
        "segment": "b2c_product_buyer"
    },
    {
        "key": "digital-learning-resource",
        "label": {
            "fr": "Ressources pédagogiques digitales",
            "en": "Digital learning resources",
            "ar": "موارد تعليمية رقمية"
        },
        "world": "kits",
        "segment": "b2c_product_buyer"
    },
    {
        "key": "preschool-admission",
        "label": {
            "fr": "Admission crèche & préscolaire",
            "en": "Kindergarten and preschool admissions",
            "ar": "قبول الحضانة ورياض الأطفال"
        },
        "world": "establishments",
        "segment": "b2c_family"
    },
    {
        "key": "academy-course",
        "label": {
            "fr": "Cours Academy",
            "en": "Academy course",
            "ar": "دورة الأكاديمية"
        },
        "world": "academy",
        "segment": "b2c_learner"
    },
    {
        "key": "academy-cohort",
        "label": {
            "fr": "Cohorte Academy",
            "en": "Academy cohort",
            "ar": "دفعة الأكاديمية"
        },
        "world": "academy",
        "segment": "b2c_learner"
    },
    {
        "key": "certification-pathway",
        "label": {
            "fr": "Parcours certifiant",
            "en": "Certification pathway",
            "ar": "مسار الشهادة"
        },
        "world": "academy",
        "segment": "b2c_learner"
    },
    {
        "key": "parent-workshop",
        "label": {
            "fr": "Atelier parents",
            "en": "Parent workshop",
            "ar": "ورشة للوالدين"
        },
        "world": "families",
        "segment": "b2c_family"
    },
    {
        "key": "institutional-training",
        "label": {
            "fr": "Formation professionnelle & institutionnelle",
            "en": "Professional and institutional training",
            "ar": "التدريب المهني والمؤسسي"
        },
        "world": "professionals",
        "segment": "b2b_organization"
    },
    {
        "key": "school-managed-programme",
        "label": {
            "fr": "Programme géré école & crèche",
            "en": "Managed school and crèche programme",
            "ar": "برنامج مُدار للمدارس والحضانات"
        },
        "world": "establishments",
        "segment": "b2b_school"
    },
    {
        "key": "school-staff-reinforcement",
        "label": {
            "fr": "Renfort de personnel école & crèche",
            "en": "School and crèche staff reinforcement",
            "ar": "تعزيز طاقم المدارس والحضانات"
        },
        "world": "establishments",
        "segment": "b2b_school"
    },
    {
        "key": "hospitality-kids-programme",
        "label": {
            "fr": "Programme Hospitality Kids Friendly",
            "en": "Hospitality kids-friendly programme",
            "ar": "برنامج الضيافة الصديقة للأطفال"
        },
        "world": "hospitality",
        "segment": "b2b_hospitality"
    },
    {
        "key": "corporate-childcare-benefit",
        "label": {
            "fr": "Bénéfice childcare collaborateurs",
            "en": "Employee childcare benefit",
            "ar": "ميزة رعاية الأطفال للموظفين"
        },
        "world": "corporates",
        "segment": "b2b_corporate"
    },
    {
        "key": "health-adjacent-programme",
        "label": {
            "fr": "Programme partenaire santé non médical",
            "en": "Health-adjacent non-medical programme",
            "ar": "برنامج شريك صحي غير طبي"
        },
        "world": "health-partners",
        "segment": "b2b_health_partner"
    },
    {
        "key": "event-venue-programme",
        "label": {
            "fr": "Programme lieux, événements & institutions",
            "en": "Venue, event and institution programme",
            "ar": "برنامج الأماكن والفعاليات والمؤسسات"
        },
        "world": "establishments",
        "segment": "b2b_event_venue"
    },
    {
        "key": "partner-os-plan",
        "label": {
            "fr": "Plan Partner OS",
            "en": "Partner OS plan",
            "ar": "خطة نظام الشركاء"
        },
        "world": "partner-os",
        "segment": "b2b_partner"
    },
    {
        "key": "quality-check-assessment",
        "label": {
            "fr": "Évaluation Quality Check 360",
            "en": "Quality Check 360 assessment",
            "ar": "تقييم فحص الجودة 360"
        },
        "world": "quality-check",
        "segment": "b2b_organization"
    },
    {
        "key": "custom-managed-solution",
        "label": {
            "fr": "Solution gérée sur mesure",
            "en": "Custom managed solution",
            "ar": "حل مُدار مخصص"
        },
        "world": "professionals",
        "segment": "b2b_organization"
    }
] as const;
export const BUSINESS_RANGES = [
    {
        "key": "welcome",
        "prefixes": [
            "FWP-01"
        ],
        "label": {
            "fr": "Accueil & bienvenue",
            "en": "Welcome & first days",
            "ar": "الاستقبال والترحيب"
        }
    },
    {
        "key": "furniture",
        "prefixes": [
            "MFK-02"
        ],
        "label": {
            "fr": "Mobilier pédagogique",
            "en": "Learning furniture",
            "ar": "الأثاث التعليمي"
        }
    },
    {
        "key": "gifts",
        "prefixes": [
            "ACB13-ME05"
        ],
        "label": {
            "fr": "Coffrets & cadeaux d’établissement",
            "en": "School gift sets",
            "ar": "علب وهدايا المؤسسات"
        }
    },
    {
        "key": "merchandise",
        "prefixes": [
            "ME-05"
        ],
        "label": {
            "fr": "Textiles & objets école",
            "en": "School textiles & essentials",
            "ar": "منسوجات ولوازم المدرسة"
        }
    },
    {
        "key": "meals",
        "prefixes": [
            "HMRK"
        ],
        "label": {
            "fr": "Repas & routines d’établissement",
            "en": "Meals & daily routines",
            "ar": "الوجبات والروتين اليومي"
        }
    },
    {
        "key": "seasonal",
        "prefixes": [
            "PR-04"
        ],
        "label": {
            "fr": "Packs saisonniers & thèmes",
            "en": "Seasonal & themed packs",
            "ar": "مجموعات موسمية ومواضيعية"
        }
    },
    {
        "key": "events",
        "prefixes": [
            "EV-03"
        ],
        "label": {
            "fr": "Animations & événements d’école",
            "en": "School activities & events",
            "ar": "أنشطة وفعاليات المدرسة"
        }
    },
    {
        "key": "writing",
        "prefixes": [
            "PR-03"
        ],
        "label": {
            "fr": "Graphisme & pré-écriture",
            "en": "Mark-making & pre-writing",
            "ar": "التخطيط وما قبل الكتابة"
        }
    },
    {
        "key": "progress",
        "prefixes": [
            "PRT-05"
        ],
        "label": {
            "fr": "Suivi pédagogique",
            "en": "Learning progress",
            "ar": "المتابعة التربوية"
        }
    },
    {
        "key": "observation",
        "prefixes": [
            "IN-01"
        ],
        "label": {
            "fr": "Observation & inclusion",
            "en": "Observation & inclusion",
            "ar": "الملاحظة والدمج"
        }
    },
    {
        "key": "messages",
        "prefixes": [
            "PTD-01"
        ],
        "label": {
            "fr": "Messages du quotidien",
            "en": "Everyday messages",
            "ar": "التواصل اليومي"
        }
    },
    {
        "key": "reports",
        "prefixes": [
            "PTR-02"
        ],
        "label": {
            "fr": "Reporting enfant-famille",
            "en": "Child & family reporting",
            "ar": "تقارير الطفل والأسرة"
        }
    },
    {
        "key": "engagement",
        "prefixes": [
            "PHE-05"
        ],
        "label": {
            "fr": "Engagement à la maison",
            "en": "Learning together at home",
            "ar": "المشاركة في المنزل"
        }
    },
    {
        "key": "relationships",
        "prefixes": [
            "PTS-03"
        ],
        "label": {
            "fr": "Relation & rétention",
            "en": "Family relationships & retention",
            "ar": "العلاقة مع الأسر واستمراريتها"
        }
    },
    {
        "key": "privacy",
        "prefixes": [
            "PCC-04"
        ],
        "label": {
            "fr": "Communication & droits à l’image",
            "en": "Communication & image rights",
            "ar": "التواصل وحقوق الصورة"
        }
    }
] as const;
export const RAIL_LIMIT = 20;
export function unique(items: readonly HomepageItem[]): HomepageItem[] { return [...new Map(items.map(item => [item.id, item])).values()]; }
export function nativeItems(items: readonly HomepageItem[], keys: readonly string[]) { return items.filter(item => keys.includes(schema(item))); }
/** Stable native SKU families, independent of translations, names and catalogue order. */
export function rangeItems(items: readonly HomepageItem[], key: string) {
    const range = BUSINESS_RANGES.find(range => range.key === key);
    if (!range)
        return [];
    return items.filter(item => { if (schema(item) !== 'custom-managed-solution')
        return false; const config = configuration(item); const sku = String(config.sku || item.metadata.sku || item.item_key || '').toUpperCase(); return range.prefixes.some(prefix => sku === prefix || sku.startsWith(prefix + '-')); });
}
export function homeInventory(experience: HomepageExperience) {
    const items = canonicalItems(experience).filter(item => item.status === 'published');
    const baby = items.filter(item => item.kind === 'service' && (matchesNeed(item, 'baby') || item.metadata.provider_capability === 'home-care-postpartum' || configuration(item).provider_capability === 'home-care-postpartum'));
    const care = nativeItems(items, ['home-childcare-one-time', 'home-childcare-recurring', 'school-pickup-care', 'overnight-extended-care', 'emergency-last-minute-care', 'hotel-travel-childcare']).filter(item => !baby.some(b => b.id === item.id));
    const b2c = new Set(items.filter(item => NATIVE_FAMILIES.find(family => family.key === schema(item))?.segment.startsWith('b2c') && item.kind !== 'training').map(item => item.id));
    const picks = showcaseItems(unique([...experience.bestPickItems, ...experience.featuredItems, ...items]).filter(item => b2c.has(item.id)));
    return { items, baby, care, picks };
}
export const homePath = (locale: HomepageLocale, world = '') => `/angelcare-marketplace/${locale}${world ? '/' + world : ''}`;
