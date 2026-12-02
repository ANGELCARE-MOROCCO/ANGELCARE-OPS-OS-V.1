import type { FooterLocale } from './types'
type Tri=readonly [string,string,string]
export const CORPORATE_SIGNATURE='ONE WORLD. EVERY CHILD. EVERY POSSIBILITY.'
export const FOOTER_BRAND_ASSETS={angelcare:'/brand/angelcare-pearl-rim-colour-r1.png',kidflix:'/kidflix/kidflix-official-optimized.webp',jobkix:'/jobkix/brand/jobkix-logo-color.png',sanila:'/sanila/sanila-operating-system-logo.png'} as const
export const FOOTER_SOCIALS=[
 {key:'youtube',label:'YouTube',href:'https://youtube.com/@angelcareofficial6086?si=KiQk0-GcS2eeGZCv'},
 {key:'instagram',label:'Instagram',href:'https://www.instagram.com/angelcarel.morocco?hvrq=dXd0YzlhdHlveGwy'},
 {key:'facebook',label:'Facebook',href:'https://www.facebook.com/share/1CTt13CZ44/?mibextid=wwXIfr'},
 {key:'linkedin',label:'LinkedIn',href:'https://www.linkedin.com/company/angelcarehub'},
] as const
export const FOOTER_CONTACTS=[
 {key:'support',email:'supports@angelcarehub.ma',label:['Support client','Customer support','دعم العملاء']},
 {key:'operations',email:'ops@angelcarehub.ma',label:['Opérations','Operations','العمليات']},
 {key:'human-resources',email:'rh@angelcarehub.ma',label:['Ressources humaines','Human resources','الموارد البشرية']},
 {key:'commercial',email:'commercial@angelcarehub.ma',label:['Direction commerciale','Commercial team','الفريق التجاري']},
 {key:'academy',email:'academy@angelcarehub.ma',label:['Academy','Academy','الأكاديمية']},
 {key:'montessori',email:'montessori@angelcarehub.ma',label:['Montessori','Montessori','مونتيسوري']},
 {key:'flashcards',email:'flashcartes@angelcarehub.ma',label:['Flashcards','Flashcards','البطاقات التعليمية']},
 {key:'it-support',email:'it.support@angelcarehub.ma',label:['Support informatique','IT support','الدعم التقني']},
 {key:'home-service',email:'homeservice@angelcarehub.ma',label:['Services à domicile','Home services','الخدمات المنزلية']},
 {key:'events',email:'events@angelcarehub.ma',label:['Événements','Events','الفعاليات']},
 {key:'excursions',email:'excursions@angelcarehub.ma',label:['Excursions','Excursions','الرحلات']},
 {key:'b2b',email:'b2b@angelcarehub.ma',label:['Solutions B2B','B2B solutions','حلول الأعمال']},
] as const
export function text(v:Tri,l:FooterLocale){return v[l==='ar'?2:l==='en'?1:0]}
export function utcCopyrightYear(now:Date=new Date()){return now.getUTCFullYear()}
type Entry={key:string;route:string;label:Tri;icon:string}
const link=(key:string,route:string,label:Tri,icon:string):Entry=>({key,route,label,icon})
// All paths are existing route contracts; search shortcuts use the native q/kind query.
export const FOOTER_GROUPS=[
 {key:'marketplace',title:['Marketplace','Marketplace','السوق'] as Tri,icon:'grid',links:[
 link('offers','marketplace',['Toutes les offres','All offers','جميع العروض'],'cart'),
 link('search','marketplace/search',['Rechercher','Search','البحث'],'search'),
 link('products','marketplace/search?kind=product',['Produits & équipements','Products & equipment','المنتجات والمعدات'],'package'),
 link('services','marketplace/search?kind=service',['Services','Services','الخدمات'],'heart'),
 link('basket','basket',['Mon panier','My basket','سلتي'],'cart'),
 link('account','account',['Mon ANGELCARE','My ANGELCARE','حسابي في أنجل كير'],'user'),
 ]},
 {key:'families',title:['Familles','Families','العائلات'] as Tri,icon:'home',links:[
 link('family','families',['Univers familles','Family services','خدمات العائلات'],'users'),
 link('home','home-services',['Services à domicile','Home services','الخدمات المنزلية'],'home'),
 link('childcare','marketplace/search?q='+encodeURIComponent('garde'),['Garde d’enfants','Childcare','رعاية الأطفال'],'baby'),
 link('recurring','marketplace/search?q=garde%20récurrente',['Garde récurrente','Recurring childcare','رعاية الأطفال المنتظمة'],'clock'),
 link('babysitting','marketplace/search?q=babysitting',['Babysitting','Babysitting','مجالسة الأطفال'],'clock'),
 link('school-support','marketplace/search?q=soutien%20scolaire',['Soutien scolaire','School support','الدعم المدرسي'],'book'),
 link('mother-baby','health-partners/mother-baby-care',['Mère & bébé','Mother & baby care','رعاية الأم والطفل'],'heart'),
 link('diagnostic','family/diagnostic',['Diagnostic famille','Family assessment','تقييم احتياجات الأسرة'],'clipboard'),
 ]},
 {key:'solutions',title:['Solutions Pro','Professional solutions','حلول مهنية'] as Tri,icon:'building',links:[
 link('establishments','establishments',['Établissements','Establishments','المؤسسات'],'building'),
 link('hospitality','hospitality',['Hospitality','Hospitality','الضيافة'],'bed'),
 link('corporates','corporates',['Entreprises','Corporate','الشركات'],'briefcase'),
 link('health','health-partners',['Partenaires santé','Health Partners','شركاء الصحة'],'heart'),
 link('partner','partner-os',['Partner OS','Partner OS','Partner OS'],'network'),
 link('quality','quality-check',['Quality Check 360','Quality Check 360','Quality Check 360'],'shield'),
 ]},
 {key:'education',title:['Éducation & talents','Education & talent','التعليم والمواهب'] as Tri,icon:'graduation',links:[
 link('academy','academy',['Academy','Academy','الأكاديمية'],'graduation'),
 link('programs','academy/programs',['Programmes & formations','Programmes & training','البرامج والتكوين'],'book'),
 link('development','development',['Développement & éveil','Child development','تنمية الطفل'],'sparkles'),
 link('montessori','marketplace/search?q=Montessori',['Montessori','Montessori','مونتيسوري'],'layers'),
 link('flashcards','marketplace/search?q=flashcards',['Flashcards','Flashcards','البطاقات التعليمية'],'cards'),
 link('kits','kits',['Kits & supports','Kits & resources','المجموعات والوسائل'],'package'),
 ]},
 {key:'assistance',title:['Qualité & assistance','Quality & support','الجودة والدعم'] as Tri,icon:'headset',links:[
 link('contact','contact',['Nous contacter','Contact us','اتصل بنا'],'mail'),
 link('support','account/support',['Support client','Customer support','دعم العملاء'],'headset'),
 link('trust','trust',['Confiance','Trust','الثقة'],'shield'),
 link('safety','trust/safety',['Sécurité','Safety','السلامة'],'lock'),
 link('complaints','trust/complaints',['Réclamations','Complaints','الشكاوى'],'clipboard'),
 link('professionals','professionals',['Professionnels','Professionals','المهنيون'],'briefcase'),
 ]},
] as const
// Localize search terms; never send French-only terms in Arabic or English.
const searchTerms:Record<string,Tri>={recurring:['garde récurrente','recurring childcare','رعاية الأطفال المنتظمة'],'school-support':['soutien scolaire','school support','الدعم المدرسي'],childcare:['garde','childcare','رعاية الأطفال'],babysitting:['babysitting','babysitting','مجالسة الأطفال'],montessori:['Montessori','Montessori','مونتيسوري'],flashcards:['flashcards','flashcards','بطاقات تعليمية']}
export function footerHref(entry:Entry,locale:FooterLocale){const query=searchTerms[entry.key];return '/angelcare-marketplace/'+locale+'/'+(query?'marketplace/search?q='+encodeURIComponent(text(query,locale)):entry.route)}
export const FOOTER_LEGAL=[
 link('privacy','legal/privacy',['Confidentialité','Privacy','الخصوصية'],'lock'),
 link('cookies','legal/cookies',['Cookies','Cookies','ملفات الارتباط'],'shield'),
 link('terms','legal/terms',['Conditions d’utilisation','Terms of use','شروط الاستخدام'],'clipboard'),
 link('contact','contact',['Contact','Contact','اتصل بنا'],'mail'),
] as const
export const FOOTER_PLATFORMS=[
 {key:'kidflix',name:'KidFlix',description:['Ressources éducatives et ludiques.','Educational and play resources.','موارد تعليمية وترفيهية.'] as Tri,logo:FOOTER_BRAND_ASSETS.kidflix,width:1349,height:518},
 {key:'jobkix',name:'JobKix',description:['Emploi, talents et carrières.','Jobs, talent and careers.','الوظائف والمواهب والمسارات المهنية.'] as Tri,logo:FOOTER_BRAND_ASSETS.jobkix,width:1349,height:518},
 {key:'sanila',name:'Sanila Operating System',description:['Gestion des établissements.','School operating system.','نظام إدارة المؤسسات التعليمية.'] as Tri,logo:FOOTER_BRAND_ASSETS.sanila,width:188,height:66},
] as const
// Sanila's native public shell owns a French canonical root; never invent /sanila/{locale} routes.
export function footerPlatformHref(key:typeof FOOTER_PLATFORMS[number]['key'],locale:FooterLocale){return key==='sanila'?'/angelcare-marketplace/fr/sanila':'/'+key+'/'+locale}
export const FOOTER_COPY={
 fr:{ecosystem:'Notre écosystème',directories:'Navigation complémentaire',contacts:'Contacts professionnels',legal:'Informations légales',socials:'Réseaux sociaux',language:'Langue',rights:'Tous droits réservés.',home:'Accueil ANGELCARE',back:'Retour en haut'},
 en:{ecosystem:'Our ecosystem',directories:'Additional navigation',contacts:'Professional contacts',legal:'Legal information',socials:'Social media',language:'Language',rights:'All rights reserved.',home:'ANGELCARE home',back:'Back to top'},
 ar:{ecosystem:'منظومتنا',directories:'روابط إضافية',contacts:'جهات الاتصال المهنية',legal:'المعلومات القانونية',socials:'شبكات التواصل الاجتماعي',language:'اللغة',rights:'جميع الحقوق محفوظة.',home:'الصفحة الرئيسية لأنجل كير',back:'العودة إلى الأعلى'},
} as const
