import {BATCH2_DATA} from '../../sanila-public/enterprise/batch2-data'
import {SOLUTIONS} from '../../sanila-public/enterprise/design'
import {CUSTOMER_ACCESS} from '../../sanila-public/content'
import type {Descriptor} from './model'
export type Slot=Descriptor & {art?:{kind:'home'|'documents'|'category';index:number;sheet?:string;rows?:number}}
const roles=['accueil','produit','fonctionnalites','pedagogie','securite','mise-en-service','connexion']
const solutions=['accueil','fonctionnalites','admissions','demonstration']
const batch3=['securite','mise-en-service','tarifs','ressources','faq','demonstration','contact','creer-mon-etablissement','connexion']
export const pageKey=(slug:string)=>slug.replaceAll('/','--')
export const routeSlug=(page:string)=>page.replaceAll('--','/')
export const PAGES=[...new Set([...roles,...solutions,...Object.keys(BATCH2_DATA).map(pageKey),...batch3])]
export const photo=(name:string)=>'/sanila-enterprise/r1/'+name+'.webp'
export const title=(page:string)=>page==='accueil'?'Accueil':routeSlug(page)
export const path=(_locale:string,suffix:string)=>'/angelcare-marketplace/fr/sanila'+(suffix?'/'+routeSlug(suffix.replace(/^\/explore\//,'')):'')
export function pageSlots(page:string):Slot[]{
 const out:Slot[]=[];const add=(id:string,section:string,label:string,source:string,sequence=true)=>out.push({id:page+'.'+id,section,label,source,sequence,owner:'editable'})
 const slug=routeSlug(page),d=BATCH2_DATA[slug as keyof typeof BATCH2_DATA]
 if(d){add('opening.hero','Hero','Photographie de fond',photo(d.asset));add('confidence.photo','Confiance','Photographie commerciale',photo(d.asset))}
 if(batch3.includes(page))add('opening.hero','Hero','Photographie de fond',photo(page==='creer-mon-etablissement'?'nursery':page==='mise-en-service'?'group':'school'))
 const roleIndices=d?d.roles:roles.includes(page)?CUSTOMER_ACCESS.map((_,i)=>i):[]
 for(const i of roleIndices){const r=CUSTOMER_ACCESS[i];if(r){add('roles.'+r.key,'Espaces utilisateurs',r.title,photo('roles'),false);out[out.length-1].art={kind:'home',index:i,rows:2}}}
 if(solutions.includes(page)||slug.startsWith('solutions'))for(const [,label,,,asset] of SOLUTIONS)add('solutions.'+asset,'Solutions',label,photo(asset))
 if(page==='tarifs')for(const [,label,,,asset] of SOLUTIONS)add('pricing.'+asset,'Tarifs',label,photo(asset))
 if(page==='contact')add('contact.photo','Contact','Équipe et accompagnement',photo('group'))
 return out
}

export function resolveSlot(page:string,id:string){return pageSlots(page).find(s=>s.id===id)}
