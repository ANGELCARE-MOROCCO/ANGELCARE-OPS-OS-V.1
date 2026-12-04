import type { HomeEdition, Locale, Resource, Tri } from "../catalogue";

export const HOME_RAIL_LIMIT = 20;
export const HOME_CATALOGUE_PAGES = 16;
export const HOME_ART = "/kidflix/home-merchandising-r1/";
export const LEGACY_HOME_ORDER = ["worlds", "today", "printables", "grownups", "activities", "bundles", "ages", "skills", "new", "learning", "storytime", "challenge", "visual-cards", "tools", "video", "continuity", "closing"] as const;
export const LEGACY_COMPACT_HOME_ORDER = ["worlds", "today", "printables", "grownups", "bundles", "ages", "skills", "new", "learning", "continuity", "closing"] as const;
export const PREVIOUS_MAGAZINE_HOME_ORDER = ["worlds", "visual-cards", "today", "learning", "grownups", "challenge", "activities", "new", "tools", "continuity", "ages", "skills", "printables", "storytime", "video", "bundles", "closing"] as const;
export const MAGAZINE_HOME_ORDER = ["worlds", "today", "visual-cards", "printables", "storytime", "video", "learning", "challenge", "activities", "tools", "grownups", "bundles", "new", "continuity", "ages", "skills", "closing"] as const;

