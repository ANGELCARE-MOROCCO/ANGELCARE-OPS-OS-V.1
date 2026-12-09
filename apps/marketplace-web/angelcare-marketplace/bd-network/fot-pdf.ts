import {PDFDocument,StandardFonts,rgb,type PDFFont,type PDFPage} from 'pdf-lib'
import type {BDFotSpec as FotSpec} from './fot-catalog'
import {buildBD,type Input as FotInput,type Row} from './fot-data'
const W=841.89,H=595.28,M=14.17,G=2.7
const ink=rgb(.075,.15,.27),line=rgb(.57,.61,.66),pale=rgb(.93,.95,.97),white=rgb(1,1,1)
const accents=[rgb(0,.65,.78),rgb(.95,.73,.1),rgb(.83,.15,.46),rgb(.18,.58,.37)]
// The master is French. Preserve unsupported characters losslessly as explicit Unicode escapes
// rather than failing an entire export or silently replacing native multilingual identifiers.
export function safeText(value:unknown,font:PDFFont):string{
 return Array.from(String(value??'').replace(/[\r\n\t]/g,' ')).map(c=>{try{font.encodeText(c);return c}catch{return 'U+'+c.codePointAt(0)!.toString(16).toUpperCase()+' '}}).join('')
}
function wrap(value:unknown,font:PDFFont,size:number,width:number):string[]{
 const s=safeText(value,font);if(!s)return [''];const out:string[]=[];let run=''
 for(const char of s){if(run&&font.widthOfTextAtSize(run+char,size)>width){out.push(run);run=''}run+=char}
 if(run)out.push(run);return out.length?out:['']
}
type Fonts={normal:PDFFont;bold:PDFFont}
function txt(page:PDFPage,f:PDFFont,value:unknown,x:number,top:number,size=6.5,color=ink,max=Infinity){
 const s=wrap(value,f,size,max)[0]||'';if(s)page.drawText(s,{x,y:H-top-size,size,font:f,color})
}
function rect(page:PDFPage,x:number,top:number,w:number,h:number,fill?:ReturnType<typeof rgb>){page.drawRectangle({x,y:H-top-h,width:w,height:h,borderWidth:.35,borderColor:line,...(fill?{color:fill}:{})})}
function rule(page:PDFPage,x:number,y:number,x2:number,y2:number){page.drawLine({start:{x,y:H-y},end:{x:x2,y:H-y2},thickness:.35,color:line})}
function header(page:PDFPage,fonts:Fonts,spec:FotSpec,input:FotInput,part:string){
 const {normal,bold}=fonts
 txt(page,bold,'ANGELCARE | BD NETWORK',M,13,12)
 txt(page,bold,spec.id+' / REV.01   |   '+part,W-M-205,14,8,ink,205)
 txt(page,bold,spec.title.toUpperCase(),M,29,10)
 txt(page,normal,(input.mode==='blank'?'FORMULAIRE VIERGE':input.mode==='target'?'EXTRACTION CIBLÉE':'EXTRACTION NATIVE')+' | '+(input.filters.kind||'CATALOGUE')+' | UTC '+input.from.slice(0,10)+' / '+input.to.slice(0,10)+' (fin excl.)',M,42,7)
 if(input.mode!=='blank')txt(page,normal,'Instant de référence : '+(input.snapshot?.at||'')+' | Instantané natif; projection publique non observée',M,51,6.3,ink,W-2*M)
 accents.forEach((c,i)=>page.drawRectangle({x:M+i*(W-2*M)/4,y:H-63,width:(W-2*M)/4,height:2,color:c}))
}
function footer(page:PDFPage,fonts:Fonts,spec:FotSpec,i:number,n:number){
 rule(page,M,H-24,W-M,H-24);txt(page,fonts.normal,'INTERNE · LECTURE SEULE · UTC · Les champs manuels ne modifient pas BD Network.',M,H-20,6)
 txt(page,fonts.bold,spec.id+'   '+i+'/'+n,W-M-95,H-20,6.5)
}
function widths(columns:string[],w:number){
 const weights=columns.map(c=>/^(ID média|URL|URL FR|ID média \/ fichier|Anomalie|Concurrents|Chemin natif)$/.test(c)?2.1:/^(Pos\.|ID|AC|KF|SA|JK|Jan|Fév|Mar|Avr|Mai|Juin|Juil|Aoû|Sep|Oct|Nov|Déc)$/.test(c)?.68:1)
 const sum=weights.reduce((a,b)=>a+b,0);return weights.map(v=>w*v/sum)
}
function cells(page:PDFPage,fonts:Fonts,values:Row,x:number,top:number,ws:number[],height:number,head=false,clip=true,size=6.1){
 let left=x;for(let j=0;j<ws.length;j++){const w=ws[j];rect(page,left,top,w,height,head?pale:undefined)
 const f=head?fonts.bold:fonts.normal,lines=wrap(values[j]??'',f,size,w-4),limit=Math.max(1,Math.floor((height-2)/(size+1.1)))
 for(let i=0;i<Math.min(lines.length,limit);i++){let t=lines[i];if(clip&&i===limit-1&&lines.length>limit)t=wrap(t.slice(0,-2)+'..',f,size,w-4)[0];txt(page,f,t,left+2,top+1+i*(size+1.1),size,ink,w-4)}
 left+=w}
}
function master(page:PDFPage,fonts:Fonts,spec:FotSpec,input:FotInput,all:Record<string,Row[]>){
 header(page,fonts,spec,input,'MASTER')
 const start=66,body=H-28-start
 // Asymmetric dispatch geometry: wide primary tables and compact technical column.
 const primary=spec.id==='BD-FOT-06'?[1,2,5,6]:spec.id==='BD-FOT-08'?[1,2,3,7]:[1,2,3,4]
 const left=primary.map(i=>spec.sections[i]),right=spec.sections.filter((_,i)=>!primary.includes(i))
 const avail=W-2*M-G,wide=avail*.64
 const layout=[{sections:left,x:M,w:wide},{sections:right,x:M+wide+G,w:avail-wide}]
 for(const col of layout){
 let top=start;const weight=col.sections.map(s=>Math.max(5,s[3])+3),total=weight.reduce((a,b)=>a+b,0)
 col.sections.forEach(([name,cols,key,count],index)=>{
 const i=spec.sections.findIndex(s=>s[2]===key&&s[0]===name),w=col.w,x=col.x,h=(body-(col.sections.length-1)*G)*weight[index]/total
 rect(page,x,top,w,h);page.drawRectangle({x,y:H-top-13,width:w,height:13,color:ink})
 txt(page,fonts.bold,String(i+1).padStart(2,'0')+' | '+name,x+3,top+2,7,white,w-6)
 const columns=cols.split('|'),ws=widths(columns,w),data=all[key]||[],lineCount=Math.max(count,1),hh=15
 cells(page,fonts,columns,x,top+13,ws,hh,true,true,5.9)
 const rh=(h-13-hh-9)/lineCount
 for(let j=0;j<lineCount;j++)cells(page,fonts,data[j]||[],x,top+13+hh+j*rh,ws,rh,false,true,Math.max(3.5,Math.min(6.2,rh-2)))
 const note=input.mode==='blank'?(data.length>count?'Référence · suite annexée':'À compléter / référence'):data.length?'Lignes '+Math.min(count,data.length)+' / '+data.length+(data.length>count?' · suite annexée':' · détail annexé'):'Aucune donnée / champ manuel'
 txt(page,fonts.normal,note,x+3,top+h-8,5.6,ink,w-6)
 top+=h+G
 })
 }
}
// All native data is repeated in full-width continuation tables, not lost to master preview clipping.
// Very long cells split across physical rows/pages; the header is repeated on every page.
function appendDetail(pdf:PDFDocument,fonts:Fonts,spec:FotSpec,input:FotInput,section:FotSpec['sections'][number],rows:Row[]){
 const [title,cols]=section,columns=cols.split('|'),ws=widths(columns,W-2*M),size=7,lh=9;let page:PDFPage,top=0
 const newPage=()=>{page=pdf.addPage([W,H]);header(page,fonts,spec,input,'ANNEXE');txt(page,fonts.bold,title,M,68,9);cells(page,fonts,columns,M,82,ws,20,true,true,7);top=102}
 newPage()
 for(const row of rows){
 const wrapped=columns.map((_,j)=>wrap(row[j],fonts.normal,size,ws[j]-4))
 const max=Math.max(...wrapped.map(x=>x.length))
 let offset=0
 while(offset<max){
 let room=Math.floor((H-29-top-3)/lh);if(room<1){newPage();room=Math.floor((H-29-top-3)/lh)}
 const take=Math.min(room,max-offset),height=take*lh+3;let x=M
 for(let j=0;j<ws.length;j++){rect(page!,x,top,ws[j],height);for(let k=0;k<take;k++)txt(page!,fonts.normal,wrapped[j][offset+k]||'',x+2,top+2+k*lh,size,ink,ws[j]-4);x+=ws[j]}
 top+=height;offset+=take
 }}
}
const staticKeys=new Set(['identity','filters','coverage','coverageRate','ruleCounts','health','visual','csv','rejects','frequency','dayPlan','hourGrid','weekPlan','weekGrid','dailyHistory','calendar','presets','motions','schedules','imageSpecs','badge','counter','animations','cards','details','dimensionChecks','language','surfaces','deviceChecks','states','revision'])
export async function renderBDFot(specs:readonly FotSpec[],input:FotInput){
 const pdf=await PDFDocument.create()
 pdf.setTitle('AngelCare BD Network — FOT R01');pdf.setAuthor('AngelCare Marketplace')
 const fonts={normal:await pdf.embedFont(StandardFonts.Helvetica),bold:await pdf.embedFont(StandardFonts.HelveticaBold)}
 const all=buildBD(input)
 for(const spec of specs){const start=pdf.getPageCount();master(pdf.addPage([W,H]),fonts,spec,input,all)
 for(const section of spec.sections){const key=section[2],rows=all[key]||[]
 if(rows.length&&(input.mode!=='blank'||staticKeys.has(key)&&rows.length>section[3]))appendDetail(pdf,fonts,spec,input,section,rows)
 }
 const pages=pdf.getPages().slice(start);pages.forEach((page,i)=>footer(page,fonts,spec,i+1,pages.length))
 }
 if(input.mode!=='blank')await pdf.attach(new TextEncoder().encode(JSON.stringify({scope:input.filters,from:input.from,to:input.to,at:input.snapshot?.at,revision:input.snapshot?.revision,documents:specs.map(spec=>({id:spec.id,sections:spec.sections.map(([title,columns,key])=>({title,columns:columns.split('|'),rows:all[key]||[]}))}))},null,2)),'BD-FOT-native-UTF8.json',{mimeType:'application/json',description:'Données natives exactes UTF-8; lecture seule'})
 return pdf.save()
}
// Standard uncompressed ZIP, no extra dependency. Per-file CRC32 and central directory.
export function zipFiles(files:{name:string;data:Uint8Array}[]):Uint8Array{
 const local:Buffer[]=[],central:Buffer[]=[];let offset=0
 for(const f of files){const name=Buffer.from(f.name),data=Buffer.from(f.data);let crc=0xffffffff
 for(const b of data){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}crc=(crc^0xffffffff)>>>0
 const h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(20,4);h.writeUInt32LE(crc,14);h.writeUInt32LE(data.length,18);h.writeUInt32LE(data.length,22);h.writeUInt16LE(name.length,26)
 const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt32LE(crc,16);c.writeUInt32LE(data.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(name.length,28);c.writeUInt32LE(offset,42)
 local.push(h,name,data);central.push(c,name);offset+=h.length+name.length+data.length
 }
 const directory=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(files.length,8);end.writeUInt16LE(files.length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16)
 return Buffer.concat([...local,directory,end])
}
