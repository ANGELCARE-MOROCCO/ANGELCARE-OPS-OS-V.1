'use client'
import type {Ref} from 'react'
import Link from '@/angelcare-marketplace/navigation-care-orbit/CareOrbitLink'
import {ArrowLeft,ArrowRight,Contact,Info,Truck,UserRound} from 'lucide-react'
import type {CatalogLocale} from '../../catalog-discovery/types'
import type {CustomerAddress} from '../../customer-commerce/types'
import {commerceCopy} from '../copy'
import {contactFields,fieldAutocomplete,fieldRequired,tr,type ContactField,type ContactForm} from './model'
import s from './approved-checkout.module.css'
export function ContactPanel({locale,deliver,quoted,form,set,busy,addresses,selectedAddress,onAddress,onSubmit,basketHref,heading,customerState}:{locale:CatalogLocale;deliver:boolean;quoted:boolean;form:ContactForm;set:(name:ContactField,value:string)=>void;busy:boolean;addresses:CustomerAddress[];selectedAddress:string;onAddress:(id:string)=>void;onSubmit:()=>void;basketHref:string;heading:Ref<HTMLHeadingElement>;customerState:'guest'|'member'|null}){
 const t=commerceCopy[locale],labels={fullName:t.name,email:t.email,phone:t.phone,city:t.city,address:t.address,postalCode:t.postal,organizationName:t.organisation,deliveryNotes:t.notes}
 const field=(name:ContactField)=><label key={name} className={`${s.field} ${name==='address'?s.fullField:''}`}><span>{labels[name]}{fieldRequired(name,deliver)?<b aria-hidden="true"> *</b>:null}</span><input name={name} aria-label={labels[name]} type={name==='email'?'email':name==='phone'?'tel':'text'} autoComplete={fieldAutocomplete(name)} required={fieldRequired(name,deliver)} value={form[name]} onChange={event=>set(name,event.target.value)} maxLength={name==='address'?400:200} placeholder={name==='address'?tr(locale,'Rue, immeuble, appartement…','Street, building, apartment…','الشارع، المبنى، الشقة…'):labels[name]}/></label>
 return <section className={s.contactPanel} data-checkout-contact>
 <header className={s.contactHeading}><Contact/><div><span className={s.eyebrow}>01 · {t.stages[0]}</span><h2 ref={heading} tabIndex={-1}>{tr(locale,'À qui et où adresser votre sélection ?','Who is this selection for, and where?','لمن وأين نوجّه اختياراتك؟')}</h2></div></header>
 <div className={s.guest}><span><UserRound/>{customerState==='member'?tr(locale,'Mon ANGELCARE','My ANGELCARE','حساب أنجلكير'):customerState==='guest'?tr(locale,'Invité','Guest','ضيف'):tr(locale,'Vos coordonnées','Your details','بياناتك')}</span><p>{customerState==='member'?tr(locale,'Retrouvez vos coordonnées et vos adresses enregistrées.','Use your saved contact details and addresses.','استخدم بيانات التواصل والعناوين المحفوظة.'):tr(locale,'Vous pouvez avancer sans créer de compte.','You can continue without creating an account.','يمكنك المتابعة دون إنشاء حساب.')}</p></div>
 <form onSubmit={event=>{event.preventDefault();onSubmit()}}><fieldset disabled={busy}>
 <div className={s.formGrid}>{contactFields(false,quoted).map(field)}</div>
 {deliver?<div className={s.delivery}><h3><Truck/>{tr(locale,'Adresse pour votre produit physique','Address for your physical product','عنوان توصيل المنتج المادي')}</h3>{addresses.length?<label className={s.field}><span>{tr(locale,'Choisir une adresse enregistrée','Choose a saved address','اختيار عنوان محفوظ')}</span><select value={selectedAddress} onChange={event=>onAddress(event.target.value)}><option value="">{tr(locale,'Saisir une adresse','Enter an address','إدخال عنوان')}</option>{addresses.map(address=><option key={address.id} value={address.id}>{address.label||address.city} · {address.address_line}</option>)}</select></label>:null}<div className={s.formGrid}>{(['address','postalCode'] as ContactField[]).map(field)}</div></div>:null}
 <label className={`${s.field} ${s.notes}`}><span>{t.notes}</span><textarea name="deliveryNotes" aria-label={t.notes} rows={2} maxLength={2000} value={form.deliveryNotes} onChange={event=>set('deliveryNotes',event.target.value)} placeholder={tr(locale,'Informations complémentaires (facultatif)','Additional details (optional)','معلومات إضافية (اختياري)')}/></label>
 <div className={s.formHint}><span><Info/>{t.privacyHint}</span><small><b>*</b> {tr(locale,'Champs obligatoires','Required fields','الحقول المطلوبة')}</small></div>
 <div className={s.actions}><Link className={s.secondary} href={basketHref}><ArrowLeft/>{tr(locale,'Retour au panier','Back to basket','العودة إلى السلة')}</Link><button className={s.primary} type="submit">{busy?'…':tr(locale,'Continuer vers la vérification','Continue to verification','المتابعة إلى التحقق')}<ArrowRight/></button></div>
 </fieldset></form></section>
}
