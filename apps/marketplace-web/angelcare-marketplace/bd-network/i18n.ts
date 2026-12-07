'use client'
import {createContext,useContext} from 'react'
export type BDLocale='fr'|'en'|'ar'
export const BDLanguage=createContext<BDLocale>('fr')
const dictionary:Record<string,[string,string]>={
 "Références numériques indépendantes · catalogue commercial publié.": [
  "Independent numeric references · published commercial catalogue.",
  "مراجع رقمية مستقلة · الكتالوج التجاري المنشور."
 ],
 "Actualiser": [
  "Refresh",
  "تحديث"
 ],
 "Catalogue": [
  "Catalogue",
  "الكتالوج"
 ],
 "Références publiées": [
  "Published references",
  "المراجع المنشورة"
 ],
 "Sélection": [
  "Selection",
  "التحديد"
 ],
 "Modifications": [
  "Changes",
  "التعديلات"
 ],
 "Tout le catalogue": [
  "Entire catalogue",
  "الكتالوج بالكامل"
 ],
 "Produits": [
  "Products",
  "المنتجات"
 ],
 "Services": [
  "Services",
  "الخدمات"
 ],
 "Academy": [
  "Academy",
  "الأكاديمية"
 ],
 "Solutions B2B": [
  "B2B solutions",
  "حلول المؤسسات"
 ],
 "Titre, catégorie, référence…": [
  "Title, category, reference…",
  "العنوان، الفئة، المرجع…"
 ],
 "Toutes les références": [
  "All references",
  "كل المراجع"
 ],
 "Attribuées": [
  "Assigned",
  "معيّنة"
 ],
 "Non attribuées": [
  "Unassigned",
  "غير معيّنة"
 ],
 "Familles": [
  "Families",
  "الفئات"
 ],
 "Toutes": [
  "All",
  "الكل"
 ],
 "Sélectionner la page": [
  "Select page",
  "تحديد الصفحة"
 ],
 "Tous les résultats": [
  "All results",
  "كل النتائج"
 ],
 "Toute la section": [
  "Entire section",
  "القسم بالكامل"
 ],
 "Vider sélection": [
  "Clear selection",
  "إلغاء التحديد"
 ],
 "Référence commune": [
  "Common reference",
  "مرجع موحد"
 ],
 "Publier la sélection": [
  "Publish selection",
  "نشر المحدد"
 ],
 "Publier": [
  "Publish",
  "نشر"
 ],
 "modifications": [
  "changes",
  "تعديلات"
 ],
 "Réimportation directe": [
  "Direct reimport",
  "إعادة الاستيراد المباشر"
 ],
 "Deux colonnes : title, reference. Conserver le nom du fichier et l’ordre des lignes, notamment les titres identiques. Vide = retirer la référence. Ne pas convertir les références en nombres dans Excel.": [
  "Two columns: title, reference. Keep the file name and row order, including duplicate titles. Blank removes the reference. Do not convert references to numbers in Excel.",
  "عمودان: title, reference. احتفظ باسم الملف وترتيب الصفوف، بما فيها العناوين المكررة. الفراغ يزيل المرجع. لا تحول المراجع إلى أرقام في Excel."
 ],
 "Identifiant du manifeste": [
  "Manifest ID",
  "معرف البيان"
 ],
 "ID du manifeste exporté": [
  "Exported manifest ID",
  "معرف البيان المصدر"
 ],
 "Importer & publier": [
  "Import & publish",
  "استيراد ونشر"
 ],
 "Type": [
  "Type",
  "النوع"
 ],
 "Titre publié": [
  "Published title",
  "العنوان المنشور"
 ],
 "Famille": [
  "Family",
  "الفئة"
 ],
 "Référence BD": [
  "BD reference",
  "مرجع BD"
 ],
 "État": [
  "Status",
  "الحالة"
 ],
 "À publier": [
  "To publish",
  "للنشر"
 ],
 "Publiée": [
  "Published",
  "منشور"
 ],
 "Chargement…": [
  "Loading…",
  "جارٍ التحميل…"
 ],
 "Aucun résultat.": [
  "No results.",
  "لا توجد نتائج."
 ],
 "résultats": [
  "results",
  "نتائج"
 ],
 "Précédent": [
  "Previous",
  "السابق"
 ],
 "Suivant": [
  "Next",
  "التالي"
 ],
 "BD Network · références & identité": [
  "BD Network · references & identity",
  "BD Network · المراجع والهوية"
 ],
 "Règles · cartes catalogue": [
  "Rules · catalogue cards",
  "القواعد · بطاقات الكتالوج"
 ],
 "Sous-espaces BD Network": [
  "BD Network workspaces",
  "مساحات BD Network"
 ],
 "Règles catalogue": [
  "Catalogue rules",
  "قواعد الكتالوج"
 ],
 "Synchronisation · catalogue": [
  "Synchronisation · catalogue",
  "المزامنة · الكتالوج"
 ],
 "Références BD uniquement · aucune modification des ventes, vues, avis, prix ou stocks.": [
  "BD references only · no changes to sales, views, reviews, prices or stock.",
  "مراجع BD فقط · لا تغيير للمبيعات أو المشاهدات أو التقييمات أو الأسعار أو المخزون."
 ],
 "Connexion…": [
  "Connecting…",
  "جارٍ الاتصال…"
 ],
 "Ordonnanceur à vérifier": [
  "Scheduler needs verification",
  "الجدولة تحتاج للتحقق"
 ],
 "Ordonnanceur actif": [
  "Scheduler active",
  "الجدولة نشطة"
 ],
 "Dernier cycle UTC": [
  "Last cycle UTC",
  "آخر دورة UTC"
 ],
 "actualisées": [
  "updated",
  "محدثة"
 ],
 "Périmètre": [
  "Scope",
  "النطاق"
 ],
 "Actives": [
  "Active",
  "نشطة"
 ],
 "En attente": [
  "Waiting",
  "قيد الانتظار"
 ],
 "Arrêtées / terminées": [
  "Stopped / expired",
  "متوقفة / منتهية"
 ],
 "Synchronisations": [
  "Synchronisations",
  "المزامنات"
 ],
 "Créneaux manqués": [
  "Missed slots",
  "الفترات الفائتة"
 ],
 "Tout": [
  "All",
  "الكل"
 ],
 "Recherche": [
  "Search",
  "بحث"
 ],
 "Titre, famille, référence…": [
  "Title, family, reference…",
  "العنوان، الفئة، المرجع…"
 ],
 "Catégorie": [
  "Category",
  "الفئة"
 ],
 "Toutes familles": [
  "All families",
  "كل الفئات"
 ],
 "Tous états": [
  "All states",
  "كل الحالات"
 ],
 "Vider": [
  "Clear",
  "مسح"
 ],
 "La sélection explicite est conservée entre les pages. Un filtre global est résolu au démarrage.": [
  "Explicit selections persist across pages. A global filter is resolved at launch.",
  "يتم حفظ التحديد بين الصفحات. يتم حل المرشح العام عند التشغيل."
 ],
 "Formule": [
  "Formula",
  "الصيغة"
 ],
 "Type de formule": [
  "Formula type",
  "نوع الصيغة"
 ],
 "Valeur existante + %": [
  "Existing value + %",
  "القيمة الحالية + %"
 ],
 "Valeur existante + nombre": [
  "Existing value + number",
  "القيمة الحالية + عدد"
 ],
 "Pourcentage": [
  "Percentage",
  "النسبة المئوية"
 ],
 "Incrément": [
  "Increment",
  "الزيادة"
 ],
 "Valeur ajoutée": [
  "Added value",
  "القيمة المضافة"
 ],
 "Événements / 24 h": [
  "Events / 24 h",
  "العمليات / 24 ساعة"
 ],
 "Fréquence par 24 heures": [
  "Frequency per 24 hours",
  "التكرار كل 24 ساعة"
 ],
 "Fin automatique": [
  "Automatic end",
  "نهاية تلقائية"
 ],
 "Durée": [
  "Duration",
  "المدة"
 ],
 "Date & heure locale": [
  "Local date & time",
  "التاريخ والوقت المحلي"
 ],
 "Date et heure de fin": [
  "End date and time",
  "تاريخ ووقت النهاية"
 ],
 "Ajouter une formule au lot": [
  "Add formula to batch",
  "إضافة صيغة إلى الدفعة"
 ],
 "Exécution…": [
  "Executing…",
  "جارٍ التنفيذ…"
 ],
 "DÉMARRER & SYNCHRONISER": [
  "START & SYNCHRONISE",
  "تشغيل ومزامنة"
 ],
 "ARRÊTER LA SÉLECTION": [
  "STOP SELECTION",
  "إيقاف المحدد"
 ],
 "Retirer": [
  "Remove",
  "إزالة"
 ],
 "Titre / famille": [
  "Title / family",
  "العنوان / الفئة"
 ],
 "Réf. initiale": [
  "Initial ref.",
  "المرجع الأولي"
 ],
 "Réf. BD actuelle": [
  "Current BD ref.",
  "مرجع BD الحالي"
 ],
 "Dernière variation": [
  "Last change",
  "آخر تغيير"
 ],
 "Exécutions / manqués": [
  "Runs / missed",
  "التنفيذات / الفائتة"
 ],
 "Dernière / prochaine (UTC)": [
  "Last / next (UTC)",
  "الأخير / التالي (UTC)"
 ],
 "Fin / progression (UTC)": [
  "End / progress (UTC)",
  "النهاية / التقدم (UTC)"
 ],
 "Action": [
  "Action",
  "الإجراء"
 ],
 "Stop": [
  "Stop",
  "إيقاف"
 ],
 "Lignes par page": [
  "Rows per page",
  "صفوف لكل صفحة"
 ],
 "Sans règle": [
  "No rule",
  "بدون قاعدة"
 ],
 "Actif": [
  "Running",
  "نشط"
 ],
 "En attente de référence": [
  "Missing reference",
  "مرجع مفقود"
 ],
 "Hors catalogue": [
  "Not published",
  "غير منشور"
 ],
 "Base zéro": [
  "Zero base",
  "أساس صفري"
 ],
 "Arrêté": [
  "Stopped",
  "متوقف"
 ],
 "Terminé": [
  "Expired",
  "منتهٍ"
 ],
 "Limite numérique": [
  "Numeric limit",
  "الحد الرقمي"
 ],
 "7 jours": [
  "7 days",
  "7 أيام"
 ],
 "1 mois": [
  "1 month",
  "شهر واحد"
 ],
 "1 an": [
  "1 year",
  "سنة واحدة"
 ],
 "Date précise": [
  "Exact date",
  "تاريخ محدد"
 ],
 "Jusqu’à arrêt": [
  "Until stopped",
  "حتى الإيقاف"
 ],
 "IDENTITÉ VISUELLE BD · GLOBALE": [
  "GLOBAL BD VISUAL IDENTITY",
  "الهوية البصرية العامة BD"
 ],
 "Identité visuelle BD": [
  "BD visual identity",
  "الهوية البصرية BD"
 ],
 "Afficher le pictogramme": [
  "Show icon",
  "عرض الرمز"
 ],
 "Aperçu · format réel": [
  "Preview · actual size",
  "معاينة بالحجم الفعلي"
 ],
 "Mouvement": [
  "Motion",
  "الحركة"
 ],
 "Période": [
  "Period",
  "الفترة"
 ],
 "Toute l’année": [
  "All year",
  "طوال السنة"
 ],
 "Dates précises": [
  "Exact dates",
  "تواريخ محددة"
 ],
 "Mois récurrents / saison": [
  "Recurring months / season",
  "أشهر متكررة / موسم"
 ],
 "Début (UTC)": [
  "Start (UTC)",
  "البداية (UTC)"
 ],
 "Fin incluse (UTC)": [
  "Inclusive end (UTC)",
  "النهاية شاملة (UTC)"
 ],
 "Mois de diffusion · chaque année (UTC)": [
  "Display months · every year (UTC)",
  "أشهر العرض · كل سنة (UTC)"
 ],
 "Hiver": [
  "Winter",
  "الشتاء"
 ],
 "Printemps": [
  "Spring",
  "الربيع"
 ],
 "Été": [
  "Summer",
  "الصيف"
 ],
 "Automne": [
  "Autumn",
  "الخريف"
 ],
 "Bibliothèque": [
  "Library",
  "المكتبة"
 ],
 "Importer SVG / PNG / JPG": [
  "Import SVG / PNG / JPG",
  "استيراد SVG / PNG / JPG"
 ],
 "Fichier local": [
  "Local file",
  "ملف محلي"
 ],
 "Conversion automatique · aucune étape de validation commerciale.": [
  "Automatic conversion · no commercial approval step.",
  "تحويل تلقائي · دون مرحلة اعتماد تجاري."
 ],
 "La référence numérique ne change pas. Diffusion native sur les cartes et fiches du catalogue.": [
  "The numeric reference stays unchanged. Native display on catalogue cards and details.",
  "المرجع الرقمي لا يتغير. عرض أصلي على بطاقات وتفاصيل الكتالوج."
 ],
 "Famille de pictogrammes": [
  "Icon family",
  "فئة الرموز"
 ],
 "Rechercher un pictogramme": [
  "Find an icon",
  "البحث عن رمز"
 ],
 "Rechercher voiture, flèche, Noël…": [
  "Search icon, arrow, season…",
  "البحث عن رمز، سهم، موسم…"
 ],
 "En diffusion": [
  "Live",
  "معروض"
 ],
 "Programmée / hors période": [
  "Scheduled / outside period",
  "مجدول / خارج الفترة"
 ],
 "Désactivée": [
  "Disabled",
  "معطل"
 ],
 "Traitement…": [
  "Processing…",
  "جارٍ التنفيذ…"
 ],
 "Publier sur tout BD Network": [
  "Publish across BD Network",
  "نشر عبر BD Network"
 ],
 "Mobilité": [
  "Mobility",
  "التنقل"
 ],
 "Flèches": [
  "Arrows",
  "الأسهم"
 ],
 "Saisons & événements": [
  "Seasons & events",
  "المواسم والمناسبات"
 ],
 "Commerce": [
  "Commerce",
  "التجارة"
 ],
 "Symboles": [
  "Symbols",
  "الرموز"
 ],
 "Lifestyle": [
  "Lifestyle",
  "نمط الحياة"
 ],
 "Fixe": [
  "Static",
  "ثابت"
 ],
 "Défilement gauche": [
  "Drift left",
  "انزلاق يسار"
 ],
 "Défilement droite": [
  "Drift right",
  "انزلاق يمين"
 ],
 "Montée douce": [
  "Drift up",
  "صعود"
 ],
 "Descente douce": [
  "Drift down",
  "هبوط"
 ],
 "Pulsation": [
  "Pulse",
  "نبض"
 ],
 "Respiration": [
  "Breath",
  "تنفس"
 ],
 "Balancement": [
  "Sway",
  "تمايل"
 ],
 "Inclinaison gauche": [
  "Tilt left",
  "ميل يسار"
 ],
 "Inclinaison droite": [
  "Tilt right",
  "ميل يمين"
 ],
 "Rotation horaire": [
  "Clockwise spin",
  "دوران مع العقارب"
 ],
 "Rotation antihoraire": [
  "Reverse spin",
  "دوران عكس العقارب"
 ],
 "Orbite": [
  "Orbit",
  "مدار"
 ],
 "Rebond": [
  "Bounce",
  "ارتداد"
 ],
 "Glissement accentué": [
  "Slide pop",
  "انزلاق بارز"
 ],
 "Flottement": [
  "Float",
  "طفو"
 ],
 "Fondu doux": [
  "Soft fade",
  "تلاشي ناعم"
 ],
 "Vague": [
  "Wave",
  "موجة"
 ],
 "Pivot horizontal": [
  "Flip X",
  "قلب أفقي"
 ],
 "Pivot vertical": [
  "Flip Y",
  "قلب عمودي"
 ],
 "Élasticité": [
  "Stretch",
  "تمدد"
 ],
 "Diagonale": [
  "Diagonal glide",
  "انزلاق قطري"
 ],
 "Halo doux": [
  "Soft glow",
  "توهج ناعم"
 ]
}
Object.assign(dictionary,{"ANIMATION DU COMPTEUR":["COUNTER ANIMATION","حركة العداد"],"CATALOGUE":["CATALOGUE","الكتالوج"],"Animation des références BD":["BD reference animation","حركة مراجع BD"],"Un effet commun au périmètre. Déclenché uniquement par un changement réel de référence.":["One catalogue-wide effect. Runs only when a reference actually changes.","تأثير واحد للكتالوج. يعمل فقط عند تغير المرجع فعلياً."],"Non chargé":["Not loaded","لم يتم التحميل"],"Publié":["Published","منشور"],"Fixe":["Static","ثابت"],"Sans animation":["No animation","بدون حركة"],"Instantané":["Instant","فوري"],"Rejouer":["Replay","إعادة العرض"],"Publication…":["Publishing…","جارٍ النشر…"],"PUBLIER L’EFFET":["PUBLISH EFFECT","نشر التأثير"],"Effet publié sur tout le périmètre.":["Effect published across the catalogue.","تم نشر التأثير في كامل الكتالوج."],"Configuration indisponible.":["Configuration unavailable.","الإعداد غير متاح."],"Publication non exécutée.":["Publication failed.","لم يتم النشر."],"Odometer Animation":["Odometer Animation","حركة العداد الدوار"],"Count-Up Animation":["Count-Up Animation","العد التصاعدي"],"Staggered Digit Roll":["Staggered Digit Roll","تثبيت الأرقام تدريجياً"],"Slot Machine Counter":["Slot Machine Counter","دوران الأرقام المتتابع"],"Ease-Out Counter":["Ease-Out Counter","العد المتباطئ"],"Rouleaux verticaux · chiffres modifiés":["Vertical reels · changed digits","دوران عمودي · الأرقام المتغيرة"],"Progression numérique rapide":["Rapid numerical progression","تدرج رقمي سريع"],"Stabilisation progressive de gauche à droite":["Progressive left-to-right stabilization","تثبيت تدريجي من اليسار إلى اليمين"],"Rouleaux indépendants · arrêt successif":["Independent reels · sequential stop","دوران مستقل · توقف متتابع"],"Montée rapide · décélération progressive":["Fast start · smooth deceleration","بداية سريعة · تباطؤ تدريجي"]});
Object.assign(dictionary,{"DOCUMENTATION FOT":["FOT DOCUMENTATION","وثائق FOT"]});
export function useBDLanguage(){const locale=useContext(BDLanguage);const t=(s:string)=>locale==='fr'?s:dictionary[s]?.[locale==='en'?0:1]||s;return {locale,t}}