export const copy = {
  eyebrow: ["FREE KIDFLIX EXPERIENCES · FAMILIES, SCHOOLS & PROFESSIONALS", "EXPÉRIENCES KIDFLIX GRATUITES · FAMILLES, ÉCOLES & PROFESSIONNELS", "تجارب KIDFLIX مجانية · للأسر والمدارس والمهنيين"],
  headline: ["More ways to learn. One free place to explore.", "Toutes les façons d’apprendre. Un seul endroit, gratuit.", "طرق أكثر للتعلّم. مكان واحد ومجاني للاكتشاف."],
  intro: ["16 native worlds for children, families, schools and professionals: read, play, create, practise and prepare your next discovery.", "16 univers natifs pour les enfants, les familles, les écoles et les professionnels : lire, jouer, créer, s’entraîner et préparer vos prochaines découvertes.", "16 عالماً للأطفال والأسر والمدارس والمهنيين: للقراءة واللعب والإبداع والتدريب والتحضير لاكتشافاتكم القادمة."],
  explore: ["Explore all resources", "Explorer toutes les ressources", "استكشف جميع الموارد"],
  discover: ["Explore", "Explorer", "استكشف"],
  more: ["MORE TO DISCOVER", "ENCORE PLUS DE DÉCOUVERTES", "المزيد من الاكتشافات"],
  also: ["MORE THEMES TO EXPLORE", "AUTRES THÈMES À EXPLORER", "مواضيع أخرى للاستكشاف"],
  guide: ["GUIDE & ARTICLE", "GUIDE & ARTICLE", "دليل ومقال"],
  read: ["Read the guide", "Lire le guide", "اقرأ الدليل"],
  age: ["BY AGE", "PAR ÂGE", "حسب العمر"],
  ageTitle: ["A discovery at your own pace", "À chacun son rythme", "لكلٍّ وتيرته"],
  language: ["BY LANGUAGE", "PAR LANGUE", "حسب اللغة"],
  languageTitle: ["Discoveries in other languages", "Les découvertes aussi en d’autres langues", "اكتشافات بلغات أخرى أيضًا"],
  choose: ["Prepare your next discovery", "Préparer votre prochaine découverte", "حضّر اكتشافك القادم"],
  visual: ["Visual collections", "Collections visuelles", "المجموعات البصرية"],
  visualSub: ["Discover through images", "Découvrir par l’image", "اكتشف بالصور"],
  guides: ["Guides & articles", "Guides & articles", "أدلة ومقالات"],
  guidesSub: ["Understand and support", "Comprendre et accompagner", "للفهم والمرافقة"],
  world: ["The world", "Le monde", "العالم"],
  worldSub: ["Continents, languages and cultures", "Continents, langues et cultures", "القارات واللغات والثقافات"],
  animals: ["Animals", "Les animaux", "الحيوانات"],
  animalsSub: ["Near and far", "D’ici et d’ailleurs", "من حولنا ومن بعيد"],
  everyday: ["Everyday life", "La vie quotidienne", "الحياة اليومية"],
  everydaySub: ["Home, family, clothes, vehicles…", "Maison, famille, vêtements, véhicules…", "المنزل والأسرة والملابس والمركبات…"],
  nature: ["Nature", "La nature", "الطبيعة"],
  natureSub: ["Seasons, weather, fruit and vegetables", "Saisons, météo, fruits et légumes", "الفصول والطقس والفواكه والخضروات"],
  animalEyebrow: ["DISCOVERY FEATURE", "DOSSIER DÉCOUVERTE", "ملف الاكتشاف"],
  animalTitle: ["The big world of animals", "Le grand monde des animaux", "عالم الحيوانات الكبير"],
  animalBody: ["Fascinating animals across the continents.", "Des animaux fascinants sur tous les continents.", "حيوانات مدهشة من مختلف القارات."],
  animalCta: ["Explore the animal world", "Explorer le monde animal", "استكشف عالم الحيوانات"],
  animalRail: ["VISUAL COLLECTIONS · ANIMALS OF THE WORLD", "COLLECTIONS VISUELLES · LES ANIMAUX DU MONDE", "مجموعات بصرية · حيوانات العالم"],
  basicsEyebrow: ["DISCOVERY ESSENTIALS", "LES ESSENTIELS DE LA DÉCOUVERTE", "أساسيات الاكتشاف"],
  basicsTitle: ["Learn the basics through images", "Apprendre les bases en images", "نتعلّم الأساسيات بالصور"],
  basicsBody: ["Visual collections to get started.", "Des collections visuelles pour bien commencer.", "مجموعات بصرية للانطلاق في التعلّم."],
  worldEyebrow: ["AROUND THE WORLD", "AUTOUR DU MONDE", "حول العالم"],
  worldTitle: ["Continents, languages and currencies", "Continents, langues et monnaies", "القارات واللغات والعملات"],
  worldBody: ["Discover people, countries and the world around us.", "Découvrir les peuples, les pays et les grands repères du monde.", "اكتشف الشعوب والبلدان ومعالم العالم."],
  everydayTitle: ["EVERYDAY WORDS", "LES MOTS DE TOUS LES JOURS", "كلمات الحياة اليومية"],
  everydayBody: ["Images to recognise, name and understand the world around us.", "Le vocabulaire du quotidien en images pour reconnaître, nommer et comprendre le monde qui nous entoure.", "مفردات يومية بالصور للتعرّف على ما حولنا وتسميته وفهمه."],
  emotionsTitle: ["EMOTIONS AND THE BODY", "LES ÉMOTIONS ET LE CORPS", "المشاعر والجسم"],
  emotionsBody: ["Recognise yourself, express emotions and discover the body.", "Se connaître, exprimer ses émotions et découvrir son corps.", "نتعرّف على أنفسنا ونعبّر عن مشاعرنا ونكتشف الجسم."],
  fruitEyebrow: ["EVERYDAY FLAVOURS", "LES SAVEURS DU QUOTIDIEN", "نكهات كل يوم"],
  fruitTitle: ["Fruit in pictures", "Les fruits en images", "الفواكه بالصور"],
  fruitBody: ["Fruit to recognise and name.", "Des fruits variés à reconnaître et à nommer.", "فواكه متنوعة للتعرّف عليها وتسميتها."],
  vegetableEyebrow: ["EVERYDAY FOODS", "LES ALIMENTS DU QUOTIDIEN", "أطعمة كل يوم"],
  vegetableTitle: ["Vegetables in pictures", "Les légumes en images", "الخضروات بالصور"],
  vegetableBody: ["Observe vegetables and grow your vocabulary.", "Des légumes variés pour enrichir son vocabulaire.", "خضروات متنوعة لإثراء المفردات."],
  timeTitle: ["TIME AND SEASONS", "LE TEMPS ET LES SAISONS", "الوقت والفصول"],
  timeBody: ["Observe nature, the weather and time as it passes.", "Observer la nature, le temps qui passe, la météo et nos journées.", "نلاحظ الطبيعة ومرور الوقت والطقس وأوقات اليوم."],
  leisureTitle: ["LEISURE AND ACTIVITIES", "LOISIRS ET ACTIVITÉS", "الهوايات والأنشطة"],
  leisureBody: ["Ideas to observe, talk about and discover.", "Des découvertes variées pour observer, échanger et enrichir sa curiosité.", "اكتشافات متنوعة للملاحظة والحوار وتنمية الفضول."],
  videos: ["Learning videos", "Vidéos pour apprendre", "فيديوهات للتعلّم"],
  bundles: ["Collections & guided journeys", "Collections & parcours guidés", "مجموعات ومسارات موجّهة"],
} as const satisfies Record<string, Tri>;

