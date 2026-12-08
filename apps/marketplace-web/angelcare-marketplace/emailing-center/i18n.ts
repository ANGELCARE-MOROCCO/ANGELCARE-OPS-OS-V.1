'use client'
import {createContext,useContext} from 'react'
export type R7Locale='fr'|'en'|'ar'
export const R7Language=createContext<R7Locale>('fr')
const words:Record<string,[string,string]>={
 "Vue d’ensemble": [
  "Overview",
  "نظرة عامة"
 ],
 "Ressources": [
  "Resources",
  "الموارد"
 ],
 "Clients": [
  "Customers",
  "العملاء"
 ],
 "Contacts": [
  "Contacts",
  "جهات الاتصال"
 ],
 "Modèles": [
  "Templates",
  "القوالب"
 ],
 "Automatisations": [
  "Automations",
  "الأتمتة"
 ],
 "Campagnes": [
  "Campaigns",
  "الحملات"
 ],
 "Planification": [
  "Scheduling",
  "الجدولة"
 ],
 "Opérations live": [
  "Live operations",
  "العمليات المباشرة"
 ],
 "Correspondance": [
  "Correspondence",
  "المراسلات"
 ],
 "Intelligence": [
  "Intelligence",
  "التحليلات"
 ],
 "Santé du système": [
  "System health",
  "صحة النظام"
 ],
 "Chargement de la page…": [
  "Loading page…",
  "جارٍ تحميل الصفحة…"
 ],
 "Aucun enregistrement disponible.": [
  "No records available.",
  "لا توجد سجلات."
 ],
 "Actions": [
  "Actions",
  "الإجراءات"
 ],
 "CSV extrait": [
  "Export page CSV",
  "تصدير الصفحة CSV"
 ],
 "Fuseau de votre appareil · campagnes chargées": [
  "Device timezone · loaded campaigns",
  "المنطقة الزمنية للجهاز · الحملات المحمّلة"
 ],
 "Envoi non activé. Les brouillons restent enregistrables. Validation du transport et des capacités requise.": [
  "Sending is not enabled. Drafts can be saved. Transport and capacity verification required.",
  "الإرسال غير مفعّل. يمكن حفظ المسودات. يلزم التحقق من النقل والسعة."
 ],
 "Centre de communication · Automatisations · Campagnes · Opérations": [
  "Communication center · Automations · Campaigns · Operations",
  "مركز التواصل · الأتمتة · الحملات · العمليات"
 ],
 "Monde actif": [
  "Active world",
  "المنصة النشطة"
 ],
 "État réel à certifier": [
  "Live status to verify",
  "الحالة الفعلية تحتاج للتحقق"
 ],
 "Actualisation live": [
  "Live refresh",
  "تحديث مباشر"
 ],
 "Actualiser": [
  "Refresh",
  "تحديث"
 ],
 "Contacts importés": [
  "Imported contacts",
  "جهات الاتصال المستوردة"
 ],
 "Entrer dans l’espace": [
  "Open workspace",
  "فتح مساحة العمل"
 ],
 "Corbeille": [
  "Trash",
  "سلة المحذوفات"
 ],
 "Dossier": [
  "Folder",
  "مجلد"
 ],
 "Nom": [
  "Name",
  "الاسم"
 ],
 "Type": [
  "Type",
  "النوع"
 ],
 "Langue": [
  "Language",
  "اللغة"
 ],
 "Pays": [
  "Country",
  "الدولة"
 ],
 "Modification": [
  "Modified",
  "التعديل"
 ],
 "Dossier vide.": [
  "Empty folder.",
  "المجلد فارغ."
 ],
 "Restaurer": [
  "Restore",
  "استعادة"
 ],
 "Racine": [
  "Root",
  "الجذر"
 ],
 "Déplacer": [
  "Move",
  "نقل"
 ],
 "Dupliquer CSV": [
  "Duplicate CSV",
  "نسخ CSV"
 ],
 "Archiver": [
  "Archive",
  "أرشفة"
 ],
 "Effacer sélection": [
  "Clear selection",
  "إلغاء التحديد"
 ],
 "Déposer un CSV": [
  "Drop CSV",
  "إفلات CSV"
 ],
 "Non définie": [
  "Not specified",
  "غير محددة"
 ],
 "Pays ISO": [
  "ISO country",
  "رمز الدولة ISO"
 ],
 "Région": [
  "Region",
  "المنطقة"
 ],
 "Importer et réconcilier": [
  "Import and reconcile",
  "استيراد ومطابقة"
 ],
 "Renommer": [
  "Rename",
  "إعادة تسمية"
 ],
 "Enregistrer le nom": [
  "Save name",
  "حفظ الاسم"
 ],
 "Destination": [
  "Destination",
  "الوجهة"
 ],
 "Précédent": [
  "Previous",
  "السابق"
 ],
 "Suivant": [
  "Next",
  "التالي"
 ],
 "Page CSV": [
  "CSV page",
  "صفحة CSV"
 ],
 "Préférences de communication": [
  "Communication preferences",
  "تفضيلات التواصل"
 ],
 "Référence de preuve": [
  "Evidence reference",
  "مرجع الإثبات"
 ],
 "Consentement au suivi d’ouverture documenté": [
  "Documented permission for open tracking",
  "موافقة موثقة على تتبع الفتح"
 ],
 "Enregistrez uniquement une permission réelle et vérifiable. Un import ne constitue pas un consentement.": [
  "Record only genuine, verifiable permission. Importing is not consent.",
  "سجّل فقط الموافقة الحقيقية القابلة للتحقق. الاستيراد ليس موافقة."
 ],
 "Enregistrer opt-in": [
  "Record opt-in",
  "تسجيل الموافقة"
 ],
 "Enregistrer retrait": [
  "Record withdrawal",
  "تسجيل سحب الموافقة"
 ],
 "Sélectionnez un enregistrement.": [
  "Select a record.",
  "اختر سجلاً."
 ],
 "Aperçu avec données fictives · aucun envoi.": [
  "Preview with demo data · no sending.",
  "معاينة ببيانات تجريبية · دون إرسال."
 ],
 "Objet": [
  "Subject",
  "الموضوع"
 ],
 "Alternative texte": [
  "Plain-text alternative",
  "النص البديل"
 ],
 "Publier la version native": [
  "Publish native revision",
  "نشر النسخة الأصلية"
 ],
 "Choisissez un modèle natif.": [
  "Choose a native template.",
  "اختر قالباً أصلياً."
 ],
 "Nom du modèle": [
  "Template name",
  "اسم القالب"
 ],
 "Enregistrer une version": [
  "Save revision",
  "حفظ نسخة"
 ],
 "La version est immuable. Les modèles natifs transactionnels ne sont pas écrasés.": [
  "Revisions are immutable. Native transactional templates are not overwritten.",
  "النسخة ثابتة. لا يتم استبدال القوالب الأصلية للمعاملات."
 ],
 "Sélectionnez un événement.": [
  "Select an event.",
  "اختر حدثاً."
 ],
 "Les états déclarés ne constituent pas une preuve d’exécution en production.": [
  "Declared states do not prove live execution.",
  "الحالات المعلنة لا تثبت التنفيذ الفعلي."
 ],
 "Nom de campagne": [
  "Campaign name",
  "اسم الحملة"
 ],
 "Audience newsletter · abonnements natifs": [
  "Newsletter audience · native subscriptions",
  "جمهور النشرة · الاشتراكات الأصلية"
 ],
 "Liste CSV habituelle": [
  "Regular CSV list",
  "قائمة CSV عادية"
 ],
 "Audience · ressource CSV": [
  "Audience · CSV resource",
  "الجمهور · مورد CSV"
 ],
 "Sélectionner une liste": [
  "Select list",
  "اختر قائمة"
 ],
 "Version de modèle": [
  "Template revision",
  "نسخة القالب"
 ],
 "Sélectionner une version": [
  "Select revision",
  "اختر نسخة"
 ],
 "Récurrence": [
  "Recurrence",
  "التكرار"
 ],
 "Une seule fois": [
  "One time",
  "مرة واحدة"
 ],
 "Chaque jour (UTC)": [
  "Daily (UTC)",
  "يومياً (UTC)"
 ],
 "Chaque semaine (UTC)": [
  "Weekly (UTC)",
  "أسبوعياً (UTC)"
 ],
 "Planification (fuseau de votre appareil)": [
  "Schedule (device timezone)",
  "الجدولة (توقيت الجهاز)"
 ],
 "Nouveau brouillon": [
  "New draft",
  "مسودة جديدة"
 ],
 "Planifier et figer l’audience": [
  "Schedule and snapshot audience",
  "جدولة وتثبيت الجمهور"
 ],
 "Mettre en pause": [
  "Pause",
  "إيقاف مؤقت"
 ],
 "Reprendre": [
  "Resume",
  "استئناف"
 ],
 "Annuler la campagne": [
  "Cancel campaign",
  "إلغاء الحملة"
 ],
 "Nouvelle date": [
  "New date",
  "تاريخ جديد"
 ],
 "Replanifier": [
  "Reschedule",
  "إعادة الجدولة"
 ],
 "Pause": [
  "Pause",
  "إيقاف مؤقت"
 ],
 "Arrêter les occurrences futures": [
  "Stop future occurrences",
  "إيقاف التكرارات القادمة"
 ],
 "Relancer les rejets temporaires affichés": [
  "Retry displayed temporary rejections",
  "إعادة محاولة الرفض المؤقت المعروض"
 ],
 "Répondre": [
  "Reply",
  "رد"
 ],
 "Pièces jointes": [
  "Attachments",
  "المرفقات"
 ],
 "Envoyer la réponse": [
  "Send reply",
  "إرسال الرد"
 ],
 "Sélectionnez une correspondance.": [
  "Select a conversation.",
  "اختر مراسلة."
 ],
 "Les compteurs R7 représentent des requêtes d’ouverture observées, non des lectures humaines garanties. Les clics et le suivi natif historique restent à réconcilier.": [
  "R7 counts observed open requests, not guaranteed human reads. Historical and click tracking remain to be reconciled.",
  "تسجل عدادات R7 طلبات الفتح المرصودة، لا قراءات بشرية مؤكدة. لا يزال تتبع النقرات والسجل التاريخي بحاجة للمطابقة."
 ],
 "Ouvrir le dossier": [
  "Open dossier",
  "فتح الملف"
 ],
 "Taille de page": [
  "Page size",
  "حجم الصفحة"
 ],
 "Clients natifs": [
  "Native customers",
  "العملاء الأصليون"
 ],
 "Automatisations recensées": [
  "Registered automations",
  "الأتمتة المسجلة"
 ],
 "Journal natif": [
  "Native log",
  "السجل الأصلي"
 ],
 "Rechercher": [
  "Search",
  "بحث"
 ],
 "Rechercher dans les enregistrements…": [
  "Search records…",
  "البحث في السجلات…"
 ],
 "Opérations natives récentes": [
  "Recent native operations",
  "العمليات الأصلية الأخيرة"
 ],
 "Calendrier des campagnes": [
  "Campaign calendar",
  "تقويم الحملات"
 ],
 "Imports": [
  "Imports",
  "الاستيراد"
 ],
 "Répertoire des ressources": [
  "Resource directory",
  "دليل الموارد"
 ],
 "Nom du nouveau dossier": [
  "New folder name",
  "اسم المجلد الجديد"
 ],
 "Tout sélectionner": [
  "Select all",
  "تحديد الكل"
 ],
 "Détails": [
  "Details",
  "التفاصيل"
 ],
 "Destination du lot": [
  "Batch destination",
  "وجهة الدفعة"
 ],
 "Importer une liste CSV": [
  "Import CSV lists",
  "استيراد قوائم CSV"
 ],
 "Détails de la ressource": [
  "Resource details",
  "تفاصيل المورد"
 ],
 "Historique des imports": [
  "Import history",
  "سجل الاستيراد"
 ],
 "Dossier 360°": [
  "360° dossier",
  "ملف 360°"
 ],
 "Référence du consentement ou retrait": [
  "Consent or withdrawal reference",
  "مرجع الموافقة أو السحب"
 ],
 "Bibliothèque des modèles natifs": [
  "Native template library",
  "مكتبة القوالب الأصلية"
 ],
 "Aperçu du modèle": [
  "Template preview",
  "معاينة القالب"
 ],
 "Versions de campagnes · HTML / texte": [
  "Campaign revisions · HTML / text",
  "نسخ الحملات · HTML / نص"
 ],
 "Nouvelle version": [
  "New revision",
  "نسخة جديدة"
 ],
 "Registre des événements et modèles": [
  "Event and template registry",
  "سجل الأحداث والقوالب"
 ],
 "Autorité du scénario": [
  "Scenario authority",
  "مصدر السيناريو"
 ],
 "Studio de campagne": [
  "Campaign studio",
  "استوديو الحملات"
 ],
 "Campagnes enregistrées": [
  "Saved campaigns",
  "الحملات المحفوظة"
 ],
 "Calendrier de planification": [
  "Scheduling calendar",
  "تقويم الجدولة"
 ],
 "Exécutions futures": [
  "Future executions",
  "التنفيذات القادمة"
 ],
 "Séries récurrentes · UTC": [
  "Recurring series · UTC",
  "السلاسل المتكررة · UTC"
 ],
 "Journal natif des opérations": [
  "Native operations log",
  "سجل العمليات الأصلي"
 ],
 "File d’envoi des campagnes R7": [
  "R7 campaign delivery queue",
  "طابور إرسال حملات R7"
 ],
 "État des autorités": [
  "Authority status",
  "حالة المصادر"
 ],
 "Historique natif de correspondance": [
  "Native correspondence history",
  "سجل المراسلات الأصلي"
 ],
 "Conversation": [
  "Conversation",
  "المحادثة"
 ],
 "Intelligence de livraison · campagnes R7": [
  "Delivery intelligence · R7 campaigns",
  "تحليلات التسليم · حملات R7"
 ],
 "Santé du système · configuration": [
  "System health · configuration",
  "صحة النظام · الإعدادات"
 ],
 "Diagnostics du journal natif": [
  "Native log diagnostics",
  "تشخيص السجل الأصلي"
 ],
 "Gras": [
  "Bold",
  "عريض"
 ],
 "Italique": [
  "Italic",
  "مائل"
 ],
 "Titre": [
  "Heading",
  "عنوان"
 ],
 "Liste": [
  "List",
  "قائمة"
 ],
 "Lien HTTPS": [
  "HTTPS link",
  "رابط HTTPS"
 ],
 "Source HTML": [
  "HTML source",
  "مصدر HTML"
 ],
 "Aperçu": [
  "Preview",
  "معاينة"
 ],
 "Aperçu HTML": [
  "HTML preview",
  "معاينة HTML"
 ],
 "Import : structure, texte, liens HTTPS et images officielles. Styles et scripts externes non conservés.": [
  "Import: structure, text, HTTPS links and official images. External styles and scripts are not retained.",
  "الاستيراد: البنية والنص وروابط HTTPS والصور الرسمية. لا تُحفظ الأنماط والبرامج الخارجية."
 ],
 "Comptes natifs de la plateforme": [
  "Native platform accounts",
  "حسابات المنصة الأصلية"
 ],
 "Contacts importés · Segmentation": [
  "Imported contacts · Segmentation",
  "جهات الاتصال المستوردة · التقسيم"
 ],
 "Contenu du dossier": [
  "Folder contents",
  "محتويات المجلد"
 ],
 "En attente": [
  "Queued",
  "قيد الانتظار"
 ],
 "En cours": [
  "Processing",
  "قيد المعالجة"
 ],
 "Acceptés SMTP": [
  "SMTP accepted",
  "مقبول من SMTP"
 ],
 "Échecs": [
  "Failures",
  "الإخفاقات"
 ],
 "Indéterminés": [
  "Unknown",
  "غير محدد"
 ],
 "Ouvertures observées": [
  "Observed opens",
  "عمليات الفتح المرصودة"
 ],
 "Enregistrer le brouillon": [
  "Save draft",
  "حفظ المسودة"
 ],
 "Créer la série": [
  "Create series",
  "إنشاء سلسلة"
 ],
 "Récupération…": [
  "Recovering…",
  "جارٍ الاستعادة…"
 ],
 "Brouillon restauré": [
  "Draft restored",
  "تمت استعادة المسودة"
 ],
 "Brouillon prêt": [
  "Draft ready",
  "المسودة جاهزة"
 ],
 "Récupération indisponible": [
  "Recovery unavailable",
  "الاستعادة غير متاحة"
 ],
 "Sauvegarde automatique": [
  "Autosaving",
  "حفظ تلقائي"
 ],
 "Brouillon non sauvegardé": [
  "Draft not saved",
  "لم تُحفظ المسودة"
 ],
 "Brouillon sauvegardé": [
  "Draft saved",
  "تم حفظ المسودة"
 ],
 "Données non disponibles.": [
  "Data unavailable.",
  "البيانات غير متاحة."
 ],
 "Chargement des autorités natives…": [
  "Loading native authorities…",
  "جارٍ تحميل المصادر الأصلية…"
 ],
 "Page indisponible": [
  "Page unavailable",
  "الصفحة غير متاحة"
 ],
 "Autorité indisponible": [
  "Authority unavailable",
  "المصدر غير متاح"
 ],
 "Référence": [
  "Reference",
  "المرجع"
 ],
 "Client": [
  "Customer",
  "العميل"
 ],
 "Statut": [
  "Status",
  "الحالة"
 ],
 "Vérifié le": [
  "Verified at",
  "تم التحقق في"
 ],
 "Consentement": [
  "Consent",
  "الموافقة"
 ],
 "Événement": [
  "Event",
  "الحدث"
 ],
 "État": [
  "State",
  "الحالة"
 ],
 "Tentatives": [
  "Attempts",
  "المحاولات"
 ],
 "Diagnostic": [
  "Diagnostic",
  "التشخيص"
 ],
 "Date": [
  "Date",
  "التاريخ"
 ],
 "Modèle": [
  "Template",
  "القالب"
 ],
 "Code": [
  "Code",
  "الرمز"
 ],
 "Usage": [
  "Purpose",
  "الاستخدام"
 ],
 "Version": [
  "Version",
  "النسخة"
 ],
 "Règle": [
  "Rule",
  "القاعدة"
 ],
 "Déclencheur": [
  "Trigger",
  "المشغّل"
 ],
 "Exécutions": [
  "Executions",
  "التنفيذات"
 ],
 "Direction": [
  "Direction",
  "الاتجاه"
 ],
 "Livraison": [
  "Delivery",
  "التسليم"
 ],
 "Ouverture": [
  "Open",
  "الفتح"
 ],
 "Lun": [
  "Mon",
  "الاثنين"
 ],
 "Mar": [
  "Tue",
  "الثلاثاء"
 ],
 "Mer": [
  "Wed",
  "الأربعاء"
 ],
 "Jeu": [
  "Thu",
  "الخميس"
 ],
 "Ven": [
  "Fri",
  "الجمعة"
 ],
 "Sam": [
  "Sat",
  "السبت"
 ],
 "Dim": [
  "Sun",
  "الأحد"
 ],
 "À certifier": [
  "To verify",
  "للتحقق"
 ],
 "À raccorder": [
  "Not connected",
  "غير متصل"
 ],
 "Natif": [
  "Native",
  "أصلي"
 ],
 "Déclaré R2": [
  "Declared R2",
  "معلن R2"
 ],
 "HTML non valide ou élément non pris en charge.": [
  "Invalid HTML or unsupported element.",
  "HTML غير صالح أو عنصر غير مدعوم."
 ],
 "30 fichiers · 10 000 lignes par lot": [
  "30 files · 10,000 rows per batch",
  "30 ملفاً · 10,000 سطر لكل دفعة"
 ]
}
Object.assign(words,{'Commandes client':['Customer operations','عمليات العملاء']});
export function useR7Language(){const language=useContext(R7Language);const t=(s:string)=>language==='fr'?s:words[s]?.[language==='en'?0:1]||s;return {language,t,format:language==='ar'?'ar-MA':language==='en'?'en-GB':'fr-MA'}}
