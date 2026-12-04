import type { Resource, Tri } from '../catalogue';
const T = (en: string, fr: string, ar: string): Tri => [en, fr, ar];
const art = (key: string) => `/kidflix/home-publisher-r2/hero-${key}.png`;
export type HomeTopic = {
    key: string;
    title: Tri;
    query: Tri;
};
// Discovery uses a literal folded search phrase. Keep the navigation term concise;
// campaign headings are deliberately broader than the indexed search vocabulary.
const SEARCH_TERMS: Record<string, Tri> = {
    words: T('language', 'langage', 'لغة'), world: T('world', 'monde', 'العالم'), feelings: T('emotion', 'émotion', 'مشاعر'),
    writing: T('writing', 'écriture', 'الكتابة'), numbers: T('number', 'nombre', 'الأعداد'), creativity: T('creative', 'créatif', 'إبداع'),
    reading: T('reading', 'lecture', 'القراءة'), imagination: T('story', 'histoire', 'حكاية'), understanding: T('comprehension', 'compréhension', 'الفهم'),
    'story-listening': T('story', 'histoire', 'حكاية'), sounds: T('sound', 'son', 'صوت'), quiet: T('calm', 'calme', 'هدوء'),
    science: T('science', 'science', 'علوم'), language: T('language', 'langage', 'لغة'), lesson: T('lesson', 'leçon', 'درس'),
    visual: T('visual', 'visuel', 'بصري'), discussion: T('discussion', 'échange', 'حوار'), foundations: T('learning', 'apprentissage', 'تعلم'),
    methods: T('method', 'méthode', 'منهج'), progress: T('understanding', 'compréhension', 'الفهم'), memory: T('memory', 'mémoire', 'ذاكرة'),
    reasoning: T('logic', 'logique', 'منطق'), practice: T('practice', 'entraînement', 'تدريب'), creative: T('creative', 'créatif', 'إبداع'),
    group: T('group', 'groupe', 'جماعي'), discovery: T('game', 'jeu', 'لعب'), maths: T('math', 'math', 'رياضيات'), logic: T('logic', 'logique', 'منطق'),
    development: T('development', 'développement', 'نمو'), education: T('education', 'éducation', 'تربية'), parenting: T('parent', 'parent', 'والد'),
    routines: T('routine', 'routine', 'روتين'), sessions: T('session', 'séance', 'حصة'), organisation: T('organisation', 'organisation', 'تنظيم'),
    reflection: T('reflection', 'réflexion', 'تأمل'), prepare: T('preparation', 'préparation', 'تحضير'), observation: T('observation', 'observation', 'ملاحظة'),
    questions: T('question', 'question', 'سؤال'), perspectives: T('education', 'éducation', 'تربية'), families: T('family', 'famille', 'أسرة'),
    materials: T('resource', 'support', 'مورد'), kits: T('kit', 'kit', 'مجموعة'), compare: T('resource', 'support', 'مورد'),
    journeys: T('journey', 'parcours', 'مسار'), collections: T('collection', 'collection', 'مجموعة'), nature: T('nature', 'nature', 'طبيعة'),
    arts: T('art', 'art', 'فن'), music: T('music', 'musique', 'موسيقى'), emotions: T('emotion', 'émotion', 'مشاعر'),
    autonomy: T('independence', 'autonomie', 'استقلالية'), classroom: T('class', 'classe', 'صف'),
};
const topic = (key: string, title: Tri, query = SEARCH_TERMS[key] || title): HomeTopic => ({ key, title, query });
export const FAMILY_STORIES = [
    { key: 'visual-cards', title: T('See it. Name it. Connect it.', 'Observer. Nommer. Faire le lien.', 'لاحظ وسمِّ واربط الأفكار.'), body: T('Language, the world, feelings and everyday discoveries through images.', 'Langage, monde, émotions et découvertes du quotidien par l’image.', 'اللغة والعالم والمشاعر واكتشافات الحياة اليومية بالصور.'), image: art('02-cards'), topics: [topic('words', T('Words & languages', 'Mots & langues', 'الكلمات واللغات')), topic('world', T('Nature & the world', 'Nature & monde', 'الطبيعة والعالم')), topic('feelings', T('Body & emotions', 'Corps & émotions', 'الجسم والمشاعر'))] },
    { key: 'printables', title: T('From the screen to hands-on discovery.', 'De l’écran aux découvertes concrètes.', 'من الشاشة إلى الاكتشاف العملي.'), body: T('Prepare a family activity, a class session or independent practice.', 'Préparer une activité en famille, une séance en classe ou un entraînement autonome.', 'حضّر نشاطاً عائلياً أو حصة دراسية أو تدريباً مستقلاً.'), image: art('01-printables'), topics: [topic('writing', T('Letters & writing', 'Lettres & écriture', 'الحروف والكتابة')), topic('numbers', T('Numbers & logic', 'Nombres & logique', 'الأعداد والمنطق')), topic('creativity', T('Create & practise', 'Créer & s’entraîner', 'الإبداع والتدريب'))] },
    { key: 'stories', title: T('A story opens more than a book.', 'Une histoire ouvre plus qu’un livre.', 'الحكاية تفتح آفاقاً أوسع من الكتاب.'), body: T('Reading, imagination, language and shared conversations.', 'Lecture, imaginaire, langage et moments d’échange.', 'القراءة والخيال واللغة ولحظات الحوار.'), image: art('04-stories'), topics: [topic('reading', T('First reading', 'Premières lectures', 'القراءات الأولى')), topic('imagination', T('Stories & imagination', 'Récits & imaginaire', 'الحكايات والخيال')), topic('understanding', T('Read & understand', 'Lire & comprendre', 'القراءة والفهم'))] },
    { key: 'audio', title: T('Listen. Imagine. Make room for calm.', 'Écouter. Imaginer. Faire place au calme.', 'استمع وتخيّل وافسح مكاناً للهدوء.'), body: T('Listening moments, sound discovery and spoken stories.', 'Des temps d’écoute, des découvertes sonores et des récits à écouter.', 'لحظات استماع واكتشافات صوتية وحكايات مسموعة.'), image: art('11-media'), topics: [topic('story-listening', T('Stories to listen to', 'Histoires à écouter', 'حكايات للاستماع')), topic('sounds', T('Sounds & language', 'Sons & langage', 'الأصوات واللغة')), topic('quiet', T('Quiet moments', 'Temps calmes', 'لحظات هادئة'))] },
    { key: 'video', title: T('Watch an idea come to life.', 'Voir une idée prendre vie.', 'شاهد الفكرة تنبض بالحياة.'), body: T('Visual explanations for individual exploration and shared screens.', 'Des explications visuelles à découvrir seul ou sur un écran partagé.', 'شروحات بصرية للاكتشاف الفردي أو على شاشة مشتركة.'), image: art('11-media'), topics: [topic('science', T('Science & discovery', 'Sciences & découvertes', 'العلوم والاكتشاف')), topic('language', T('Language & expression', 'Langage & expression', 'اللغة والتعبير')), topic('world', T('The world in images', 'Le monde en images', 'العالم بالصور'))] },
    { key: 'presentations', title: T('Make your next explanation clearer.', 'Donner de la clarté à vos explications.', 'اجعل شرحك القادم أوضح.'), body: T('Visual lessons, classroom introductions and group discussions.', 'Leçons visuelles, introductions en classe et échanges en groupe.', 'دروس بصرية وتمهيدات صفية ونقاشات جماعية.'), image: art('07-presentations'), topics: [topic('lesson', T('Introduce a topic', 'Introduire un thème', 'تقديم موضوع')), topic('visual', T('Explain visually', 'Expliquer en images', 'الشرح بالصور')), topic('discussion', T('Discuss together', 'Échanger ensemble', 'التحاور معاً'))] },
    { key: 'learning', title: T('One discovery can lead much further.', 'Une découverte peut mener beaucoup plus loin.', 'اكتشاف واحد قد يقود إلى آفاق أوسع.'), body: T('Learning pathways for curious children and the adults supporting them.', 'Des parcours pour les enfants curieux et les adultes qui les accompagnent.', 'مسارات للأطفال الفضوليين وللكبار الذين يرافقونهم.'), image: art('05-learning'), topics: [topic('foundations', T('Learning foundations', 'Bases des apprentissages', 'أساسيات التعلم')), topic('methods', T('Explore a method', 'Explorer une méthode', 'استكشاف منهج')), topic('progress', T('Build understanding', 'Construire la compréhension', 'بناء الفهم'))] },
    { key: 'assessments', title: T('Try. Think. Try another way.', 'Essayer. Réfléchir. Recommencer autrement.', 'جرّب وفكّر وحاول بطريقة أخرى.'), body: T('Practice, reflection and playful checks of understanding.', 'Entraînement, réflexion et petits défis pour faire le point.', 'تدريب وتأمل وتحديات مرحة للتحقق من الفهم.'), image: art('06-challenges'), topics: [topic('memory', T('Memory & attention', 'Mémoire & attention', 'الذاكرة والانتباه')), topic('reasoning', T('Logic & reasoning', 'Logique & raisonnement', 'المنطق والاستدلال')), topic('practice', T('Practise a skill', 'S’entraîner à une compétence', 'التدرب على مهارة'))] },
    { key: 'activities', title: T('More ways to play. More reasons to explore.', 'Plus de façons de jouer. Plus d’envies d’explorer.', 'طرق أكثر للعب ورغبة أكبر في الاكتشاف.'), body: T('Family games, creative workshops and shared learning moments.', 'Jeux en famille, ateliers créatifs et découvertes à partager.', 'ألعاب عائلية وورش إبداعية واكتشافات مشتركة.'), image: art('03-activities'), topics: [topic('creative', T('Creative workshops', 'Ateliers créatifs', 'ورش إبداعية')), topic('group', T('Play as a group', 'Jouer en groupe', 'اللعب الجماعي')), topic('discovery', T('Learn through play', 'Apprendre en jouant', 'التعلم باللعب'))] },
    { key: 'tools', title: T('Move an idea. See what changes.', 'Manipuler une idée. Observer ce qui change.', 'حرّك الفكرة ولاحظ ما يتغير.'), body: T('Interactive tools and learning simulations to explore concepts.', 'Des outils interactifs et des simulations pour explorer les notions.', 'أدوات تفاعلية ومحاكاة لاستكشاف المفاهيم.'), image: art('09-tools'), topics: [topic('maths', T('Numbers & measures', 'Nombres & mesures', 'الأعداد والقياس')), topic('science', T('Observe & experiment', 'Observer & expérimenter', 'الملاحظة والتجريب')), topic('logic', T('Shapes & logic', 'Formes & logique', 'الأشكال والمنطق'))] },
    { key: 'documents', title: T('Understand more. Support with purpose.', 'Mieux comprendre. Accompagner avec intention.', 'افهم أكثر ورافق بوعي.'), body: T('Guides and articles for parents, educators and childcare professionals.', 'Des guides et articles pour les parents, les équipes éducatives et les professionnels de l’enfance.', 'أدلة ومقالات للوالدين والفرق التربوية ومهنيي الطفولة.'), image: art('10-guides'), topics: [topic('development', T('Child development', 'Développement de l’enfant', 'نمو الطفل')), topic('education', T('Educational practice', 'Pratiques éducatives', 'الممارسات التربوية')), topic('parenting', T('Everyday parenting', 'Parentalité au quotidien', 'التربية في الحياة اليومية'))] },
    { key: 'planners', title: T('Less improvising. More room for what matters.', 'Moins d’improvisation. Plus de place à l’essentiel.', 'ارتجال أقل ومساحة أكبر لما يهم.'), body: T('Routines, preparation and organisation at home or in an educational setting.', 'Routines, préparation et organisation à la maison ou en structure éducative.', 'روتين وتحضير وتنظيم في المنزل أو المؤسسة التربوية.'), image: art('08-planners'), topics: [topic('routines', T('Daily routines', 'Routines quotidiennes', 'الروتين اليومي')), topic('sessions', T('Prepare a session', 'Préparer une séance', 'تحضير حصة')), topic('organisation', T('Organise a week', 'Organiser une semaine', 'تنظيم أسبوع'))] },
    { key: 'forms', title: T('Ask useful questions. Find your own perspective.', 'Poser les bonnes questions. Construire son regard.', 'اطرح أسئلة مفيدة وابنِ رؤيتك.'), body: T('Personal reflection, preparation and observation without diagnostic claims.', 'Réflexion personnelle, préparation et observation, sans visée diagnostique.', 'تأمل شخصي وتحضير وملاحظة دون ادعاءات تشخيصية.'), image: art('10-guides'), topics: [topic('reflection', T('Reflect on a need', 'Faire le point sur un besoin', 'التأمل في حاجة')), topic('prepare', T('Prepare a conversation', 'Préparer un échange', 'تحضير حوار')), topic('observation', T('Structure an observation', 'Structurer une observation', 'تنظيم ملاحظة'))] },
    { key: 'community', title: T('A helpful perspective can change the next step.', 'Un regard utile peut éclairer la prochaine étape.', 'رؤية مفيدة قد تنير الخطوة التالية.'), body: T('Questions and shared insights around family life and educational practice.', 'Questions et regards partagés autour de la vie familiale et des pratiques éducatives.', 'أسئلة وخبرات مشتركة حول الحياة الأسرية والممارسات التربوية.'), image: art('10-guides'), topics: [topic('questions', T('Everyday questions', 'Questions du quotidien', 'أسئلة الحياة اليومية')), topic('perspectives', T('Educational perspectives', 'Regards éducatifs', 'رؤى تربوية')), topic('families', T('Families & professionals', 'Familles & professionnels', 'الأسر والمهنيون'))] },
    { key: 'commerce', title: T('Choose a resource with a clear purpose.', 'Choisir un support avec une intention claire.', 'اختر مورداً لهدف واضح.'), body: T('Explore educational-resource and toolkit discovery experiences. Physical product offers keep their own terms.', 'Explorer les expériences de découverte de supports et de kits. Les offres de produits physiques conservent leurs propres conditions.', 'استكشف تجارب اكتشاف الموارد والمجموعات. وتبقى عروض المنتجات المادية خاضعة لشروطها الخاصة.'), image: art('12-bundles'), topics: [topic('materials', T('Choose learning materials', 'Choisir des supports', 'اختيار الموارد')), topic('kits', T('Explore toolkit ideas', 'Explorer des idées de kits', 'استكشاف أفكار المجموعات')), topic('compare', T('Match a need to a resource', 'Relier un besoin à un support', 'ربط الحاجة بالمورد'))] },
    { key: 'bundles', title: T('One intention. Several ways to explore.', 'Une intention. Plusieurs façons d’explorer.', 'هدف واحد وطرق متعددة للاكتشاف.'), body: T('Collections and guided journeys that connect different learning formats.', 'Des collections et parcours guidés qui relient plusieurs formats d’apprentissage.', 'مجموعات ومسارات موجهة تربط بين صيغ تعلم مختلفة.'), image: art('12-bundles'), topics: [topic('journeys', T('Follow a theme', 'Suivre un thème', 'اتباع موضوع')), topic('sessions', T('Prepare a shared session', 'Préparer une séance partagée', 'تحضير حصة مشتركة')), topic('collections', T('Build on a discovery', 'Prolonger une découverte', 'مواصلة اكتشاف'))] },
] as const;
export const AUDIENCES = [
    { key: 'families', icon: 'House', title: T('Families', 'Familles', 'العائلات'), body: T('Share a story, make a discovery or prepare an everyday activity.', 'Partager une histoire, découvrir un thème ou préparer une activité du quotidien.', 'شاركوا حكاية أو اكتشفوا موضوعاً أو حضّروا نشاطاً يومياً.'), families: ['stories', 'audio', 'activities', 'visual-cards'], uses: [T('A shared story', 'Une histoire à partager', 'حكاية مشتركة'), T('A quiet moment', 'Un temps calme', 'لحظة هادئة'), T('A curious afternoon', 'Un après-midi curieux', 'ظهيرة للاكتشاف')] },
    { key: 'teachers', icon: 'GraduationCap', title: T('Teachers & educators', 'Enseignants & éducateurs', 'المعلمون والمربون'), body: T('Introduce a topic, practise a skill or prepare a visual lesson.', 'Introduire un thème, exercer une compétence ou préparer une leçon visuelle.', 'قدموا موضوعاً أو دربوا مهارة أو حضروا درساً بصرياً.'), families: ['printables', 'presentations', 'assessments', 'learning'], uses: [T('Lesson preparation', 'Préparer une leçon', 'تحضير درس'), T('Visual introduction', 'Introduire en images', 'تمهيد بصري'), T('Individual practice', 'Entraînement individuel', 'تدريب فردي')] },
    { key: 'schools', icon: 'Building2', title: T('Schools & preschools', 'Écoles & préscolaire', 'المدارس والتعليم الأولي'), body: T('Prepare collective moments, classroom routines and learning supports.', 'Préparer des temps collectifs, des routines de classe et des supports pédagogiques.', 'حضّروا أنشطة جماعية وروتيناً صفياً وموارد تربوية.'), families: ['planners', 'activities', 'presentations', 'bundles'], uses: [T('Classroom routines', 'Rituels de classe', 'الروتين الصفي'), T('Group activity', 'Activité collective', 'نشاط جماعي'), T('Learning sequence', 'Séquence pédagogique', 'وحدة تعلم')] },
    { key: 'professionals', icon: 'ClipboardCheck', title: T('Childcare professionals', 'Professionnels de l’enfance', 'مهنيو الطفولة'), body: T('Read, prepare, observe and enrich your educational practice.', 'Lire, préparer, observer et enrichir sa pratique éducative.', 'اقرؤوا وحضروا ولاحظوا وأثروا ممارستكم التربوية.'), families: ['documents', 'planners', 'forms', 'community'], uses: [T('Professional reading', 'Lecture professionnelle', 'قراءة مهنية'), T('Prepare an observation', 'Préparer une observation', 'تحضير ملاحظة'), T('Reflect on practice', 'Réfléchir à sa pratique', 'تأمل الممارسة')] },
    { key: 'groups', icon: 'Users', title: T('Workshops & groups', 'Ateliers & groupes', 'الورش والمجموعات'), body: T('Build a shared theme for a club, an association or a group activity.', 'Construire un thème commun pour un club, une association ou une animation.', 'ابنوا موضوعاً مشتركاً لنادٍ أو جمعية أو نشاط جماعي.'), families: ['activities', 'stories', 'tools', 'bundles'], uses: [T('Creative workshop', 'Atelier créatif', 'ورشة إبداعية'), T('Shared screen', 'Écran partagé', 'شاشة مشتركة'), T('Themed activity', 'Animation thématique', 'نشاط مواضيعي')] },
    { key: 'learners', icon: 'Compass', title: T('Curious learners', 'Apprenants curieux', 'المتعلمون الفضوليون'), body: T('Explore independently, try another format and follow your curiosity.', 'Explorer à son rythme, essayer un autre format et suivre sa curiosité.', 'استكشفوا بإيقاعكم وجربوا صيغة أخرى واتبعوا فضولكم.'), families: ['learning', 'tools', 'video', 'assessments'], uses: [T('Discover a concept', 'Découvrir une notion', 'اكتشاف مفهوم'), T('Try a challenge', 'Essayer un défi', 'تجربة تحدٍّ'), T('Explore another language', 'Explorer une autre langue', 'استكشاف لغة أخرى')] },
] as const;
export const DOMAIN_TOPICS = [
    topic('language', T('Language & writing', 'Langage & écriture', 'اللغة والكتابة')),
    topic('maths', T('Maths & logic', 'Maths & logique', 'الرياضيات والمنطق')),
    topic('science', T('Science & experiments', 'Sciences & expériences', 'العلوم والتجارب')),
    topic('world', T('World & cultures', 'Monde & cultures', 'العالم والثقافات')),
    topic('nature', T('Nature & environment', 'Nature & environnement', 'الطبيعة والبيئة')),
    topic('arts', T('Arts & creativity', 'Arts & créativité', 'الفنون والإبداع')),
    topic('music', T('Music & listening', 'Musique & écoute', 'الموسيقى والاستماع')),
    topic('emotions', T('Body & emotions', 'Corps & émotions', 'الجسم والمشاعر')),
    topic('autonomy', T('Everyday independence', 'Autonomie quotidienne', 'الاستقلالية اليومية')),
    topic('classroom', T('Classroom & learning', 'Classe & pédagogie', 'الصف والتربية')),
    topic('organisation', T('Organisation & routines', 'Organisation & routines', 'التنظيم والروتين')),
    topic('parenting', T('Parenting & professional practice', 'Parentalité & pratiques professionnelles', 'التربية والممارسات المهنية')),
];
export const PROMOTIONS = [
    { key: 'family', image: art('04-stories'), title: T('One discovery to share. So many ways to begin.', 'Une découverte à partager. Mille façons de commencer.', 'اكتشاف مشترك وطرق كثيرة للانطلاق.'), body: T('Read, listen, play and explore together.', 'Lire, écouter, jouer et explorer ensemble.', 'اقرؤوا واستمعوا والعبوا واستكشفوا معاً.'), family: 'stories' },
    { key: 'classroom', image: art('07-presentations'), title: T('Your classroom. Your workshop. Your next idea.', 'Votre classe. Votre atelier. Votre prochaine idée.', 'صفكم وورشتكم وفكرتكم القادمة.'), body: T('From a visual introduction to hands-on practice.', 'De l’introduction en images à la mise en pratique.', 'من التمهيد البصري إلى التطبيق العملي.'), family: 'presentations' },
    { key: 'practice', image: art('09-tools'), title: T('More than watching: explore, try and understand.', 'Au-delà de regarder : explorer, essayer, comprendre.', 'أبعد من المشاهدة: استكشاف وتجريب وفهم.'), body: T('Different native formats for different learning moments.', 'Des formats natifs variés pour des temps d’apprentissage différents.', 'صيغ متنوعة للحظات تعلم مختلفة.'), family: 'tools' },
    { key: 'professional', image: art('10-guides'), title: T('Prepare. Support. Pass knowledge on.', 'Préparer. Accompagner. Transmettre.', 'حضّروا ورافقوا وانقلوا المعرفة.'), body: T('Resources for families, educational teams and childcare professionals.', 'Des ressources pour les familles, les équipes éducatives et les professionnels de l’enfance.', 'موارد للأسر والفرق التربوية ومهنيي الطفولة.'), family: 'documents' },
    { key: 'journeys', image: art('12-bundles'), title: T('Connect the formats. Extend the discovery.', 'Relier les formats. Prolonger les découvertes.', 'اربطوا الصيغ وواصلوا الاكتشاف.'), body: T('Collections, themes and practical learning-resource ideas.', 'Collections, thèmes et idées de supports pédagogiques.', 'مجموعات ومواضيع وأفكار لموارد تربوية.'), family: 'bundles' },
    { key: 'open', image: art('03-activities'), title: T('Free KidFlix experiences. More possibilities for everyone.', 'Des expériences KidFlix gratuites. Plus de possibles pour chacun.', 'تجارب KidFlix مجانية وإمكانات أوسع للجميع.'), body: T('Children, families, schools, professionals and curious learners meet in one place.', 'Enfants, familles, écoles, professionnels et apprenants curieux se retrouvent au même endroit.', 'مكان واحد للأطفال والأسر والمدارس والمهنيين والمتعلمين الفضوليين.'), family: 'activities' },
] as const;
export const BROAD_COPY = {
    free: T('FREE KIDFLIX EXPERIENCES', 'EXPÉRIENCES KIDFLIX GRATUITES', 'تجارب KIDFLIX مجانية'),
    directory: T('16 native worlds. All ways to explore.', '16 univers natifs. Toutes les façons d’explorer.', '16 عالماً وطرق متنوعة للاكتشاف.'),
    audience: T('For the people who learn, share and support.', 'Pour ceux qui apprennent, partagent et accompagnent.', 'لكل من يتعلم ويشارك ويرافق.'),
    live: T('A first discovery, here and now', 'Une première découverte, ici et maintenant', 'اكتشاف أول هنا والآن'),
    explore: T('Explore', 'Explorer', 'استكشف'),
    all: T('Explore every experience', 'Explorer toutes les expériences', 'استكشاف جميع التجارب'),
    worlds: T('Choose a world', 'Choisir un univers', 'اختيار عالم'),
    topics: T('Themes to explore', 'Thèmes à explorer', 'مواضيع للاستكشاف'),
    ready: T('Published experiences will appear here. You can already explore the themes in this world.', 'Les expériences publiées apparaîtront ici. Vous pouvez déjà explorer les thèmes de cet univers.', 'ستظهر التجارب المنشورة هنا. يمكنكم استكشاف مواضيع هذا العالم منذ الآن.'),
    added: T('This world grows with each publication.', 'Cet univers s’enrichit au fil des publications.', 'يتوسع هذا العالم مع كل منشور جديد.'),
    topicAction: T('Explore the theme', 'Explorer le thème', 'استكشاف الموضوع'),
    contexts: T('A practical starting point for every setting', 'Un point de départ concret pour chaque contexte', 'نقطة انطلاق عملية لكل سياق'),
    domains: T('Follow a topic, beyond a single format.', 'Suivre un sujet, au-delà d’un seul format.', 'اتبعوا موضوعاً يتجاوز صيغة واحدة.'),
    ages: T('At each stage, another way to discover.', 'À chaque étape, une autre façon de découvrir.', 'لكل مرحلة طريقة أخرى للاكتشاف.'),
    languages: T('Three languages. Separate editions.', 'Trois langues. Des éditions distinctes.', 'ثلاث لغات وإصدارات مستقلة.'),
    closing: T('One place. More ways to learn and support.', 'Un seul endroit. Plus de façons d’apprendre et d’accompagner.', 'مكان واحد وطرق أكثر للتعلم والمرافقة.'),
    guide: T('Find your next discovery', 'Trouver votre prochaine découverte', 'اعثروا على اكتشافكم القادم'),
    search: T('What would you like to explore?', 'Qu’aimeriez-vous explorer ?', 'ماذا تودون استكشافه؟'),
};
export function familyResources(rows: readonly Resource[], family: string): Resource[] {
    return [...new Map(rows.filter(row => row.family === family).map(row => [row.key, row])).values()].slice(0, 20);
}
/** Balanced discovery without making current catalogue composition the page architecture. */
export function openingResources(rows: readonly Resource[]): Resource[] {
    const buckets = new Map<string, Resource[]>();
    for (const row of [...new Map(rows.map(row => [row.key, row])).values()]) {
        const bucket = buckets.get(row.family) || [];
        bucket.push(row);
        buckets.set(row.family, bucket);
    }
    const out: Resource[] = [];
    for (let i = 0; out.length < 20; i++) {
        let added = false;
        for (const bucket of buckets.values()) {
            if (bucket[i]) {
                out.push(bucket[i]);
                added = true;
                if (out.length === 20)
                    break;
            }
        }
        if (!added)
            break;
    }
    return out;
}
export const BROAD_ART_PLACEMENTS = [
    ...FAMILY_STORIES.map(f => ({ slot: `broad.r2.family.${f.key}`, section: 'Native category showcases', label: f.title[0], src: f.image })),
    ...PROMOTIONS.map(p => ({ slot: `broad.r2.promo.${p.key}`, section: 'Audience and use-case campaigns', label: p.title[0], src: p.image })),
    { slot: 'broad.r2.hero.family', section: 'Opening campaigns', label: 'Families: read and discover together', src: art('04-stories') },
    { slot: 'broad.r2.hero.professional', section: 'Opening campaigns', label: 'Schools and professionals: prepare and support', src: art('10-guides') },
];