const previousMagazineText: Record<"eyebrow" | "headline" | "description", Tri> = {
  eyebrow: ["THE KIDFLIX DISCOVERY MAGAZINE", "LE MAGAZINE DÉCOUVERTE KIDFLIX", "مجلة كيدفليكس للاكتشاف"],
  headline: ["Discover the world together.", "Le monde se découvre ensemble.", "نكتشف العالم معًا."],
  description: ["Images, themes and guides to explore, understand and grow your curiosity.", "Des images, des thèmes et des guides pour explorer, comprendre et grandir avec curiosité.", "صور ومواضيع وأدلة للاستكشاف والفهم وتنمية الفضول."],
};

const legacyText: Record<"eyebrow" | "headline" | "description", Tri> = {
  eyebrow: ["A little curiosity. Endless possibilities.", "Un peu de curiosité. Mille possibilités.", "فضول صغير. آفاق بلا حدود."],
  headline: ["Big discoveries. Happy little minds.", "Grandes découvertes. Petits esprits heureux.", "اكتشافات كبيرة. عقول صغيرة سعيدة."],
  description: ["Stories, printables, playful challenges and practical resources—for curious children and the adults who help them grow.", "Histoires, fiches à imprimer, défis ludiques et ressources utiles : pour les enfants curieux et les adultes qui les aident à grandir.", "حكايات ومطبوعات وتحديات مرحة وموارد مفيدة للأطفال الفضوليين ولكل من يساعدهم على النمو."],
};

/** Upgrade factory copy only; deliberate operator copy is retained verbatim. */
export function upgradeHomeText(field: keyof typeof legacyText, value: string, locale: Locale): string {
  const index = locale === "fr" ? 1 : locale === "ar" ? 2 : 0;
  return (value === legacyText[field][index] || value === previousMagazineText[field][index]) ? (field === "description" ? copy.intro : copy[field])[index] : value;
}

export type ShelfKey = "animals" | "basics" | "world" | "everyday" | "emotions" | "fruits" | "vegetables" | "time" | "leisure" | "more" | "also";
const suffixes: Record<Exclude<ShelfKey, "more" | "also">, readonly string[]> = {
  animals: ["geography-13", "zoology-03", "geography-14", "geography-16", "zoology-09"],
  basics: ["language-01", "language-02", "language-03", "language-07", "language-04", "mathematics-01", "language-13", "mathematics-02"],
  world: ["geography-01", "general-knowledge-03", "general-knowledge-02"],
  everyday: ["language-22", "language-20", "language-16", "language-21", "language-11", "language-05"],
  emotions: ["language-12", "language-10"],
  fruits: ["language-17"],
  vegetables: ["language-18"],
  time: ["language-14", "language-15", "language-09", "language-06"],
  leisure: ["general-knowledge-04", "general-knowledge-05", "general-knowledge-16", "general-knowledge-01"],
};
const subjects: Partial<Record<ShelfKey, RegExp>> = {
  animals: /animal|zoolog|حيوان/iu,
  basics: /alphabet|numeracy|number|math|phonics|شكل|حروف|رياضيات/iu,
  world: /geograph|continent|currency|currencies|جغراف|قارات|عملات/iu,
  everyday: /everyday|daily.life|quotidien|حياة يومية/iu,
  emotions: /emotion|corps|human.body|مشاعر|جسم/iu,
  fruits: /fruit|فواكه/iu,
  vegetables: /vegetable|légume|خضروات/iu,
  time: /season|weather|saison|météo|فصول|طقس/iu,
  leisure: /music|sport|culture.générale|موسيقى|رياضة/iu,
};

/** Editorial key groups point at existing releases; they never create resources or override native families. */
export function shelfRows(rows: readonly Resource[], key: ShelfKey): Resource[] {
  const unique = [...new Map(rows.filter(r => r.family === "visual-cards").map(r => [r.key, r])).values()];
  if (key === "more") return unique.slice(0, HOME_RAIL_LIMIT);
  if (key === "also") return [...unique.slice(HOME_RAIL_LIMIT), ...unique.slice(0, HOME_RAIL_LIMIT)].slice(0, HOME_RAIL_LIMIT);
  const wanted = suffixes[key];
  const rank = (r: Resource) => wanted.findIndex(s => r.key === "angelcare-fc2022-" + s);
  return unique.filter(r => rank(r) >= 0 || r.collection.includes("home:" + key) || Boolean(subjects[key]?.test(r.subject)))
    .sort((a, b) => (rank(a) < 0 ? 100 : rank(a)) - (rank(b) < 0 ? 100 : rank(b)))
    .slice(0, HOME_RAIL_LIMIT);
}

