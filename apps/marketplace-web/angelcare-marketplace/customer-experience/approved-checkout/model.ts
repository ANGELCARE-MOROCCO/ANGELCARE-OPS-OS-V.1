import type {CatalogLocale} from '../../catalog-discovery/types'
export type ContactForm={fullName:string;email:string;phone:string;city:string;address:string;postalCode:string;deliveryNotes:string;organizationName:string}
export type ContactField=keyof ContactForm
export const tr=(l:CatalogLocale,fr:string,en:string,ar:string)=>l==='fr'?fr:l==='ar'?ar:en
export function checkoutTitle(l:CatalogLocale,quoted:boolean){return quoted?tr(l,'Votre projet. Une demande structurée.','Your project. A clear request.','مشروعك. طلب واضح ومنظم.'):tr(l,'Votre sélection. Un parcours clair.','Your selection. A clear journey.','اختياراتك. مسار واضح.')}
export function contactFields(deliver:boolean,quoted:boolean):ContactField[]{return ['fullName','email','phone','city',...(deliver?['address','postalCode'] as ContactField[]:[]),...(quoted?['organizationName'] as ContactField[]:[])]}
export function fieldRequired(name:ContactField,deliver:boolean){return ['fullName','email','city'].includes(name)||deliver&&name==='address'}
export function fieldAutocomplete(name:ContactField){return ({fullName:'name',email:'email',phone:'tel',city:'address-level2',address:'street-address',postalCode:'postal-code',organizationName:'organization',deliveryNotes:'off'})[name]}
export function stepEditable(target:number,current:number,busy:boolean,complete:boolean,paid:boolean){return !busy&&!complete&&target<current&&(!paid||target>=4)}
export function stageHeading(stage:number,l:CatalogLocale){const rows=[
 ['Coordonnées','Contact details','بيانات التواصل'],['Vérification de la sélection','Selection verification','التحقق من الاختيارات'],['Accords et confidentialité','Agreements and privacy','الموافقات والخصوصية'],['Votre mode de paiement','Payment method','طريقة الدفع'],['Révision avant envoi','Review before submission','المراجعة قبل الإرسال'],['Référence et suivi','Reference and follow-up','المرجع والمتابعة'],
 ];return tr(l,...rows[stage] as [string,string,string])}
export function stagePreview(stage:number,l:CatalogLocale){const rows=[
 ['Vos coordonnées pour suivre cette sélection.','Your contact details for this selection.','بيانات التواصل لمتابعة اختياراتك.'],
 ['Prix et disponibilité revérifiés avant de poursuivre.','Prices and availability rechecked before continuing.','تُراجع الأسعار والتوفر قبل المتابعة.'],
 ['Conditions Marketplace · confidentialité · nature de votre demande.','Marketplace terms · privacy · scope of your request.','شروط السوق · الخصوصية · طبيعة طلبك.'],
 ['Moyens disponibles pour votre sélection · AC Wallet si éligible.','Available methods for your selection · AC Wallet when eligible.','الوسائل المتاحة لاختياراتك · محفظة AC عند الأهلية.'],
 ['Un dernier regard avant « Transmettre ma demande ».','One last look before submitting your request.','مراجعة أخيرة قبل إرسال الطلب.'],
 ['Après enregistrement : référence de demande et validation AngelCare.','After registration: request reference and AngelCare validation.','بعد التسجيل: مرجع الطلب والتحقق من أنجلكير.'],
 ];return tr(l,...rows[stage] as [string,string,string])}
export function paymentLabel(method:string,l:CatalogLocale){const labels:Record<string,[string,string,string]>={card:['Carte','Card','البطاقة'],paypal:['PayPal','PayPal','PayPal'],bank_transfer:['Virement bancaire','Bank transfer','التحويل البنكي'],ac_wallet:['AC Wallet','AC Wallet','محفظة AC'],cash_on_delivery:['Espèces à la livraison','Cash on delivery','نقداً عند التسليم'],cash:['Espèces','Cash','نقداً']};return labels[method]?tr(l,...labels[method]):tr(l,'Moyen sélectionné','Selected method','الوسيلة المختارة')}
