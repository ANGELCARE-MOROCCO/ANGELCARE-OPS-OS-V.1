import type { Locale } from "../../catalogue";

export const QR_SECONDS = 20;
export const OFFICIAL_LOGO = process.env.NEXT_PUBLIC_KIDFLIX_OFFICIAL_LOGO_PATH || "/kidflix/kidflix-official.png";
export const A4_MM = { width: 210, height: 297 } as const;
export const PT_PER_MM = 72 / 25.4;
export type CardCount = 4 | 8 | 16;
export const languageName = (locale: Locale) => ({en:"English",fr:"Français",ar:"العربية"})[locale];
export function classroomGrid(count: CardCount) {
  if (![4,8,16].includes(count)) throw Error("INVALID_CARD_COUNT");
  const columns = count === 16 ? 4 : 2, rows = count === 4 ? 2 : 4;
  const width = A4_MM.width / columns, height = A4_MM.height / rows;
  const qr = Math.min(width - 8, height * 0.56, 72);
  const cards = Array.from({length:count}, (_,i)=>({x:(i%columns)*width,y:Math.floor(i/columns)*height,width,height}));
  return {columns,rows,width,height,qr,cards};
}
export function experienceUrl(origin: string, key: string, locale: Locale) {
  if (!/^[a-z0-9][a-z0-9._-]{1,119}$/.test(key) || !["en","fr","ar"].includes(locale)) throw Error("INVALID_EXPERIENCE");
  const base = new URL(origin);
  if (!["https:","http:"].includes(base.protocol) || base.username || base.password) throw Error("INVALID_ORIGIN");
  return new URL("/kidflix/"+locale+"/experience/"+encodeURIComponent(key),base.origin).href;
}
export function remainingSeconds(deadline: number, now: number) {
  return Math.max(0,Math.min(QR_SECONDS,Math.ceil((deadline-now)/1000)));
}
export function logoRegion(size: number, reserved: (row:number,col:number)=>boolean) {
  // Odd module-aligned region, centered exactly. At most 9x9 modules and
  // never more than 15% of symbol width; preserve every function pattern.
  const center=(size-1)/2;
  let side=Math.min(9,Math.floor(size*0.15));
  if(side%2===0)side--;
  for(;side>=5;side-=2) {
    const start=center-(side-1)/2;
    let safe=true;
    for(let r=start;r<start+side;r++)for(let c=start;c<start+side;c++)if(reserved(r,c))safe=false;
    if(safe)return {start,side};
  }
  return null;
}
export function safeFilename(key: string, locale: Locale, count?: CardCount) {
  return "kidflix-"+locale+"-"+key.replace(/[^a-z0-9._-]/gi,"-")+(count?"-qr-"+count+"-a4.pdf":"-qr.png");
}

// ISO/IEC 18004 level H block parameters for supported versions:
// [block count, total data codewords, correction codewords per block].
// Shorter data blocks precede longer blocks in the interleaving order.
const H_BLOCKS: readonly (readonly [number,number,number])[] = [
  [1,9,17],[1,16,28],[2,26,22],[4,36,16],[4,46,22],[4,60,28],
  [5,66,26],[6,86,26],[8,100,24],[8,122,28],[11,140,24],[11,158,28],
  [16,180,22],[16,197,24],[18,223,24],[16,253,30],[19,283,28],
];
export function logoDamageSafe(version:number,size:number,reserved:(r:number,c:number)=>boolean,region:{start:number;side:number}){
  const params=H_BLOCKS[version-1];
  if(!params||size!==17+4*version)return false;
  const [blocks,data,ecc]=params,short=Math.floor(data/blocks),long=data%blocks;
  const lengths=Array.from({length:blocks},(_,i)=>short+(i>=blocks-long?1:0));
  const interleaved:number[]=[];
  for(let i=0;i<short+(long?1:0);i++)for(let b=0;b<blocks;b++)if(i<lengths[b])interleaved.push(b);
  for(let i=0;i<ecc;i++)for(let b=0;b<blocks;b++)interleaved.push(b);
  const touched=new Set<number>();let bit=0,up=true;
  for(let right=size-1;right>0;right-=2){
    if(right===6)right--;
    for(let i=0;i<size;i++){
      const r=up?size-1-i:i;
      for(let c=right;c>=right-1;c--){
        const covered=r>=region.start&&r<region.start+region.side&&c>=region.start&&c<region.start+region.side;
        if(reserved(r,c)){if(covered)return false;continue}
        if(covered&&bit<interleaved.length*8)touched.add(Math.floor(bit/8));
        bit++;
      }
    }
    up=!up;
  }
  if(bit<interleaved.length*8||bit>interleaved.length*8+7)return false;
  const damage=Array(blocks).fill(0) as number[];
  for(const word of touched)damage[interleaved[word]]++;
  // Conservatively treat every covered codeword as corrupted and reserve
  // at least half the H-level correction capacity for real-world damage.
  return damage.every(n=>n<=Math.floor(ecc/4));
}
