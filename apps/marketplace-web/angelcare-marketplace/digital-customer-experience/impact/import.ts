// Bounded client-side parsing; no remote upload or formula execution.
export type ImportRow=Record<string,string>;
export const AUDIENCE_FIELDS=["experience_id","experience_key","language","source","source_id","evidence_ref","metric","count","period_start","period_end"];
const LIMIT=5000;
export function parseDelimited(text:string):string[][]{
 text=text.replace(/^\uFEFF/,"");let quoted=false,sep=",",counts={",":0,";":0,"\t":0};
 for(const c of text){if(c==='"')quoted=!quoted;else if(!quoted&&(c==="\n"||c==="\r"))break;else if(!quoted&&Object.hasOwn(counts,c))counts[c as keyof typeof counts]++;}
 sep=Object.entries(counts).sort((a,b)=>b[1]-a[1])[0][0];
 const rows:string[][]=[];let row:string[]=[],cell="",inside=false,closed=false;
 const push=()=>{row.push(cell);cell="";closed=false;};
 const finish=()=>{push();if(row.some(v=>v!==""))rows.push(row);row=[];if(rows.length>LIMIT+1)throw Error("Maximum 5 000 lignes par opération.");};
 for(let i=0;i<text.length;i++){const c=text[i];
  if(inside){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++;}else{inside=false;closed=true;}}else cell+=c;continue;}
  if(c===sep){push();continue;}if(c==="\r"||c==="\n"){if(c==="\r"&&text[i+1]==="\n")i++;finish();continue;}
  if(c==='"'&&cell===""&&!closed){inside=true;continue;}if(c==='"'||closed)throw Error("CSV : guillemets invalides.");cell+=c;
 }
 if(inside)throw Error("CSV : champ non fermé.");if(cell||row.length||closed)finish();return rows;
}
export function matrixToRows(matrix:string[][]):ImportRow[]{
 if(matrix.length<2||matrix.length>LIMIT+1)throw Error("Fichier vide ou limite dépassée.");
 const headers=matrix[0].map(x=>x.trim());if(headers.length>80||headers.some(x=>!x)||new Set(headers).size!==headers.length)throw Error("En-têtes invalides ou dupliqués.");
 return matrix.slice(1).filter(r=>r.some(Boolean)).map(r=>{if(r.length>headers.length)throw Error("Colonnes supplémentaires sans en-tête.");return Object.fromEntries(headers.map((h,i)=>[h,r[i]??""]));});
}
function xml(s:string){const x=new DOMParser().parseFromString(s,"application/xml");if(x.querySelector("parsererror")||/<!DOCTYPE/i.test(s))throw Error("XML invalide.");return x;}
function tags(root:Document|Element,n:string){return Array.from(root.getElementsByTagNameNS("*",n));}
async function readXlsx(buffer:ArrayBuffer):Promise<ImportRow[]>{
 const v=new DataView(buffer);let e=-1;
 for(let i=buffer.byteLength-22;i>=Math.max(0,buffer.byteLength-65557);i--)if(v.getUint32(i,true)===0x06054b50&&i+22+v.getUint16(i+20,true)===buffer.byteLength){e=i;break;}
 if(e<0||v.getUint16(e+4,true)!==0||v.getUint16(e+6,true)!==0)throw Error("Classeur ZIP invalide.");
 const count=v.getUint16(e+10,true);if(count>2000)throw Error("Classeur trop complexe.");
 let at=v.getUint32(e+16,true),total=0;const files=new Map<string,{offset:number;compressed:number;size:number;method:number}>();
 for(let i=0;i<count;i++){
  if(at+46>e||v.getUint32(at,true)!==0x02014b50)throw Error("Répertoire ZIP invalide.");
  const flag=v.getUint16(at+8,true),method=v.getUint16(at+10,true),compressed=v.getUint32(at+20,true),size=v.getUint32(at+24,true),nl=v.getUint16(at+28,true),el=v.getUint16(at+30,true),cl=v.getUint16(at+32,true),local=v.getUint32(at+42,true);
  if(flag&1||at+46+nl+el+cl>e||size>20000000||local+30>buffer.byteLength||v.getUint32(local,true)!==0x04034b50)throw Error("Classeur non pris en charge.");
  const name=new TextDecoder().decode(new Uint8Array(buffer,at+46,nl)),offset=local+30+v.getUint16(local+26,true)+v.getUint16(local+28,true);
  if(offset+compressed>buffer.byteLength||files.has(name))throw Error("Entrée ZIP invalide.");
  total+=size;if(total>40000000)throw Error("Classeur décompressé trop volumineux.");
  files.set(name,{offset,compressed,size,method});at+=46+nl+el+cl;
 }
 async function read(name:string){const f=files.get(name);if(!f)throw Error("Partie XLSX absente : "+name);const bytes=new Uint8Array(buffer,f.offset,f.compressed);if(f.method===0){if(bytes.length!==f.size)throw Error("ZIP invalide.");return new TextDecoder().decode(bytes);}
  if(f.method!==8)throw Error("Compression XLSX inconnue.");
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw" as CompressionFormat));const reader=stream.getReader();let n=0;const chunks:Uint8Array[]=[];
  try{for(;;){const r=await reader.read();if(r.done)break;n+=r.value.byteLength;if(n>f.size||n>20000000){await reader.cancel();throw Error("Limite de décompression dépassée.");}chunks.push(r.value);}}finally{reader.releaseLock();}
  if(n!==f.size)throw Error("Taille XLSX invalide.");const out=new Uint8Array(n);let pos=0;for(const c of chunks){out.set(c,pos);pos+=c.length;}return new TextDecoder().decode(out);
 }
 const workbook=xml(await read("xl/workbook.xml")),sheets=tags(workbook,"sheet");
 if(sheets.length!==1)throw Error("Utilisez un classeur à une seule feuille d’import.");
 const rel=xml(await read("xl/_rels/workbook.xml.rels")),rid=sheets[0].getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships","id")||sheets[0].getAttribute("r:id");
 const relationship=tags(rel,"Relationship").find(x=>x.getAttribute("Id")===rid);const target=relationship?.getAttribute("Target")||"";
 const sheet=target.startsWith("/")?target.slice(1):"xl/"+target;
 if(!/^xl\/worksheets\/[^/]+\.xml$/.test(sheet)||relationship?.getAttribute("TargetMode")==="External")throw Error("Feuille externe ou chemin invalide.");
 const strings=files.has("xl/sharedStrings.xml")?tags(xml(await read("xl/sharedStrings.xml")),"si").map(x=>tags(x,"t").map(t=>t.textContent||"").join("")):[];
 const matrix:string[][]=[];for(const r of tags(xml(await read(sheet)),"row")){const values:string[]=[];for(const c of tags(r,"c")){
  const ref=c.getAttribute("r")||"",letters=/^[A-Z]+/.exec(ref)?.[0];if(!letters||tags(c,"f").length)throw Error("Les formules ne sont pas acceptées. Exportez les valeurs.");
  let col=0;for(const a of letters)col=col*26+a.charCodeAt(0)-64;if(col>80)throw Error("Trop de colonnes.");
  const value=tags(c,"v")[0]?.textContent||"",type=c.getAttribute("t");if(type==="e")throw Error("Cellule XLSX en erreur.");
  if(type==="s"&&!/^\d+$/.test(value))throw Error("Index XLSX invalide.");
  values[col-1]=type==="s"?strings[Number(value)]??"":type==="inlineStr"?tags(c,"t").map(t=>t.textContent||"").join(""):value;
 }matrix.push(Array.from({length:values.length},(_,i)=>values[i]??""));if(matrix.length>LIMIT+1)throw Error("Maximum 5 000 lignes.");}return matrixToRows(matrix.filter(r=>r.some(Boolean)));
}
export async function readImport(file:File){
 if(file.size>12000000||file.size===0)throw Error("Fichier vide ou supérieur à 12 Mo.");
 const bytes=await file.arrayBuffer();const sha256=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))).map(n=>n.toString(16).padStart(2,"0")).join("");
 let rows:ImportRow[];
 if(/\.xlsx$/i.test(file.name))rows=await readXlsx(bytes);
 else{const text=new TextDecoder("utf-8",{fatal:true}).decode(bytes).replace(/^\uFEFF/,"");
 if(/\.json$/i.test(file.name)){const data=JSON.parse(text);if(!Array.isArray(data)||!data.length||data.length>LIMIT)throw Error("JSON : tableau de 1 à 5 000 objets requis.");rows=data.map(r=>{if(!r||typeof r!=="object"||Array.isArray(r)||Object.keys(r).length>80)throw Error("JSON : ligne invalide.");return Object.fromEntries(Object.entries(r).map(([k,v])=>{if(v!==null&&!["number","string"].includes(typeof v))throw Error("JSON : valeurs simples uniquement.");return [k,v===null?"":String(v)];}));});}
 else if(/\.(csv|tsv)$/i.test(file.name))rows=matrixToRows(parseDelimited(text));else throw Error("Formats acceptés : CSV, TSV, JSON, XLSX.");}
 if(!rows.length)throw Error("Aucune ligne détectée.");return {rows,sha256,headers:[...new Set(rows.flatMap(r=>Object.keys(r)))]};
}
export function inferMapping(headers:string[],fields:string[]){const normalize=(s:string)=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]/g,"");
 const aliases:Record<string,string[]>={experience_id:["record_id","target_id","entity_id","uuid"],experience_key:["key","reference","slug"],market:["country","market_code","pays"],sku:["seller_sku","reference"],source_id:["review_id","event_id","reference_source"],body:["review","commentaire","avis","content"],rating:["note","stars"],original_date:["date","created_at"],authorization_ref:["consent_ref","autorisation"],evidence_ref:["preuve","proof_ref"],language:["langue","locale"],count:["views","total"]};
 return Object.fromEntries(fields.map(f=>[f,headers.find(h=>normalize(h)===normalize(f))||headers.find(h=>(aliases[f]||[]).some(a=>normalize(h)===normalize(a)))||""]));
}
export function mappedRows(rows:ImportRow[],mapping:Record<string,string>,defaults:Record<string,string>){return rows.map(row=>Object.fromEntries(Object.keys(mapping).map(k=>[k,mapping[k]?row[mapping[k]]??"":defaults[k]??""])));}
export function csvText(rows:Record<string,unknown>[],fields:string[]){
 const cell=(v:unknown)=>{let s=String(v??"");if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
 return [fields.map(cell).join(","),...rows.map(r=>fields.map(k=>cell(r[k])).join(","))].join("\r\n");
}
