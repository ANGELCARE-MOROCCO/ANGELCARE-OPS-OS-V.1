import 'server-only'
import {chromium} from 'playwright'
import type {Browser} from 'playwright'
import type {Bundle} from './model'
import type {Assets} from './geo'
import {renderReport,evidenceCsv,reportIds} from './render'
let busy=false
export class ReportBusy extends Error{}
const crc=(data:Uint8Array)=>{let c=0xffffffff;for(const b of data){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return(c^0xffffffff)>>>0}
export function zip(files:{name:string;data:Uint8Array}[]){const chunks:Buffer[]=[],central:Buffer[]=[];let offset=0
 for(const f of files){const name=Buffer.from(f.name,'ascii'),data=Buffer.from(f.data),sum=crc(data),h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt32LE(sum,14);h.writeUInt32LE(data.length,18);h.writeUInt32LE(data.length,22);h.writeUInt16LE(name.length,26);chunks.push(h,name,data)
 const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt32LE(sum,16);c.writeUInt32LE(data.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(name.length,28);c.writeUInt32LE(offset,42);central.push(c,name);offset+=h.length+name.length+data.length}
 const cd=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(files.length,8);end.writeUInt16LE(files.length,10);end.writeUInt32LE(cd.length,12);end.writeUInt32LE(offset,16);return Buffer.concat([...chunks,cd,end])}
export async function deliver(b:Bundle,a:Assets,format:'pdf'|'zip'){
 if(busy)throw new ReportBusy('REPORT_BUSY');busy=true;let browser:Browser|undefined
 try{
 try{browser=await chromium.launch({headless:true,timeout:15000,args:['--disable-dev-shm-usage']})}
 catch{const {default:serverChromium}=await import('@sparticuz/chromium');browser=await chromium.launch({headless:true,timeout:20000,executablePath:await serverChromium.executablePath(),args:serverChromium.args})}
 const ctx=await browser.newContext({javaScriptEnabled:false,serviceWorkers:'block'});await ctx.route('**/*',r=>r.abort());const page=await ctx.newPage()
 async function pdf(ids?:string[]){await page.setContent(renderReport(b,a,ids),{waitUntil:'load',timeout:20000});return page.pdf({preferCSSPageSize:true,printBackground:true})}
 if(format==='pdf')return await pdf()
 const files:{name:string;data:Uint8Array}[]=[]
 for(const id of reportIds(b)){files.push({name:'XR-FOT-'+id+'.pdf',data:await pdf([id])});files.push({name:'XR-FOT-'+id+'.csv',data:Buffer.from(evidenceCsv(b,a,[id]),'utf8')})}
 return zip(files)
 }finally{try{await browser?.close()}finally{busy=false}}
}
