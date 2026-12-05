import { w, type Words } from "../storefront-immersive/content";
import type { ApprovedKey } from "./model";
export function questions(
  key: ApprovedKey,
): Array<{ question: Words; answer: Words }> {
  const commerce = ["development", "kits", "academy"].includes(key),
    partner = key === "partner-os";
  return [
    {
      question: w(
        "À qui s’adresse cet univers ?",
        "Who is this world for?",
        "لمن يتوجه هذا العالم؟",
      ),
      answer:
        key === "corporates"
          ? w(
              "Aux entreprises qui souhaitent étudier un programme famille pour leurs équipes. Le périmètre est défini selon la population, les sites et les objectifs.",
              "For employers exploring a family programme for their people. Population, sites and goals shape the scope.",
              "للمؤسسات الراغبة في دراسة برنامج أسري لفرقها. يحدد عدد المستفيدين والمواقع والأهداف النطاق.",
            )
          : key === "professionals"
            ? w(
                "Aux professionnels et aux personnes qui préparent leur parcours dans les métiers de l’enfance et de la famille. Les conditions d’accès dépendent de chaque formation.",
                "For professionals and people preparing a pathway in child and family professions. Entry terms depend on each course.",
                "للمهنيين ولمن يحضّرون مسارهم في مهن الطفولة والأسرة. شروط الولوج حسب كل تكوين.",
              )
            : w(
                "Les entrées par contexte vous aident à préciser votre besoin, en famille ou en structure. Vérifiez ensuite le public et les conditions du parcours choisi.",
                "Use the context gateways to clarify family or organisational needs, then check the audience and terms of your chosen pathway.",
                "تساعدكم المداخل حسب السياق على تحديد الاحتياجات الأسرية أو المؤسسية. راجعوا بعدها الفئة المستهدفة وشروط المسار.",
              ),
    },
    {
      question: w(
        "Où consulter les tarifs et les modalités ?",
        "Where can I check prices and terms?",
        "أين أراجع الأسعار والشروط؟",
      ),
      answer: partner
        ? w(
            "Chaque plan présente son périmètre et son tarif lorsqu’il est renseigné. Si le tarif reste à préciser, demandez une démonstration pour préparer votre échange.",
            "Each plan presents its scope and price when available. If the price is to be confirmed, request a demonstration to prepare the conversation.",
            "تعرض كل خطة نطاقها وسعرها عند توفره. إذا كان السعر رهن التحديد، اطلبوا عرضاً لتحضير النقاش.",
          )
        : commerce
          ? w(
              "Ouvrez la fiche de l’offre pour consulter le tarif, le contenu, les langues, les conditions et les disponibilités renseignées.",
              "Open an offer to check its price, contents, languages, terms and availability.",
              "افتحوا العرض لمراجعة السعر والمحتوى واللغات والشروط والتوفر.",
            )
          : w(
              "Les fiches et le premier échange précisent le périmètre et les modalités. Un devis dépend des besoins, des sites et des prestations retenues.",
              "Offer details and the first conversation clarify scope and terms. Quotes depend on needs, sites and selected services.",
              "توضح صفحات العروض والتواصل الأول النطاق والشروط. يعتمد عرض السعر على الاحتياجات والمواقع والخدمات المختارة.",
            ),
    },
    {
      question: w(
        "Que préparer pour le premier échange ?",
        "What should I prepare for the first conversation?",
        "ماذا أحضّر للتواصل الأول؟",
      ),
      answer: w(
        "Votre contexte, vos objectifs, les publics concernés et votre horizon souhaité. Les choix effectués sur cette page peuvent accompagner votre demande ; ne partagez pas de données sensibles.",
        "Prepare your context, goals, audience and preferred timeframe. Page selections can accompany your request; do not share sensitive data.",
        "حضّروا السياق والأهداف والفئات المعنية والأجل المطلوب. يمكن إرفاق اختيارات الصفحة بالطلب؛ لا تشاركوا بيانات حساسة.",
      ),
    },
    {
      question: partner
        ? w(
            "L’activation est-elle immédiate ?",
            "Is activation immediate?",
            "هل التفعيل فوري؟",
          )
        : key === "quality-check"
          ? w(
              "S’agit-il d’une certification ?",
              "Is this a certification?",
              "هل يتعلق الأمر باعتماد؟",
            )
          : key === "health-partners"
            ? w(
                "Cet accompagnement comprend-il des soins ?",
                "Does this support include medical care?",
                "هل تشمل المرافقة رعاية طبية؟",
              )
            : key === "professionals" || key === "academy"
              ? w(
                  "Le parcours garantit-il une mission ?",
                  "Does the pathway guarantee an assignment?",
                  "هل يضمن المسار مهمة؟",
                )
              : w(
                  "Comment choisir le bon périmètre ?",
                  "How do I choose the right scope?",
                  "كيف أختار النطاق المناسب؟",
                ),
      answer: partner
        ? w(
            "La demande prépare une démonstration. Le plan, les modules, les accès et les conditions de mise en service sont convenus avant activation.",
            "A request prepares a demonstration. Plan, modules, access and setup terms are agreed before activation.",
            "يحضّر الطلب لعرض توضيحي. يتم الاتفاق على الخطة والوحدات والولوج وشروط التشغيل قبل التفعيل.",
          )
        : key === "quality-check"
          ? w(
              "La démarche aide à examiner les pratiques dans un périmètre convenu. Elle ne constitue ni certification, ni contrôle réglementaire, ni score officiel.",
              "The approach reviews practice within an agreed scope. It is not certification, regulatory inspection or an official score.",
              "تساعد المقاربة على مراجعة الممارسات ضمن نطاق متفق عليه. ولا تشكل اعتماداً أو مراقبة تنظيمية أو درجة رسمية.",
            )
          : key === "health-partners"
            ? w(
                "Non. L’accompagnement est strictement non médical et ne remplace pas les professionnels de santé autorisés.",
                "No. Support is strictly non-medical and does not replace authorised health professionals.",
                "لا. المرافقة غير طبية حصراً ولا تعوض المهنيين الصحيين المرخصين.",
              )
            : key === "professionals" || key === "academy"
              ? w(
                  "Aucune mission ni embauche n’est garantie. Les objectifs, prérequis et validations sont précisés dans chaque programme.",
                  "No assignment or employment is guaranteed. Each programme sets its goals, prerequisites and assessment terms.",
                  "لا تُضمن أي مهمة أو توظيف. يحدد كل برنامج أهدافه ومتطلباته وشروط التقييم.",
                )
              : w(
                  "Partez de votre objectif et du contexte d’utilisation. Consultez les informations de la fiche ou décrivez votre besoin pour préparer un échange adapté.",
                  "Start with your goal and intended use. Check offer details or describe your needs to prepare a relevant conversation.",
                  "ابدؤوا بالهدف وسياق الاستخدام. راجعوا تفاصيل العرض أو صفوا احتياجاتكم لتحضير تواصل مناسب.",
                ),
    },
    {
      question: w(
        "Comment poursuivre après cette page ?",
        "How do I continue from this page?",
        "كيف أتابع بعد هذه الصفحة؟",
      ),
      answer:
        key === "kits"
          ? w(
              "Ouvrez les produits qui vous intéressent pour vérifier leurs caractéristiques et utiliser leur parcours d’achat. Le panier regroupe vos choix.",
              "Open products to review their features and use the purchase journey. Your basket brings your choices together.",
              "افتحوا المنتجات لمراجعة خصائصها واتباع مسار الشراء. تجمع السلة اختياراتكم.",
            )
          : key === "development"
            ? w(
                "Ouvrez une offre pour explorer ses modalités, ou utilisez la demande famille. Vous pouvez copier votre préparation pour la reprendre dans cette demande.",
                "Open an offer to review its terms, or use the family request. Copy your preparation to include it in that request.",
                "افتحوا العرض لمراجعة شروطه أو استخدموا طلب الأسرة. يمكن نسخ التحضير لإدراجه في الطلب.",
              )
            : w(
                "Explorez les fiches ou préparez votre besoin dans le formulaire. Une confirmation n’apparaît qu’après réception effective de la demande.",
                "Explore offer details or prepare your needs in the form. Confirmation appears only after the request has been received.",
                "استكشفوا تفاصيل العروض أو حضّروا الاحتياجات في النموذج. يظهر التأكيد بعد استلام الطلب فعلياً.",
              ),
    },
  ];
}
