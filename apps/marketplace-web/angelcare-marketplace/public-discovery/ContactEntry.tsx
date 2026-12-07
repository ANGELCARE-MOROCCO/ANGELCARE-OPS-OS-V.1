import {ContactCentre} from './ContactCentre'
import {FOOTER_CONTACTS,text} from '../footer-studio/corporate-footer'
import {FALLBACK_CONTACT_DESKS} from '../footer-studio/fallback'
import type {PublicPageExperience} from '../public-universe/types'
import type {Locale} from './content'
import type {ContactDesk} from './data'

// Match the code-owned corporate footer; the departmental registry additionally
// defines the Partnerships mailbox. No changes to either shared footer or header.
export async function ContactEntry({locale}:{experience:PublicPageExperience;locale:Locale}){
 const canonical=new Map<string,string>(FOOTER_CONTACTS.map(d=>[d.key,d.email]))
 const desks:ContactDesk[]=FALLBACK_CONTACT_DESKS.map(d=>{
   const footer=FOOTER_CONTACTS.find(c=>c.key===d.desk_key)
   return {key:d.desk_key,label:footer?text(footer.label,locale):d.label[locale],description:d.description[locale],email:canonical.get(d.desk_key)||d.email,phone:null}
 })
 return <ContactCentre locale={locale} desks={desks} channelsState="ready"/>
}
