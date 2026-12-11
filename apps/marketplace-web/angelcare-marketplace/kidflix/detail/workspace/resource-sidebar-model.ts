/** R8.1: public, read-only sidebar projection. No authoring/private field enumeration. */
import { familyByKey } from "../../../digital-customer-experience/registry";
import { blankContinuity, journeyProgress } from "../../../digital-customer-experience/continuity";
import { tr, world, type Tri } from "../../catalogue";
import { capability } from "../../journey/contract";
import { asset, obj, rows, str, readingExtent, readyOutputs, type Row } from "../model";
import { local } from "../copy";
import { sourceFormats } from "../published-media";
import { experienceSource,sourcePosition } from "../experience-authority";
import type { PlayerProps } from "../shared";

export type SidebarRow = { key: string; icon: string; label: string; value: string };
type Spec = readonly [string, string, Tri, string?];
const modes: Record<string, readonly Tri[]> = {
  documents: [["Article reader","Lecteur d’article","قارئ المقال"],["PDF reader","Lecteur PDF","قارئ PDF"],["Chaptered guide","Guide par chapitres","دليل بفصول"],["Rich article","Article enrichi","مقال غني"]],
  printables: [["Printable preview","Aperçu imprimable","معاينة للطباعة"],["Page carousel","Carrousel de pages","عرض متتابع للصفحات"],["Flipbook","Livre à feuilleter","كتاب قابل للتقليب"],["File access","Accès au fichier","الوصول للملف"]],
  stories: [["Flipbook","Livre à feuilleter","كتاب قابل للتقليب"],["Read aloud","Lecture à voix haute","قراءة بصوت عال"],["Immersive reading","Lecture immersive","قراءة غامرة"],["Story slideshow","Diaporama narratif","عرض قصصي"]],
  learning: [["Course","Cours","دورة"],["Mixed media pathway","Parcours multimédia","مسار متعدد الوسائط"],["Video course","Cours vidéo","دورة بالفيديو"],["Assessment-linked pathway","Parcours avec évaluation","مسار مع تقييم"]],
  video: [["Video player","Lecteur vidéo","مشغل الفيديو"],["Chaptered tutorial","Tutoriel par chapitres","شرح بفصول"],["Course-linked video","Vidéo liée au cours","فيديو مرتبط بدورة"],["Vertical video","Vidéo verticale","فيديو عمودي"]],
  audio: [["Audio player","Lecteur audio","مشغل الصوت"],["Playlist","Liste de lecture","قائمة تشغيل"],["Chaptered podcast","Podcast par chapitres","بودكاست بفصول"],["Narrated story","Histoire narrée","قصة مسموعة"]],
  "visual-cards": [["Image gallery","Galerie d’images","معرض الصور"],["Card swiper","Défilement de cartes","تصفح البطاقات"],["Lightbox","Visionneuse","عارض الصور"],["Flashcard study","Étude de cartes","دراسة البطاقات"]],
  presentations: [["Slide player","Lecteur de diapositives","عارض الشرائح"],["Frame by frame","Image par image","إطار بإطار"],["Presenter mode","Mode présentation","وضع العرض"],["Automatic slideshow","Diaporama automatique","عرض تلقائي"]],
  assessments: [["Quiz","Quiz","اختبار"],["Timed assessment","Évaluation chronométrée","تقييم مؤقت"],["Practice test","Test d’entraînement","اختبار تدريبي"],["Results view","Vue des résultats","عرض النتائج"]],
  activities: [["Interactive activity","Activité interactive","نشاط تفاعلي"],["Step-by-step activity","Activité par étapes","نشاط بخطوات"],["Simulation","Simulation","محاكاة"],["Challenge","Défi","تحدّ"]],
  tools: [["Interactive tool","Outil interactif","أداة تفاعلية"],["Calculator","Calculateur","حاسبة"],["Scenario comparison","Comparaison de scénarios","مقارنة السيناريوهات"],["Personal result","Résultat personnel","نتيجة شخصية"]],
  planners: [["Printable preview","Aperçu imprimable","معاينة للطباعة"],["Editable planner","Planning modifiable","مخطط قابل للتعديل"],["Template gallery","Galerie de modèles","معرض القوالب"],["Checklist","Liste de contrôle","قائمة تحقق"]],
  forms: [["Private questionnaire","Questionnaire privé","استبيان خاص"],["Private multistep questionnaire","Questionnaire privé par étapes","استبيان خاص متعدد الخطوات"],["Private questionnaire","Questionnaire privé","استبيان خاص"],["Private questionnaire","Questionnaire privé","استبيان خاص"]],
  community: [["Review archive","Archives des avis","أرشيف الآراء"],["Published archive","Archives publiées","أرشيف منشور"],["Q&A archive","Archives questions-réponses","أرشيف الأسئلة والأجوبة"],["Community archive","Archives communautaires","أرشيف المجتمع"]],
  commerce: [["Resource with offers","Ressource avec offres","مورد مع عروض"],["Resource page","Page de ressource","صفحة المورد"],["Course and resource","Cours et ressource","دورة ومورد"],["Digital resource","Ressource numérique","مورد رقمي"]],
  bundles: [["Guided pathway","Parcours guidé","مسار موجه"],["Pathway dashboard","Tableau du parcours","لوحة المسار"],["Sequential pathway","Parcours séquentiel","مسار متسلسل"],["Starter kit","Kit de démarrage","مجموعة البداية"]],
};
const specs: Record<string, readonly Spec[]> = {
  documents: [["documentUses","Target",["Uses","Usages","الاستخدامات"]],["documentGrades","GraduationCap",["Grade levels","Niveaux scolaires","المستويات الدراسية"]],["documentThemes","Layers",["Themes","Thèmes","المواضيع"]],["documentNeeds","Heart",["Needs","Besoins","الاحتياجات"]],["documentSubject","BookOpen",["Subject","Matière","المادة"]],["searchEnabled","Search",["Text search","Recherche textuelle","بحث نصي"],"true"]],
  printables: [["paper","Printer",["Paper size","Format papier","حجم الورق"]],["orientation","Monitor",["Orientation","Orientation","الاتجاه"]],["colourMode","Palette",["Colour mode","Mode couleur","نمط الألوان"]],["minimumDpi","Image",["Minimum image DPI","DPI minimal des images","دقة الصورة الدنيا"],"positive"]],
  stories: [["pageLayout","LayoutGrid",["Page layout","Mise en page","تخطيط الصفحة"]],["pageSeconds","Clock",["Page duration","Durée par page","مدة الصفحة"],"seconds"]],
  learning: [["passingScore","Target",["Passing score","Seuil de réussite","عتبة النجاح"],"percent"],["completion","ClipboardCheck",["Completion","Complétion","الإكمال"]],["allowRestart","RotateCcw",["Restart","Recommencer","إعادة البدء"],"true"]],
  video: [["completionPolicy","ClipboardCheck",["Completion rule","Règle de complétion","قاعدة الإكمال"]],["completionPercent","Target",["Viewing threshold","Seuil de visionnage","عتبة المشاهدة"],"percent"]],
  audio: [["completionPolicy","ClipboardCheck",["Completion rule","Règle de complétion","قاعدة الإكمال"]],["seekSeconds","Clock",["Seek interval","Intervalle de saut","فترة التخطي"],"seconds"]],
  "visual-cards": [["imageFit","Image",["Image fit","Ajustement des images","ملاءمة الصور"]],["columns","LayoutGrid",["Gallery columns","Colonnes","الأعمدة"],"positive"],["allowZoom","Maximize",["Zoom","Zoom","تكبير"],"true"],["shuffle","RotateCcw",["Shuffle","Mélange","خلط"],"true"],["sortingEnabled","Layers",["Classification","Classification","تصنيف"],"true"]],
  presentations: [["navigationAllowed","Route",["Slide navigation","Navigation des diapositives","تصفح الشرائح"],"true"],["loop","RotateCcw",["Loop","Boucle","تكرار"],"true"],["defaultSeconds","Clock",["Slide duration","Durée par diapositive","مدة الشريحة"],"seconds"]],
  assessments: [["minutes","Clock",["Time limit","Temps imparti","الوقت المحدد"],"minutes"],["attemptLimit","RotateCcw",["Attempt limit","Nombre de tentatives","عدد المحاولات"],"positive"],["passingScore","Target",["Passing score","Seuil de réussite","عتبة النجاح"],"percent"],["retryPolicy","RotateCcw",["Retry policy","Nouvelle tentative","إعادة المحاولة"]],["feedbackPolicy","MessagesSquare",["Feedback","Retour pédagogique","التغذية الراجعة"]],["shuffle","Layers",["Shuffle questions","Mélange des questions","خلط الأسئلة"],"true"]],
  activities: [["engine","Puzzle",["Activity type","Type d’activité","نوع النشاط"]],["challengeSeconds","Clock",["Challenge duration","Durée du défi","مدة التحدي"],"seconds"],["attemptLimit","RotateCcw",["Attempt limit","Nombre de tentatives","عدد المحاولات"],"positive"],["hintsEnabled","Lightbulb",["Hints","Indices","تلميحات"],"true"]],
  tools: [["model","Calculator",["Educational model","Modèle éducatif","النموذج التعليمي"]],["outputUnit","SlidersHorizontal",["Output unit","Unité de résultat","وحدة النتيجة"]],["precision","Target",["Decimal places","Décimales","المنازل العشرية"],"nonnegative"]],
  planners: [["savingPolicy","Bookmark",["Personal copy","Copie personnelle","نسخة شخصية"]]],
  forms: [],
  community: [],
  commerce: [],
  bundles: [["completion","ClipboardCheck",["Completion","Complétion","الإكمال"]],["allowRestart","RotateCcw",["Restart","Recommencer","إعادة البدء"],"true"],["restartScope","Route",["Restart scope","Portée du redémarrage","نطاق إعادة البدء"]]],
};
const options: Record<string, Tri> = {
  introductory:["Introductory","Initiation","تمهيدي"],developing:["Developing","En développement","قيد التطور"],confident:["Confident","Autonome","متمكن"],advanced:["Advanced","Avancé","متقدم"],
  portrait:["Portrait","Portrait","عمودي"],landscape:["Landscape","Paysage","أفقي"],colour:["Colour","Couleur","ملون"],grayscale:["Grayscale","Niveaux de gris","تدرج رمادي"],
  image_above:["Image above text","Image au-dessus du texte","صورة فوق النص"],side_by_side:["Side by side","Côte à côte","جنبًا إلى جنب"],text_only:["Text only","Texte seul","نص فقط"],
  required_steps:["Required steps","Étapes obligatoires","الخطوات المطلوبة"],all_steps:["All steps","Toutes les étapes","جميع الخطوات"],assessment_pass:["Pass assessment","Réussir l’évaluation","اجتياز التقييم"],
  ended:["End of playback","Fin de lecture","نهاية التشغيل"],threshold:["Playback threshold","Seuil de lecture","عتبة التشغيل"],explicit:["Explicit completion","Validation explicite","إكمال صريح"],
  contain:["Fit entire image","Image entière","الصورة كاملة"],cover:["Fill frame","Remplir le cadre","ملء الإطار"],
  allowed:["Allowed","Autorisée","مسموح"],until_pass:["Until passed","Jusqu’à réussite","حتى النجاح"],disabled:["Disabled","Désactivé","معطل"],
  after_submit:["After submission","Après validation","بعد الإرسال"],immediate:["Immediate","Immédiat","فوري"],score_only:["Score only","Score uniquement","النتيجة فقط"],
  matching:["Matching","Association","مطابقة"],memory:["Memory","Mémoire","ذاكرة"],sequence:["Sequencing","Séquence","ترتيب"],sorting:["Sorting","Tri","تصنيف"],choice:["Choice","Choix","اختيار"],bridge:["Interactive challenge","Défi interactif","تحدّ تفاعلي"],
  custom_arithmetic:["Arithmetic","Calcul arithmétique","حساب"],classroom_groups:["Classroom groups","Groupes de classe","مجموعات الفصل"],reading_duration:["Reading duration","Durée de lecture","مدة القراءة"],unit_conversion:["Unit conversion","Conversion d’unités","تحويل الوحدات"],recipe_scaling:["Recipe scaling","Proportions de recette","مقادير الوصفة"],shape_area:["Shape area","Aire des formes","مساحة الأشكال"],eco_comparison:["Environmental comparison","Comparaison environnementale","مقارنة بيئية"],
  local_copy:["Local copy","Copie locale","نسخة محلية"],account_copy:["Account copy","Copie liée au compte","نسخة مرتبطة بالحساب"],export_only:["Export only","Export uniquement","تصدير فقط"],
  journey_only:["Pathway only","Parcours uniquement","المسار فقط"],include_children:["Including linked resources","Ressources liées incluses","بما في ذلك الموارد المرتبطة"],
  child:["Children","Enfants","الأطفال"],family:["Families","Familles","الأسر"],educator:["Educators","Éducateurs","المربون"],professional:["Professionals","Professionnels","المهنيون"],learner:["Learners","Apprenants","المتعلمون"],adult:["Adults","Adultes","البالغون"],all:["All audiences","Tout public","جميع الفئات"],
};
const countSpecs: Record<string, readonly [string, string, Tri]> = {
  documents:["units","BookOpen",["Sections","Sections","الأقسام"]],printables:["units","Printer",["Pages","Pages","الصفحات"]],stories:["units","BookOpen",["Story pages","Pages du récit","صفحات القصة"]],learning:["units","GraduationCap",["Lessons","Leçons","الدروس"]],video:["units","Play",["Videos","Vidéos","الفيديوهات"]],audio:["units","Headphones",["Tracks","Pistes","المقاطع"]],"visual-cards":["cards","Layers",["Cards","Cartes","البطاقات"]],presentations:["frames","Presentation",["Slides","Diapositives","الشرائح"]],assessments:["questions","ClipboardCheck",["Questions","Questions","الأسئلة"]],activities:["tasks","Puzzle",["Tasks","Tâches","المهام"]],tools:["inputs","Calculator",["Inputs","Entrées","المدخلات"]],planners:["items","CalendarDays",["Items","Éléments","العناصر"]],forms:["fields","ListChecks",["Questionnaire fields","Champs du questionnaire","حقول الاستبيان"]],community:["rules","Users",["Published rules","Règles publiées","القواعد المنشورة"]],commerce:["offers","Package",["Available offers","Offres disponibles","العروض المتاحة"]],bundles:["steps","Route",["Pathway steps","Étapes du parcours","خطوات المسار"]],
};
const classifications: readonly Spec[] = [
  ["storefrontFocus","Target",["Learning focus","Objectifs d’apprentissage","مجالات التعلم"]],
  ["storefrontThemes","Layers",["Themes and seasons","Thèmes et saisons","المواضيع والمواسم"]],
  ["storefrontNeeds","Heart",["Usage needs","Besoins d’usage","احتياجات الاستخدام"]],
  ["storefrontQuick","CircleCheck",["Verified uses","Usages vérifiés","الاستخدامات المؤكدة"]],
];
function finite(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (typeof value === "string" && !value.trim()) return null;
  const n = Number(value); return Number.isFinite(n) ? n : null;
}
export function sidebarRows(p: PlayerProps,activeFormat?:string): SidebarRow[] {
  const {m,d,locale:l,engine} = p, f = str(m.family), family = familyByKey(f), w = world(f);
  const result: SidebarRow[] = [], fmt = new Intl.NumberFormat(l), cap = capability(m);
  const add = (key: string, icon: string, label: Tri, value: string) => {
    if (value.trim() && !result.some(r => r.key === key)) result.push({key,icon,label:tr(label,l),value:value.trim()});
  };
  const yes = tr(["Available","Disponible","متاح"],l);
  const flag = (key: string, icon: string, label: Tri, available: boolean) => { if(available) add(key,icon,label,yes); };
  const count = (key: string, icon: string, label: Tri, n: number) => { if(n>0) add(key,icon,label,fmt.format(n)); };
  const authored = (spec: Spec) => {
    const [key,icon,label,kind] = spec, field = family?.fields.find(x=>x.key===key);
    if ((key==="subtype"||key.startsWith("storefront"))&&!field) return;
    if (field?.classification === "private" || field?.type === "reference" || (field?.modes?.length && !field.modes.includes(str(d.mode)))) return;
    const raw = obj(obj(d.locales)[l])[key] ?? d[key];
    if (kind === "true") { flag(key,icon,label,raw===true); return; }
    if (kind) {
      const n=finite(raw); if(n===null || n<0 || (kind!=="nonnegative" && n===0) || (kind==="percent" && n>100)) return;
      const suffix=kind==="percent"?"%":kind==="minutes"?tr([" min"," min"," د"],l):kind==="seconds"?tr([" s"," s"," ث"],l):"";
      add(key,icon,label,fmt.format(n)+suffix); return;
    }
    if (field?.options?.length || field?.optionLabels || key==="difficulty") {
      const values = Array.isArray(raw)?raw:typeof raw==="string"?raw.split(/[,;\n]+/):[];
      const labels = values.map(v=>typeof v==="string"?v.trim():"").filter(Boolean).map(v=>{
        if(field?.options?.length && !field.options.includes(v)) return "";
        const translated=field?.optionLabels?.[v] || (Object.hasOwn(options,v)?options[v]:undefined);
        return translated ? tr(translated,l) : ["A4","A5","Letter"].includes(v)?v:"";
      }).filter(Boolean);
      add(key,icon,label,[...new Set(labels)].join(" · ")); return;
    }
    add(key,icon,label,typeof raw==="string"?raw:"");
  };
  const ageMin=finite(d.ageMin),ageMax=finite(d.ageMax);
  if(ageMin!==null&&ageMax!==null&&ageMin>=0&&ageMax>=ageMin) add("age","Users",["Recommended age","Âge recommandé","العمر الموصى به"],fmt.format(ageMin)+"–"+fmt.format(ageMax)+" "+tr(["years","ans","سنوات"],l));
  add("language","Languages",["Language","Langue","اللغة"],l==="fr"?"Français":l==="ar"?"العربية":"English");
  if(w) add("category",w.icon,["Category","Catégorie","الفئة"],tr(w.title,l));
  const modeIndex=family?.modesContract?.findIndex(x=>x.key===d.mode)??-1;
  const delivery=experienceSource(m,d,engine),active=activeFormat!==undefined?(activeFormat==="PDF"?"pdf":undefined):f==="visual-cards"?undefined:delivery.units[sourcePosition(delivery.units,p.state)]?.kind;
  if(delivery.mode!=="html"&&active==="pdf"&&f!=="learning")add("mode","FileText",["Experience mode","Mode d’expérience","نمط التجربة"],tr(["PDF reader","Lecteur PDF","قارئ PDF"],l));
  else if(modeIndex>=0&&modes[f]?.[modeIndex]) add("mode",w?.icon||"Layers",["Experience mode","Mode d’expérience","نمط التجربة"],tr(modes[f][modeIndex],l));
  // Subtype/classifications are selected by the author, not inferred from the title.
  authored(["subtype","Layers",["Resource type","Type de ressource","نوع المورد"]]);
  const c=countSpecs[f], extent=readingExtent(m);
  if(extent) count("extent","Layers",extent.label,extent.count);
  else if(c) {
    let source=rows(d[c[0]]);
    if(f==="planners"&&engine==="print"&&rows(d.units).length) count("extent","Printer",["Pages / sections","Pages / sections","صفحات / أقسام"],rows(d.units).length);
    else {
      if(f==="forms") source=source.filter(x=>!["file","email","tel"].includes(x.type));
      if(f==="commerce") source=m.audience==="child"?[]:source.filter(x=>str(obj(obj(m.bindings).offers?.[x.nativeId]).url));
      if(f==="activities"&&d.engine==="bridge") count("extent","Puzzle",["Challenges","Défis","التحديات"],rows(d.bridgeChallenges).length);
      else count("extent",c[1],c[2],source.length);
    }
  }
  const outputs=readyOutputs(m);
  add("format","FileText",["File formats","Formats de fichiers","صيغ الملفات"],sourceFormats(m,d).join(" · "));
  authored(["estimatedMinutes","Clock",["Estimated duration","Durée estimée","المدة التقديرية"],"minutes"]);
  authored(["subject","Target",["Subject","Sujet","الموضوع"]]);
  authored(["educationalLevel","GraduationCap",["Educational level","Niveau éducatif","المستوى التعليمي"]]);
  authored(["difficulty","Target",["Difficulty","Difficulté","الصعوبة"]]);
  authored(["edition","Info",["Edition","Édition","الإصدار"]]);
  authored(["rightsHolder","ShieldCheck",["Rights holder","Titulaire des droits","صاحب الحقوق"]]);
  if(Object.hasOwn(options,str(m.audience))) add("audience","Users",["Audience","Public","الجمهور"],tr(options[str(m.audience)],l));
  for(const spec of classifications) authored(spec);
  for(const spec of specs[f]||[]) {
    const k=spec[0];
    if(k==="completionPercent"&&d.completionPolicy!=="threshold") continue;
    if(k==="pageSeconds"&&engine!=="slideshow") continue;
    if(k==="defaultSeconds"&&engine!=="autoplay") continue;
    if(k==="loop"&&engine!=="autoplay") continue;
    if(k==="columns"&&!["gallery","lightbox"].includes(engine)) continue;
    if(k==="sortingEnabled"&&!rows(d.sortRules).length) continue;
    if(k==="challengeSeconds"&&engine!=="challenge") continue;
    if(k==="passingScore"&&f==="learning"&&d.completion!=="assessment_pass"&&!cap.certificate) continue;
    if(k==="restartScope"&&d.allowRestart!==true) continue;
    if(k==="savingPolicy"&&d.savingPolicy!=="local_copy") continue; // no promise of account/export authority
    authored(spec);
  }
  const units=rows(d.units);
  if(f==="stories") flag("narration","Volume2",["Narration","Narration","السرد الصوتي"],cap.audio);
  if(f==="video"||f==="audio") {
    count("chapters","List",["Chapters","Chapitres","الفصول"],rows(d.chapters).length);
    flag("transcript","FileText",["Transcript","Transcription","النص المفرغ"],!!local(d,"transcript",l)||units.some(u=>!!local(u,"transcript",l)));
    if(f==="video") flag("captions","Languages",["Captions","Sous-titres","الترجمة النصية"],!!asset(m,d.captionAssetId,"text/")||rows(d.captions).some(x=>!!asset(m,x.captionAssetId,"text/")));
  }
  if(f==="learning") {
    count("modules","Layers",["Curriculum sections","Sections du programme","أقسام البرنامج"],new Set(units.map(u=>str(u.module)).filter(Boolean)).size);
    flag("certificate","GraduationCap",["Certificate pathway","Parcours avec certificat","مسار الشهادة"],cap.certificate);
  }
  if(f==="printables") {
    const dims=[...new Set(units.map(u=>{const x=finite(u.widthMm),y=finite(u.heightMm);return x!==null&&y!==null&&x>0&&y>0?fmt.format(x)+" × "+fmt.format(y)+" mm":"";}).filter(Boolean))];
    add("dimensions","Maximize",["Page dimensions","Dimensions des pages","أبعاد الصفحات"],dims.join(" · "));
  }
  if(f==="forms") {
    add("privacy","LockKeyhole",["Privacy","Confidentialité","الخصوصية"],tr(["Private questionnaire","Questionnaire privé","استبيان خاص"],l));
    if(engine==="multistep") count("formSteps","Route",["Questionnaire steps","Étapes du questionnaire","خطوات الاستبيان"],new Set(rows(d.fields).filter(x=>!["file","email","tel"].includes(x.type)).map(x=>finite(x.step)??1)).size);
  }
  if(f==="commerce") {
    const records=obj(obj(m.bindings).records);
    flag("linkedCourse","GraduationCap",["Linked course","Cours associé","دورة مرتبطة"],!!str(obj(records[d.experienceId]).key));
  }
  if(f==="tools") flag("comparison","SlidersHorizontal",["Scenario comparison","Comparaison de scénarios","مقارنة السيناريوهات"],rows(d.inputs).length>0&&["interactive","comparison"].includes(engine));
  if(f==="community") add("archive","BookOpen",["Access","Accès","الوصول"],tr(["Read-only archive","Archives en lecture seule","أرشيف للقراءة فقط"],l));
  flag("printPack","Printer",["Print pack","Dossier à imprimer","حزمة للطباعة"],cap.printPack);
  flag("offline","Download",["Offline access","Accès hors ligne","الوصول دون اتصال"],cap.offline&&outputs.length>0);
  flag("comfort","BookOpen",["Reading comfort","Confort de lecture","راحة القراءة"],cap.comfort);
  flag("practice","Puzzle",["Practice","Entraînement","تدريب"],cap.practice);
  flag("queue","Headphones",["Listening queue","File d’écoute","قائمة الاستماع"],cap.queue);
  return result;
}
export function sidebarProgress(p: PlayerProps): {percent:number|null; detail:string} {
  const {m,d,state,locale:l,engine}=p, f=str(m.family), fmt=new Intl.NumberFormat(l);
  if(d.continuityPolicy==="none") return {percent:null,detail:tr(["Progress is not saved for this resource.","La progression n’est pas enregistrée pour cette ressource.","لا يتم حفظ التقدم في هذا المورد."],l)};
  if(state.complete===true) return {percent:100,detail:tr(["You've completed this experience.","Vous avez terminé cette découverte.","لقد أكملت هذه التجربة."],l)};
  const done = new Set(Array.isArray(state.completed)?state.completed:[]);
  const known = new Set(Array.isArray(state.known)?state.known:[]);
  const ratio=(n:number,total:number,label:Tri)=>({percent:total?Math.min(100,Math.round(100*n/total)):0,detail:fmt.format(n)+" / "+fmt.format(total)+" "+tr(label,l)});
  if(f==="visual-cards"&&engine==="study") {const a=rows(d.cards);if(a.length)return ratio(a.filter(x=>known.has(x.id)).length,a.length,["cards learned","cartes apprises","بطاقات تم تعلمها"]);}
  if(f==="learning") {const a=rows(d.units).filter(x=>d.completion==="all_steps"||x.required!==false);if(a.length)return ratio(a.filter(x=>done.has(x.id)).length,a.length,["required lessons completed","leçons requises terminées","الدروس المطلوبة المكتملة"]);}
  if(f==="video"||f==="audio") {const a=rows(d.units);if(a.length)return ratio(a.filter(x=>done.has(x.id)).length,a.length,["recordings completed","médias terminés","مقاطع مكتملة"]);}
  if(f==="assessments") {const a=rows(d.questions);if(a.length)return ratio(a.filter(x=>!!str(obj(state.answers)[x.id])).length,a.length,["questions answered · before submission","questions répondues · avant validation","أسئلة تمت الإجابة عنها · قبل التحقق"]);}
  if(f==="activities"&&d.engine!=="bridge") {
    const a=rows(d.tasks);
    if(a.length&&["matching","memory"].includes(d.engine)) {const matched=new Set(Array.isArray(state.matched)?state.matched:[]);return ratio(a.filter(x=>matched.has(x.id)).length,a.length,["items matched","éléments associés","عناصر تمت مطابقتها"]);}
    if(a.length&&["stepper","simulation"].includes(engine)) return ratio(Math.max(0,Math.min(a.length-1,Math.floor(finite(state.index)??0))),a.length,["tasks validated","tâches validées","مهام تم التحقق منها"]);
  }
  if(f==="planners"&&["editable","checklist"].includes(engine)) {const a=rows(d.items).filter(x=>x.type==="checkbox");if(a.length)return ratio(a.filter(x=>obj(state.values)[x.id]===true).length,a.length,["items checked","éléments cochés","عناصر محددة"]);}
  if(f==="bundles") {
    const steps=rows(d.steps).map(x=>d.completion==="all_steps"?{...x,required:true}:x);
    const progress=journeyProgress(steps,{...blankContinuity(),completed:[...done].filter((x):x is string=>typeof x==="string")});
    if(progress.possible>0)return {percent:Math.min(100,Math.max(0,progress.percent)),detail:tr(["Progress follows the published pathway.","La progression suit le parcours publié.","يتبع التقدم المسار المنشور."],l)};
  }
  return {percent:null,detail:tr(["Continue at your own pace. Completion is recorded when supported.","Poursuivez à votre rythme. La complétion est enregistrée lorsqu’elle est disponible.","تابع وفق وتيرتك. يُسجّل الإكمال عندما يكون متاحًا."],l)};
}
export function sidebarKeywords(p: PlayerProps): string[] {
  const {d,locale:l}=p;
  const split=(v:unknown):string[]=>Array.isArray(v)?v.filter((x):x is string=>typeof x==="string"):typeof v==="string"?v.split(/[,;\n]+/):[];
  const localized=obj(obj(d.locales)[l]);
  return [...new Set([str(localized.subject??d.subject),...split(localized.skillTags??d.skillTags),...split(localized.keywords??d.keywords)].map(x=>x.trim()).filter(Boolean))];
}
export function sidebarFileSize(output: Row, l: PlayerProps["locale"]): string {
  const a=obj(output.asset), bytes=finite(a.bytes??a.sizeBytes??a.byteSize);
  if(bytes===null||bytes<=0)return "";
  const fmt=new Intl.NumberFormat(l,{maximumFractionDigits:1});
  return bytes>=1048576?fmt.format(bytes/1048576)+" "+tr(["MB","Mo","م.ب"],l):fmt.format(bytes/1024)+" "+tr(["KB","Ko","ك.ب"],l);
}
