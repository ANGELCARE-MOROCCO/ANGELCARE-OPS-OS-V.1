import { w, type Words } from "../storefront-immersive/content";
import type { ApprovedKey, Profile } from "./model";
export type Gateway = {
  label: Words;
  body: Words;
  photo: string;
  query: string;
};
const g = (
  fr: string,
  en: string,
  ar: string,
  photo: string,
  query = "",
): Gateway => ({
  label: w(fr, en, ar),
  body: w(
    "À explorer selon votre contexte et les modalités de chaque offre.",
    "Explore for your context and check each offer’s terms.",
    "للاكتشاف حسب سياقكم وشروط كل عرض.",
  ),
  photo,
  query,
});
/** Editorial gateways are interests, never manufactured offers or plan entitlements. */
export const GATEWAYS: Record<ApprovedKey, Gateway[]> = {
  development: [
    g(
      "Langage & expression",
      "Language & expression",
      "اللغة والتعبير",
      "flashcards",
      "langage",
    ),
    g(
      "Autonomie & Montessori",
      "Independence & Montessori",
      "الاستقلالية ومونتيسوري",
      "montessori",
      "montessori",
    ),
    g(
      "Motricité & coordination",
      "Movement & coordination",
      "الحركة والتنسيق",
      "games",
      "motric",
    ),
    g(
      "Éveil sensoriel",
      "Sensory discovery",
      "الاكتشاف الحسي",
      "development",
      "sensor",
    ),
    g(
      "Créativité & imagination",
      "Creativity & imagination",
      "الإبداع والخيال",
      "games",
      "créativ",
    ),
    g(
      "Attention & apprentissage",
      "Focus & learning",
      "التركيز والتعلم",
      "homework",
      "apprentissage",
    ),
  ],
  kits: [
    g(
      "Flashcards",
      "Flashcards",
      "البطاقات التعليمية",
      "flashcards",
      "flashcard",
    ),
    g(
      "Matériel Montessori",
      "Montessori materials",
      "مواد مونتيسوري",
      "montessori",
      "montessori",
    ),
    g(
      "Cahiers & activités",
      "Workbooks & activities",
      "دفاتر وأنشطة",
      "games",
      "cahier",
    ),
    g(
      "Supports numériques",
      "Digital resources",
      "موارد رقمية",
      "digital",
      "digital",
    ),
    g(
      "Animaux & nature",
      "Animals & nature",
      "الحيوانات والطبيعة",
      "flashcards",
      "animaux",
    ),
    g(
      "Nombres & logique",
      "Numbers & logic",
      "الأعداد والمنطق",
      "games",
      "nombre",
    ),
  ],
  academy: [
    g(
      "Pratiques pédagogiques",
      "Educational practice",
      "الممارسات التربوية",
      "montessori",
      "pédag",
    ),
    g(
      "Sécurité & prévention",
      "Safety & prevention",
      "السلامة والوقاية",
      "care",
      "sécur",
    ),
    g(
      "Relation avec les familles",
      "Working with families",
      "التواصل مع الأسر",
      "professional",
      "parent",
    ),
    g(
      "Ateliers & activités",
      "Workshops & activities",
      "الورشات والأنشطة",
      "academy",
      "atelier",
    ),
    g(
      "Organisation d’équipe",
      "Team organisation",
      "تنظيم الفريق",
      "school",
      "équipe",
    ),
    g(
      "Cadre professionnel",
      "Professional framework",
      "الإطار المهني",
      "desk",
      "professionnel",
    ),
  ],
  "health-partners": [
    g("Autour de la naissance", "Around birth", "حول الولادة", "newborn"),
    g("Accueil des enfants", "Welcoming children", "استقبال الأطفال", "care"),
    g(
      "Relais pour les familles",
      "Support for families",
      "مساندة الأسر",
      "family",
    ),
    g(
      "Inclusion & accompagnement",
      "Inclusion & support",
      "الإدماج والمرافقة",
      "support",
    ),
    g("Ateliers parents", "Parent workshops", "ورشات الآباء", "academy"),
    g(
      "Coordination non médicale",
      "Non-medical coordination",
      "تنسيق غير طبي",
      "health",
    ),
  ],
  corporates: [
    g(
      "Garde & imprévus",
      "Childcare & unexpected events",
      "الحضانة والطوارئ الأسرية",
      "urgent",
    ),
    g(
      "Retour de parentalité",
      "Return from parental leave",
      "العودة من إجازة الوالدية",
      "newborn",
    ),
    g("Après l’école", "After school", "بعد المدرسة", "homework"),
    g("Vacances scolaires", "School holidays", "العطل المدرسية", "holidays"),
    g("Événements familles", "Family events", "الفعاليات الأسرية", "family"),
    g(
      "Soutien à la parentalité",
      "Parent support",
      "مساندة الوالدية",
      "family",
    ),
    g("Besoins spécifiques", "Specific needs", "احتياجات خاصة", "desk"),
    g("Cadre entreprise", "Employer framework", "إطار المؤسسة", "corporate"),
  ],
  "partner-os": [
    g("Organisation", "Organisation", "المؤسسة", "desk"),
    g("Équipes & accès", "Teams & access", "الفرق والولوج", "professional"),
    g("Opérations", "Operations", "العمليات", "desk"),
    g("Academy", "Academy", "الأكاديمية", "academy"),
    g("Qualité", "Quality", "الجودة", "professional"),
    g("Analyses", "Analytics", "التحليلات", "desk"),
  ],
  "quality-check": [
    g("Périmètre & objectifs", "Scope & goals", "النطاق والأهداف", "school"),
    g(
      "Pratiques & organisation",
      "Practice & organisation",
      "الممارسات والتنظيم",
      "professional",
    ),
    g(
      "Documents & procédures",
      "Documents & procedures",
      "الوثائق والإجراءات",
      "desk",
    ),
    g(
      "Priorités & suivi",
      "Priorities & follow-up",
      "الأولويات والتتبع",
      "desk",
    ),
  ],
  professionals: [
    g(
      "Pratique à domicile",
      "Home-based practice",
      "الممارسة في المنزل",
      "care",
    ),
    g("Petite enfance", "Early childhood", "الطفولة المبكرة", "preschool"),
    g(
      "Animation & ateliers",
      "Activities & workshops",
      "التنشيط والورشات",
      "games",
    ),
    g(
      "Coopération avec les familles",
      "Working with families",
      "التعاون مع الأسر",
      "care",
    ),
    g(
      "Progression professionnelle",
      "Professional development",
      "التطور المهني",
      "academy",
    ),
  ],
};
const audiences: Partial<Record<ApprovedKey, Gateway[]>> = {
  development: [
    g("En famille", "With family", "مع الأسرة", "family"),
    g("En structure", "In an organisation", "داخل المؤسسة", "development"),
    g("Avec un professionnel", "With a professional", "مع مهني", "montessori"),
  ],
  kits: [
    g("À la maison", "At home", "في المنزل", "family"),
    g(
      "En classe & en atelier",
      "In class & workshops",
      "في القسم والورشات",
      "montessori",
    ),
    g("Avec un professionnel", "With a professional", "مع مهني", "games"),
  ],
  academy: [
    g(
      "Je démarre mon parcours",
      "Starting my pathway",
      "أبدأ مساري",
      "academy",
    ),
    g(
      "Je renforce ma pratique",
      "Developing my practice",
      "أعزز ممارستي",
      "professional",
    ),
    g("Je prépare mon équipe", "Preparing my team", "أحضّر فريقي", "school"),
  ],
  "health-partners": [
    g(
      "Maternités & cliniques",
      "Maternity units & clinics",
      "مصحات وأقسام الولادة",
      "health",
    ),
    g(
      "Cabinets & espaces d’accueil",
      "Practices & reception spaces",
      "عيادات وفضاءات استقبال",
      "care",
    ),
    g("Familles & entourage", "Families & carers", "الأسر والمحيط", "family"),
  ],
  corporates: [
    g(
      "Salariés & familles",
      "Employees & families",
      "الأجراء والأسر",
      "family",
    ),
    g(
      "RH & avantages sociaux",
      "HR & employee benefits",
      "الموارد البشرية والمزايا الاجتماعية",
      "corporate",
    ),
    g("Directions & sites", "Management & sites", "الإدارة والمواقع", "desk"),
  ],
  "partner-os": [
    g("Direction", "Management", "الإدارة", "desk"),
    g(
      "Responsables de site",
      "Site managers",
      "مسؤولو المواقع",
      "professional",
    ),
    g(
      "Équipes opérationnelles",
      "Operational teams",
      "الفرق التشغيلية",
      "academy",
    ),
  ],
  "quality-check": [
    g(
      "Crèches & petite enfance",
      "Nurseries & early childhood",
      "الحضانات والطفولة المبكرة",
      "school",
    ),
    g(
      "Établissements éducatifs",
      "Educational organisations",
      "المؤسسات التربوية",
      "school",
    ),
    g(
      "Accueil & hospitalité",
      "Reception & hospitality",
      "الاستقبال والضيافة",
      "professional",
    ),
    g("Espaces familles", "Family spaces", "فضاءات الأسر", "professional"),
    g(
      "Organisation multi-site",
      "Multi-site organisation",
      "مؤسسة متعددة المواقع",
      "desk",
    ),
    g(
      "Équipes & pratiques",
      "Teams & practice",
      "الفرق والممارسات",
      "professional",
    ),
  ],
  professionals: [
    g("À domicile", "At home", "في المنزل", "care"),
    g("En établissement", "In an organisation", "داخل المؤسسة", "preschool"),
    g("En atelier", "In workshops", "في الورشات", "games"),
  ],
};
export function gateways(
  profile: Profile,
  id: string,
  audience = false,
): Gateway[] {
  if (audience) return audiences[profile.key] || GATEWAYS[profile.key];
  if (id === "access" && profile.key === "partner-os")
    return [
      g("Organisation", "Organisation", "المؤسسة", "desk"),
      g("Équipes", "Teams", "الفرق", "professional"),
      g("Modules", "Modules", "الوحدات", "academy"),
      g("Activation", "Activation", "التفعيل", "desk"),
    ];
  if (id === "languages")
    return [
      g("Français", "French", "الفرنسية", "flashcards"),
      g("English", "English", "الإنجليزية", "digital"),
      g("العربية", "Arabic", "العربية", "games"),
    ].map((v) => ({
      ...v,
      body: w(
        "Vérifiez les langues disponibles sur chaque fiche.",
        "Check available languages on each offer.",
        "راجعوا اللغات المتاحة في كل عرض.",
      ),
    }));
  if (id === "worlds" && profile.key === "kits")
    return [
      g(
        "Animaux & habitats",
        "Animals & habitats",
        "الحيوانات وموائلها",
        "flashcards",
        "animaux",
      ),
      g(
        "Le monde & les continents",
        "World & continents",
        "العالم والقارات",
        "games",
        "continent",
      ),
      g(
        "Le quotidien",
        "Everyday life",
        "الحياة اليومية",
        "family",
        "quotidien",
      ),
      g("Les nombres", "Numbers", "الأعداد", "montessori", "nombre"),
    ];
  if (id === "priorities" && profile.key === "partner-os")
    return [
      g("Un site", "One site", "موقع واحد", "desk"),
      g("Plusieurs sites", "Several sites", "مواقع متعددة", "professional"),
      g(
        "Un réseau & des territoires",
        "Network & territories",
        "شبكة ومناطق",
        "desk",
      ),
      g(
        "Accompagnement des équipes",
        "Team support",
        "مرافقة الفرق",
        "academy",
      ),
    ];
  return GATEWAYS[profile.key];
}
export function stories(profile: Profile) {
  if (profile.key === "partner-os")
    return [
      g(
        "Votre organisation, structurée",
        "Your organisation, structured",
        "مؤسستكم بتنظيم واضح",
        "desk",
      ),
      g(
        "Des équipes qui coopèrent",
        "Teams working together",
        "فرق تتعاون",
        "professional",
      ),
      g(
        "Du site au réseau",
        "From one site to a network",
        "من الموقع إلى الشبكة",
        "academy",
      ),
    ].map((v, i) => ({
      ...v,
      body: [
        w(
          "Clarifiez les services, les responsabilités et les priorités de votre structure.",
          "Clarify your organisation’s services, responsibilities and priorities.",
          "وضّحوا خدمات مؤسستكم ومسؤولياتها وأولوياتها.",
        ),
        w(
          "Définissez les accès et les usages utiles selon le périmètre retenu.",
          "Define useful access and workflows within the selected scope.",
          "حددوا الولوج والاستخدامات المفيدة حسب النطاق المختار.",
        ),
        w(
          "Préparez la coordination de plusieurs sites, équipes et territoires.",
          "Prepare coordination across sites, teams and territories.",
          "حضّروا التنسيق بين المواقع والفرق والمناطق.",
        ),
      ][i],
    }));
  if (profile.key === "quality-check")
    return [
      g("Constats", "Observations", "الملاحظات", "school"),
      g("Priorités", "Priorities", "الأولويات", "professional"),
      g(
        "Actions à préparer",
        "Actions to prepare",
        "الإجراءات للتحضير",
        "desk",
      ),
    ].map((v, i) => ({
      ...v,
      body: [
        w(
          "Décrire les éléments observés dans le périmètre convenu.",
          "Describe observations within the agreed scope.",
          "وصف الملاحظات ضمن النطاق المتفق عليه.",
        ),
        w(
          "Hiérarchiser les points à examiner avec votre organisation.",
          "Prioritise points to review with your organisation.",
          "ترتيب نقاط المراجعة مع مؤسستكم.",
        ),
        w(
          "Préparer des pistes de travail et les modalités du suivi.",
          "Prepare action areas and follow-up arrangements.",
          "تحضير مجالات العمل وشروط التتبع.",
        ),
      ][i],
    }));
  return profile.base.chapters.map((v) => ({
    label: v.title,
    body: v.body,
    photo: v.photo,
    query: "",
  }));
}
export const LEADS: Record<ApprovedKey, Words> = {
  development: w(
    "Jouer, manipuler, s’exprimer : trouvez le bon point de départ pour grandir, à la maison ou avec un professionnel.",
    "Play, explore and express: find a starting point for growth at home or with a professional.",
    "اللعب والاستكشاف والتعبير: اختاروا نقطة البداية للنمو في المنزل أو مع مهني.",
  ),
  kits: w(
    "Des supports concrets pour faire vivre les découvertes, en famille, en classe ou en atelier.",
    "Practical resources for discoveries at home, in class or in a workshop.",
    "موارد عملية لإثراء الاكتشافات داخل الأسرة أو القسم أو الورشة.",
  ),
  academy: w(
    "Développez vos compétences au plus près des situations réelles : pédagogie, sécurité, relation familles et organisation.",
    "Build skills for real situations: education, safety, family relationships and organisation.",
    "طوروا مهاراتكم للمواقف الواقعية: التربية والسلامة والتواصل مع الأسر والتنظيم.",
  ),
  "health-partners": w(
    "Autour de la naissance, de l’accueil et du quotidien familial : construisons un relais humain, coordonné et strictement non médical.",
    "Around birth, reception and everyday family life: build coordinated, human and strictly non-medical support.",
    "حول الولادة والاستقبال والحياة الأسرية: لنبنِ مساندة إنسانية ومنسقة وغير طبية حصراً.",
  ),
  corporates: w(
    "Des programmes famille pour les réalités de vos équipes : imprévus, parentalité, accompagnement et avantages sociaux.",
    "Family programmes for your people’s real needs: unexpected events, parenthood, support and employee benefits.",
    "برامج أسرية لواقع فرقكم: المفاجآت والوالدية والمرافقة والمزايا الاجتماعية.",
  ),
  "partner-os": w(
    "Structurez vos services enfance & famille autour du bon périmètre. Une organisation, des équipes et une trajectoire de déploiement lisible.",
    "Structure your child and family services around the right scope, with clear organisation, teams and deployment steps.",
    "نظّموا خدمات الطفولة والأسرة ضمن النطاق المناسب، مع مؤسسة وفرق وخطوات نشر واضحة.",
  ),
  "quality-check": w(
    "Faites le point sur vos pratiques, votre organisation et vos priorités. Une démarche cadrée pour préparer des actions adaptées à votre structure.",
    "Review your practice, organisation and priorities with a scoped approach that prepares actions for your organisation.",
    "راجعوا ممارساتكم وتنظيمكم وأولوياتكم بمنهج محدد النطاق لتحضير إجراءات تناسب مؤسستكم.",
  ),
  professionals: w(
    "Renforcez votre pratique, choisissez votre formation et préparez votre progression dans les métiers de l’enfance et de la famille.",
    "Strengthen your practice, choose training and prepare your next step in child and family professions.",
    "عززوا ممارستكم واختاروا تكوينكم وحضّروا تقدمكم في مهن الطفولة والأسرة.",
  ),
};
export function campaignBody(profile: Profile, index: number): Words {
  const subjects = GATEWAYS[profile.key],
    subject = subjects[index % subjects.length];
  if (profile.key === "partner-os")
    return [
      w(
        "Un espace unifié, adapté à votre organisation et à votre réseau.",
        "One coherent space for your organisation and network.",
        "فضاء موحد يناسب مؤسستكم وشبكتكم.",
      ),
      w(
        "Un cadre pour coordonner vos équipes, vos services et vos opérations.",
        "A framework for coordinating teams, services and operations.",
        "إطار لتنسيق فرقكم وخدماتكم وعملياتكم.",
      ),
      w(
        "Définissez le périmètre qui relie vos sites et vos territoires.",
        "Define the scope connecting your sites and territories.",
        "حددوا النطاق الذي يربط مواقعكم ومناطقكم.",
      ),
      w(
        "Des responsabilités lisibles et un fonctionnement à partager.",
        "Clear responsibilities and a shared way of working.",
        "مسؤوليات واضحة وطريقة عمل مشتركة.",
      ),
      w(
        "Une démonstration personnalisée pour explorer les modules et préparer la suite.",
        "A tailored demonstration to explore modules and prepare next steps.",
        "عرض مخصص لاستكشاف الوحدات وتحضير الخطوات المقبلة.",
      ),
      w(
        "Du premier site au réseau : construisons le cadre adapté.",
        "From the first site to a network: build the right framework.",
        "من الموقع الأول إلى الشبكة: لنبنِ الإطار المناسب.",
      ),
    ][index];
  return w(
    subject.label.fr +
      " : explorez les possibilités et préparez votre prochaine étape.",
    subject.label.en + ": explore possibilities and prepare your next step.",
    subject.label.ar + ": استكشفوا الإمكانيات وحضّروا خطوتكم المقبلة.",
  );
}
