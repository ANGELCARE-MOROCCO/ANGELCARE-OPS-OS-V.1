import QRCode from "qrcode";
import { OFFICIAL_LOGO, classroomGrid, PT_PER_MM, A4_MM, languageName, logoRegion, logoDamageSafe, type CardCount } from "./contract";
import { qrText } from "./copy";
import type { Locale } from "../../catalogue";

export interface PreparedQR { url:string; png:Blob; dataUrl:string; logo:HTMLImageElement; modules:number; nativeVerified:boolean }
function canvas(w:number,h:number) {
  const c=document.createElement("canvas");c.width=w;c.height=h;
  const ctx=c.getContext("2d",{alpha:false});if(!ctx)throw Error("CANVAS_UNAVAILABLE");
  ctx.fillStyle="#fff";ctx.fillRect(0,0,w,h);return {c,ctx};
}
function fitImage(ctx:CanvasRenderingContext2D,img:HTMLImageElement,x:number,y:number,w:number,h:number) {
  const scale=Math.min(w/img.naturalWidth,h/img.naturalHeight);
  const iw=img.naturalWidth*scale,ih=img.naturalHeight*scale;
  ctx.drawImage(img,x+(w-iw)/2,y+(h-ih)/2,iw,ih);
}
function loadLogo():Promise<HTMLImageElement> {
  return new Promise((resolve,reject)=>{
    if(!/^\/[A-Za-z0-9/_.-]+\.png$/.test(OFFICIAL_LOGO)||OFFICIAL_LOGO.startsWith("//")||OFFICIAL_LOGO.includes("..")){reject(Error("INVALID_LOGO"));return}
    const img=new Image();
    const timer=setTimeout(()=>{img.onload=null;img.onerror=null;reject(Error("LOGO_TIMEOUT"))},12000);
    img.onload=()=>{clearTimeout(timer);if(img.naturalWidth&&img.naturalHeight)resolve(img);else reject(Error("INVALID_LOGO"))};
    img.onerror=()=>{clearTimeout(timer);reject(Error("LOGO_UNAVAILABLE"))};
    img.src=OFFICIAL_LOGO;
  });
}
function png(c:HTMLCanvasElement):Promise<Blob>{
  return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error("PNG_FAILED")),"image/png"));
}
type Detector = {detect:(image:HTMLCanvasElement)=>Promise<{rawValue:string}[]>};
type DetectorConstructor = {new(options:{formats:string[]}):Detector;getSupportedFormats?:()=>Promise<string[]>};
async function nativeDecode(c:HTMLCanvasElement,url:string):Promise<boolean|null> {
  const C=(globalThis as typeof globalThis & {BarcodeDetector?:DetectorConstructor}).BarcodeDetector;
  if(!C)return null;
  try{
    if(C.getSupportedFormats&&!(await C.getSupportedFormats()).includes("qr_code"))return null;
    const found=await new C({formats:["qr_code"]}).detect(c);
    return found.some(x=>x.rawValue===url);
  }catch{return null}
}
export async function prepareQR(url:string):Promise<PreparedQR> {
  const logo=await loadLogo();
  const initial=QRCode.create(url,{errorCorrectionLevel:"H"});
  // A 41.58 mm QR on the smallest sheet card must retain readable modules.
  // Try the smallest H-level version whose central logo does not cover a
  // reserved alignment/timing/finder pattern. No unbranded fallback.
  for(let version=initial.version;version<=17;version++){
    const matrix=QRCode.create(url,{errorCorrectionLevel:"H",version}).modules;
    if(typeof matrix.isReserved!=="function")throw Error("QR_MATRIX_UNSUPPORTED");
    // qrcode exposes numeric module flags; the safety contract takes booleans.
    const reserved=(r:number,c:number):boolean=>Boolean(matrix.isReserved(r,c));
    const region=logoRegion(matrix.size,reserved);
    if(!region||!logoDamageSafe(version,matrix.size,reserved,region))continue;
    const unit=16,quiet=4,dimension=(matrix.size+quiet*2)*unit;
    const {c,ctx}=canvas(dimension,dimension);
    ctx.fillStyle="#111827";
    for(let r=0;r<matrix.size;r++)for(let col=0;col<matrix.size;col++)if(matrix.get(r,col))ctx.fillRect((col+quiet)*unit,(r+quiet)*unit,unit,unit);
    const start=(region.start+quiet)*unit,side=region.side*unit;
    ctx.fillStyle="#fff";ctx.fillRect(start,start,side,side);
    // Keep a half-module white border around the original logo.
    fitImage(ctx,logo,start+unit/2,start+unit/2,side-unit,side-unit);
    const decoded=await nativeDecode(c,url);
    if(decoded===false)continue;
    return {url,png:await png(c),dataUrl:c.toDataURL("image/png"),logo,modules:matrix.size,nativeVerified:decoded===true};
  }
  throw Error("QR_SCAN_SAFETY");
}
function wrapText(ctx:CanvasRenderingContext2D,text:string,width:number):string[]{
  const lines:string[]=[];let line="";
  for(const word of text.trim().split(/\s+/u)){
    const next=line?line+" "+word:word;
    if(ctx.measureText(next).width<=width){line=next;continue}
    if(line){lines.push(line);line=""}
    if(ctx.measureText(word).width<=width){line=word;continue}
    for(const ch of Array.from(word)){if(line&&ctx.measureText(line+ch).width>width){lines.push(line);line=""}line+=ch}
  }
  if(line)lines.push(line);return lines;
}
function titleBlock(ctx:CanvasRenderingContext2D,title:string,locale:Locale,x:number,y:number,w:number,h:number){
  ctx.direction=locale==="ar"?"rtl":"ltr";ctx.textAlign="center";ctx.textBaseline="middle";
  ctx.fillStyle="#102448";
  for(let size=Math.min(5.2,h/1.5);size>=2.1;size-=0.15){
    ctx.font="700 "+size+"px Arial, sans-serif";
    const lines=wrapText(ctx,title,w),lineHeight=size*1.22;
    if(lines.length*lineHeight<=h){
      lines.forEach((line,i)=>ctx.fillText(line,x+w/2,y+h/2+(i-(lines.length-1)/2)*lineHeight));return;
    }
  }
  throw Error("TITLE_TOO_LONG_FOR_CARD");
}
function cardArtwork(qr:PreparedQR,title:string,locale:Locale,count:CardCount){
  const g=classroomGrid(count),{width:w,height:h}=g,qrTop=(h-g.qr)/2;
  const scale=300/25.4,{c,ctx}=canvas(Math.ceil(w*scale),Math.ceil(h*scale));
  ctx.scale(c.width/w,c.height/h);
  ctx.strokeStyle="#d4e3ef";ctx.lineWidth=.28;ctx.strokeRect(3,3,w-6,h-6);
  const logoW=count===16?8:12,logoH=count===16?5.5:8;
  fitImage(ctx,qr.logo,4,4,logoW,logoH);
  fitImage(ctx,qr.logo,w-4-logoW,h-4-logoH,logoW,logoH);
  const titleX=4+logoW+1.5,titleW=w-titleX-4;
  titleBlock(ctx,title,locale,titleX,3.7,titleW,qrTop-5.3);
  ctx.direction=locale==="ar"?"rtl":"ltr";ctx.textAlign="center";ctx.textBaseline="middle";
  ctx.font="700 "+(count===16?2.6:3.4)+"px Arial, sans-serif";ctx.fillStyle="#075dbb";
  ctx.fillText(qrText("language",locale)+" · "+languageName(locale),w/2,qrTop+g.qr+3.1,w-8);
  ctx.font="700 "+(count===16?2.6:3.6)+"px Arial, sans-serif";ctx.fillStyle="#102448";
  ctx.fillText(qrText("scanMe",locale),w/2,qrTop+g.qr+7.3,w-2*(logoW+5));
  return c;
}
export async function classroomPDF(qr:PreparedQR,title:string,locale:Locale,count:CardCount,progress:(n:number)=>void,signal:AbortSignal):Promise<Blob>{
  const check=()=>{if(signal.aborted)throw new DOMException("Cancelled","AbortError")};
  const phase=async(n:number)=>{check();progress(n);await new Promise<void>(resolve=>setTimeout(resolve,0));check()};
  await phase(8);
  const {PDFDocument,rgb}=await import("pdf-lib");
  const g=classroomGrid(count),doc=await PDFDocument.create();
  doc.setTitle(title+" · KidFlix QR");doc.setSubject("Classroom QR · "+languageName(locale));doc.setCreator("KidFlix Easy QR");
  const page=doc.addPage([A4_MM.width*PT_PER_MM,A4_MM.height*PT_PER_MM]);
  await phase(18);
  const artwork=await doc.embedPng(await (await png(cardArtwork(qr,title,locale,count))).arrayBuffer());
  const symbol=await doc.embedPng(await qr.png.arrayBuffer());
  await phase(34);
  const pt=(mm:number)=>mm*PT_PER_MM;
  for(let i=0;i<g.cards.length;i++){
    const card=g.cards[i],x=pt(card.x),y=pt(A4_MM.height-card.y-card.height);
    page.drawImage(artwork,{x,y,width:pt(card.width),height:pt(card.height)});
    page.drawImage(symbol,{x:x+pt((card.width-g.qr)/2),y:y+pt((card.height-g.qr)/2),width:pt(g.qr),height:pt(g.qr)});
    await phase(34+Math.round(52*(i+1)/g.cards.length));
  }
  for(let col=1;col<g.columns;col++)page.drawLine({start:{x:pt(col*g.width),y:0},end:{x:pt(col*g.width),y:pt(A4_MM.height)},thickness:.45,color:rgb(.5,.59,.68),dashArray:[3,3]});
  for(let row=1;row<g.rows;row++)page.drawLine({start:{x:0,y:pt(row*g.height)},end:{x:pt(A4_MM.width),y:pt(row*g.height)},thickness:.45,color:rgb(.5,.59,.68),dashArray:[3,3]});
  await phase(92);
  const bytes=await doc.save();check();
  const blob=new Blob([new Uint8Array(bytes)],{type:"application/pdf"});
  if(blob.size<1000)throw Error("PDF_INVALID");
  progress(100);return blob;
}
export function downloadBlob(blob:Blob,name:string){
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=name;a.rel="noopener";document.body.appendChild(a);
  try{a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
}
