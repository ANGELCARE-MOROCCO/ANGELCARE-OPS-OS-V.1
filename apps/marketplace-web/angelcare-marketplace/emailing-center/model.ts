export const WORLDS = [
 {id:'angelcare',label:'AngelCare Marketplace',description:'Commerce · Care · Cycle client',logo:'/brand/angelcare-pearl-rim-colour-r1.webp',locale:'fr'},
 {id:'kidflix',label:'KidFlix',description:'Éducation · Contenus · Audience',logo:'/kidflix/kidflix-official-optimized.webp',locale:'fr'},
 {id:'sanila',label:'SANILA',description:'Institutionnel · B2B · Correspondance',logo:'/brand/sanila-official-logo.png',locale:'fr'},
 {id:'jobkix',label:'JobKix Operations',description:'Recrutement · Employeurs · Candidats',logo:'/jobkix/brand/jobkix-logo-color.png',locale:'en'}
] as const
export type World = typeof WORLDS[number]['id']
export const TABS=['Vue d’ensemble','Ressources','Clients','Contacts','Modèles','Automatisations','Campagnes','Planification','Opérations live','Correspondance','Intelligence','Santé du système','Commandes client'] as const
export type Row = Record<string, string|number|null>
export type Panel = {rows:Row[];total:number|null;error:string|null}
export type Resource = {id:string;parent_id:string|null;kind:'folder'|'csv';name:string;locale:string|null;country:string|null;region:string|null;archived_at:string|null;updated_at:string}
export type Snapshot = {world:World;resources:Resource[];resourceTotal:number;contacts:Panel;customers:Panel;templates:Panel;automations:Panel;operations:Panel;correspondence:Panel;health:Row[];imports:Panel;campaignTemplates:Panel;campaigns:Panel;newsletterHomes:{home_id:string;locale:string;subscribers:number}[];series:Panel;deliveries:Panel;statistics:Record<string,number|string|null>|null;campaignEnabled:boolean;counts:Record<string,number|null>}
export function isWorld(value:unknown):value is World{return WORLDS.some(w=>w.id===value)}
// Only email column is required. Do not infer locale from email syntax.
export function readEmailCsv(text:string):string[]{
 const input=text.replace(/^\uFEFF/,'')
 const header=input.split(/\r?\n/,1)[0]||''
 const delimiter=header.includes(';')?';':header.includes('\t')?'\t':','
 const records:string[][]=[];let row:string[]=[],field='',quoted=false
 for(let i=0;i<input.length;i++){const c=input[i]
  if(c==='"'){if(quoted&&input[i+1]==='"'){field+='"';i++}else if(quoted||!field)quoted=!quoted;else throw Error('CSV invalide')}
  else if(!quoted&&c===delimiter){row.push(field);field=''}
  else if(!quoted&&(c==='\n'||c==='\r')){if(c==='\r'&&input[i+1]==='\n')i++;row.push(field);if(row.some(v=>v.trim()))records.push(row);row=[];field=''}
  else field+=c
 }
 if(quoted)throw Error('Guillemets CSV non fermés')
 row.push(field);if(row.some(v=>v.trim()))records.push(row)
 if(!records.length)throw Error('Fichier vide')
 const index=records[0].findIndex(v=>['email','e-mail','courriel','adresse email','adresse e-mail'].includes(v.trim().toLowerCase()))
 if(index<0&&records[0].length!==1)throw Error('Colonne email introuvable')
 const list=(index>=0?records.slice(1):records).map(r=>(r[index>=0?index:0]||'').trim())
 if(!list.length||list.length>10000)throw Error('1 à 10 000 lignes par import')
 return list
}