export function magazineOrder(sections: readonly string[]): string[] {
  const isFactory = [LEGACY_HOME_ORDER, LEGACY_COMPACT_HOME_ORDER, PREVIOUS_MAGAZINE_HOME_ORDER].some(order => JSON.stringify(sections) === JSON.stringify(order));
  return [...new Set(isFactory ? MAGAZINE_HOME_ORDER : sections)];
}

export function cataloguePages(total: number): number[] {
  const count = Number.isFinite(total) ? Math.min(HOME_CATALOGUE_PAGES, Math.max(1, Math.ceil(total / 24))) : 1;
  return Array.from({ length: count - 1 }, (_, i) => i + 2);
}

/** A deliberate operator-published gallery still wins over the new factory artwork. */
export function hasPublishedHero(edition: HomeEdition): boolean {
  if (edition.mediaBindings.hero || edition.mediaBindings.heroMobile || edition.gallery.length !== 1) return true;
  return edition.gallery.some(scene => Boolean(edition.mediaBindings[`scene:${scene.id}:desktop`])
    || scene.desktop !== HOME_ART + "hero.webp" || (scene.mobile || scene.desktop) !== HOME_ART + "hero.webp"
    || scene.focal.x !== 50 || scene.focal.y !== 50 || scene.mobileFocal.x !== 70 || scene.mobileFocal.y !== 50);
}

export const ART_PLACEMENTS = [
  { slot: "magazine.animals.feature", section: "Animal world", label: "Elephant, giraffe and zebra feature", src: HOME_ART + "animals.webp" },
  { slot: "magazine.world.feature", section: "Around the world", label: "Earth and geography feature", src: HOME_ART + "world.webp" },
  { slot: "magazine.fruits.feature", section: "Fruit and vegetables", label: "Fruit photograph", src: HOME_ART + "fruits.webp" },
  { slot: "magazine.vegetables.feature", section: "Fruit and vegetables", label: "Vegetable photograph", src: HOME_ART + "vegetables.webp" },
  { slot: "magazine.guides.baby", section: "Parent guides", label: "Baby guide feature photograph", src: undefined },
  { slot: "magazine.guides.shapes", section: "Parent guides", label: "Hands-on shapes guide feature photograph", src: undefined },
] as const;

export const SECTION_NAMES: Record<string, Tri> = {
 worlds: ["16 worlds & audiences", "16 univers & publics", "16 عالماً وجمهوراً متنوعاً"],
 today: ["Free discovery & published selection", "Découverte gratuite & sélection publiée", "اكتشاف مجاني ومختارات منشورة"],
 "visual-cards": ["Visual collections", "Collections visuelles", "المجموعات البصرية"],
 printables: ["Printables & practice", "Fiches & entraînement", "أوراق وتدريب"],
 storytime: ["Stories & listening", "Histoires & écoute", "الحكايات والاستماع"],
 video: ["Video & presentations", "Vidéos & diaporamas", "الفيديوهات والعروض"],
 learning: ["Courses & learning paths", "Cours & parcours", "الدروس والمسارات"],
 challenge: ["Quizzes & practice", "Quiz & entraînement", "الاختبارات والتدريب"],
 activities: ["Games & activities", "Jeux & activités", "الألعاب والأنشطة"],
 tools: ["Interactive tools", "Outils interactifs", "أدوات تفاعلية"],
 grownups: ["Families & professionals", "Familles & professionnels", "الأسر والمهنيون"],
 bundles: ["Resources & guided collections", "Supports & collections guidées", "الموارد والمجموعات الموجهة"],
 new: ["All discovery domains", "Tous les domaines de découverte", "جميع مجالات الاكتشاف"],
 continuity: ["Contexts & practical uses", "Contextes & usages concrets", "السياقات والاستخدامات العملية"],
 ages: ["Every learning stage", "Chaque étape d’apprentissage", "كل مرحلة تعلم"],
 skills: ["Languages & open discovery", "Langues & découverte ouverte", "اللغات والاكتشاف المفتوح"],
 closing: ["Find your next discovery", "Trouver sa prochaine découverte", "العثور على اكتشافك القادم"],
};

export const LOCALE_NAMES: Record<Locale, string> = { fr: "Français", en: "English", ar: "العربية" };
