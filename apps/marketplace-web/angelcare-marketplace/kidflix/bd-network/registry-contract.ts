export const kinds=["documents","printables","stories","learning","video","audio","visual-cards","presentations","assessments","activities","tools","planners","forms","community","commerce","bundles"] as const;
export const categoryLabels={"documents":"Documents","printables":"Imprimables","stories":"Histoires","learning":"Parcours","video":"Vidéos","audio":"Audio","visual-cards":"Cartes visuelles","presentations":"Présentations","assessments":"Évaluations","activities":"Activités","tools":"Outils","planners":"Planificateurs","forms":"Formulaires","community":"Communauté","commerce":"Ressources commerciales","bundles":"Collections"} as const;
export type BDKind=typeof kinds[number];
export type BDKey={kind:BDKind;id:string};
export type BDRow={kind:BDKind;entity_id:string;title:string;category:string;seller:string;locales:string[];reference:string|null};
export type BDValue=BDKey&{reference:string};
export const referenceValid=(v:string)=>/^[0-9]{0,64}$/.test(v);
export const keyOf=(r:BDRow)=>r.kind+":"+r.entity_id;
export function lookupKeys(kind:BDKind,id?:string|null){return id&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)?[kind+":"+id.toLowerCase()]:[];}
export function encodeCSV(rows:{title:string;reference:string}[]){const quote=(s:string)=>'"'+s.replaceAll('"','""')+'"';return "\uFEFFtitle,reference\r\n"+rows.map(r=>quote(r.title)+","+quote(r.reference)).join("\r\n")+"\r\n";}
export function parseCSV(source:string){
 const raw=source.replace(/^\uFEFF/,"");const delimiter=raw.split(/\r?\n/,1)[0].includes(";")?";":",";
 const rows:string[][]=[];let row:string[]=[],cell="",quoted=false,closed=false;
 for(let i=0;i<raw.length;i++){const c=raw[i];if(quoted){if(c==='"'){if(raw[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=c;}
 else if(c===delimiter){row.push(cell);cell="";closed=false;}
 else if(c==="\r"||c==="\n"){if(c==="\r"&&raw[i+1]==="\n")i++;row.push(cell);if(row.some(Boolean))rows.push(row);row=[];cell="";closed=false;}
 else if(c==='"'){if(cell||closed)throw Error("CSV: guillemets invalides");quoted=true;}
 else{if(closed)throw Error("CSV: caractères après guillemets");cell+=c;}}
 if(quoted)throw Error("CSV: guillemet non fermé");row.push(cell);if(row.some(Boolean))rows.push(row);
 const header=rows.shift()?.map(v=>v.trim().toLowerCase());if(header?.length!==2||header[0]!=="title"||header[1]!=="reference")throw Error("CSV attendu: title,reference");
 if(!rows.length||rows.some(r=>r.length!==2||!r[0]||!referenceValid(r[1].trim())))throw Error("CSV: deux colonnes; référence numérique ou vide.");
 return rows.map(([title,reference])=>({title,reference:reference.trim()}));
}

export type RegistryFilter={kind:BDKind|'catalogue';categories:string[];state:string;q:string};
export type RegistrySelector={type:'keys';keys:BDKey[]}|{type:'filter';filter:RegistryFilter};
export type RegistryPage={rows:BDRow[];total:number;inventory:number;assigned:number;domainTotal:number;categories:string[]};
