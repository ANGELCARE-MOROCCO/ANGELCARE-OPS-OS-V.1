'use client'
/** R3.1: bounded, order-preserving measured commercial layout. No reparenting,
 * no cloned offers, no catalogue writes, and no hidden mandatory information. */
export type Density='compact'|'medium'|'tall'
export function commercialDensity(v:{facts:number;highlights:number;notes:number;strips:number;critical:boolean;context:boolean}):Density{
 if(v.critical||v.facts>=5||v.notes>=3)return 'tall'
 if(v.context||v.facts>=3||v.notes>=2||v.strips>=3)return 'medium'
 return 'compact'
}
export type MeasuredCard={natural:number;compact:number;density:Density;mediaGrowth?:number}
export type Placement={index:number;column:number;top:number;height:number;compact:boolean;mediaExtra:number}
type Lane={indices:number[];height:number;pair:boolean}
type Band={lanes:Lane[];next:number;height:number;pairs:number;waste:number}
export const COMMERCIAL_GAP=8
const GAP=COMMERCIAL_GAP
const valid=(n:number)=>Number.isFinite(n)&&n>0
/** Explore at most 2^8 contiguous lane patterns per band. Rank is invariant.
 * Only pair beside an actual tall anchor and only with enough measured space.
 * Prefer packed pairs; then minimize unused area and media expansion. */
function bestBand(cards:MeasuredCard[],start:number,columns:number):Band{
 let best:Band|undefined
 function evaluate(lanes:Lane[],next:number){
  const pairs=lanes.filter(l=>l.pair),singles=lanes.filter(l=>!l.pair),tall=singles.filter(l=>cards[l.indices[0]].density==='tall')
  const height=Math.max(...lanes.map(l=>l.height)),anchor=Math.max(0,...tall.map(l=>l.height))
  if(pairs.length){
   if(!anchor||height>anchor+24)return
   for(const pair of pairs){
    const slack=height-pair.height
    const [a,b]=pair.indices.map(i=>cards[i])
    if(slack>Math.min(160,height*.26,(a.mediaGrowth??80)+(b.mediaGrowth??80)))return
   }
  }
  const waste=singles.reduce((sum,l)=>sum+height-l.height,0)+pairs.reduce((sum,l)=>sum+(height-l.height)*.15,0)
  const candidate={lanes:[...lanes],next,height,pairs:pairs.length,waste}
  if(!best||candidate.pairs>best.pairs||candidate.pairs===best.pairs&&(candidate.waste<best.waste||candidate.waste===best.waste&&candidate.next>best.next))best=candidate
 }
 function visit(index:number,lanes:Lane[]){
  if(index===cards.length||lanes.length===columns){evaluate(lanes,index);return}
  const a=cards[index],b=cards[index+1]
  visit(index+1,[...lanes,{indices:[index],height:a.natural,pair:false}])
  if(columns>=2&&b&&a.density!=='tall'&&b.density!=='tall'&&valid(a.compact)&&valid(b.compact)&&a.compact<=a.natural&&b.compact<=b.natural){
   visit(index+2,[...lanes,{indices:[index,index+1],height:a.compact+b.compact+GAP,pair:true}])
  }
 }
 visit(start,[])
 return best!
}
export function dispatchCommercialCards(cards:MeasuredCard[],columns:number,rail:boolean):Placement[]{
 if(!cards.length||cards.some(c=>!valid(c.natural)))return []
 const result:Placement[]=[]
 let cursor=0,bandTop=0,railColumn=0
 columns=Math.min(8,Math.max(1,Math.floor(columns)))
 while(cursor<cards.length){
  const band=bestBand(cards,cursor,columns)
  band.lanes.forEach((lane,column)=>{
   const x=rail?railColumn+column:column,top=rail?0:bandTop
   if(lane.pair){
    const [a,b]=lane.indices.map(i=>cards[i]),slack=band.height-lane.height
    const firstExtra=Math.min(a.mediaGrowth??80,Math.max(slack-(b.mediaGrowth??80),Math.floor(slack/2)))
    const secondExtra=slack-firstExtra,firstHeight=a.compact+firstExtra
    result.push({index:lane.indices[0],column:x,top,height:firstHeight,compact:true,mediaExtra:firstExtra},{index:lane.indices[1],column:x,top:top+firstHeight+GAP,height:b.compact+secondExtra,compact:true,mediaExtra:secondExtra})
   }else{
    const tall=cards[lane.indices[0]].density==='tall'
    result.push({index:lane.indices[0],column:x,top,height:tall&&band.height-lane.height<=24?band.height:lane.height,compact:false,mediaExtra:0})
   }
  })
  cursor=band.next;railColumn+=band.lanes.length;bandTop+=band.height+GAP
 }
 return result
}
type Shelf={parent:HTMLElement;frames:Set<HTMLElement>;width:number;observer:MutationObserver}
const shelves=new Map<HTMLElement,Shelf>(),owners=new WeakMap<HTMLElement,Shelf>(),pending=new Set<Shelf>()
let resize:ResizeObserver|undefined,raf=0
const frameKeys=['--ac-r3-column','--ac-r3-row','--ac-r3-height','--ac-r3-media-extra']
const shelfKeys=['--ac-r3-columns','--ac-r3-rows']
function clearFrame(frame:HTMLElement){delete frame.dataset.commercialCompact;frameKeys.forEach(k=>frame.style.removeProperty(k))}
function clearShelf(shelf:Shelf){delete shelf.parent.dataset.commercialDispatch;delete shelf.parent.dataset.commercialDispatchReason;shelfKeys.forEach(k=>shelf.parent.style.removeProperty(k));shelf.frames.forEach(clearFrame)}
function schedule(shelf:Shelf){pending.add(shelf);if(!raf)raf=requestAnimationFrame(()=>{raf=0;const batch=[...pending];pending.clear();batch.forEach(s=>{if(shelves.get(s.parent)===s)layout(s)})})}
function natural(shelf:Shelf,reason:string){clearShelf(shelf);shelf.parent.dataset.commercialDispatch='natural';shelf.parent.dataset.commercialDispatchReason=reason}
function boxFits(node:HTMLElement){
 const card=node.querySelector<HTMLElement>('[data-approved-card]')||node
 const rect=card.getBoundingClientRect()
 if(card.scrollHeight>card.clientHeight+3||card.scrollWidth>card.clientWidth+3)return false
 for(const element of card.querySelectorAll<HTMLElement>('[data-card-critical], [data-card-commercial], footer')){
  const b=element.getBoundingClientRect()
  if(b.bottom>rect.bottom+2||b.top<rect.top-2)return false
 }
 return true
}
function layout(shelf:Shelf){
 const parent=shelf.parent
 if(!parent.isConnected||parent.querySelector('dialog[open]'))return
 const scroll=parent.scrollLeft
 const wasStacked=parent.dataset.commercialDispatch==='stacked'
 // Preserve a visible rail anchor where possible; never reparent focused offers.
 const parentRect=parent.getBoundingClientRect(),rtl=getComputedStyle(parent).direction==='rtl'
 const anchor=wasStacked?[...shelf.frames].find(n=>{const b=n.getBoundingClientRect();return b.right>parentRect.left&&b.left<parentRect.right}):undefined
 const anchorOffset=anchor?(rtl?anchor.getBoundingClientRect().right:anchor.getBoundingClientRect().left):0
 clearShelf(shelf)
 const children=Array.from(parent.children).filter((node):node is HTMLElement=>node instanceof HTMLElement&&getComputedStyle(node).display!=='none')
 if(children.length<2||!children.every(node=>shelf.frames.has(node)))return
 const style=getComputedStyle(parent)
 if(!['grid','inline-grid','flex','inline-flex'].includes(style.display))return
 const rail=['auto','scroll'].includes(style.overflowX)&&(style.display.includes('flex')?style.flexDirection==='row'||style.flexDirection==='row-reverse':style.gridAutoFlow.includes('column'))
 const width=parent.clientWidth-parseFloat(style.paddingLeft||'0')-parseFloat(style.paddingRight||'0')
 if(width<=0)return
 natural(shelf,'no-compatible-pair')
 const gap=Math.max(0,parseFloat(style.columnGap)||0)
 const sizes=children.map(n=>n.getBoundingClientRect())
 const cardWidth=sizes[0].width
 const columns=Math.min(8,Math.max(1,Math.floor((width+gap)/(cardWidth+gap)+.05)))
 // Keep native mobile/list layouts and heterogeneous/editorial hosts intact.
 if(width<560||columns<2||children.length<3||cardWidth<220||cardWidth>460||sizes.some(b=>Math.abs(b.width-cardWidth)>2)){parent.dataset.commercialDispatchReason='responsive-or-native-fallback';return}
 const densities=children.map(node=>(node.dataset.cardDensity||'tall') as Density)
 if(!densities.includes('tall')||densities.filter(v=>v!=='tall').length<2)return
 const naturalHeights=sizes.map(b=>Math.ceil(b.height)+1)
 const candidates=children.map((node,i)=>densities[i]!=='tall'&&node.hasAttribute('data-approved-frame'))
 children.forEach((node,i)=>{if(candidates[i])node.dataset.commercialCompact='true'})
 const measurements=children.map((node,i)=>{
  const media=node.querySelector<HTMLElement>('[data-card-media]')
  const compact=candidates[i]?Math.ceil(node.getBoundingClientRect().height)+1:0
  const mediaGrowth=candidates[i]&&media?Math.max(0,Math.min(90,Math.floor(media.clientWidth-media.clientHeight-4))):0
  return {natural:naturalHeights[i],compact,density:densities[i],mediaGrowth}
 })
 children.forEach(clearFrame)
 const placements=dispatchCommercialCards(measurements,columns,rail)
 if(!placements.some(p=>p.compact))return
 const starts=[...new Set([0,...placements.flatMap(p=>[p.top,p.top+p.height])])].sort((a,b)=>a-b)
 const laneCount=Math.max(...placements.map(p=>p.column))+1
 parent.style.setProperty('--ac-r3-columns','repeat('+(rail?laneCount:columns)+', '+cardWidth+'px)')
 parent.style.setProperty('--ac-r3-rows',starts.slice(1).map((end,i)=>(end-starts[i])+'px').join(' '))
 parent.dataset.commercialDispatch='stacked'
 parent.dataset.commercialDispatchReason='measured-pairs'
 placements.forEach(p=>{const node=children[p.index];node.style.setProperty('--ac-r3-column',String(p.column+1));node.style.setProperty('--ac-r3-row',(starts.indexOf(p.top)+1)+' / '+(starts.indexOf(p.top+p.height)+1));node.style.setProperty('--ac-r3-height',p.height+'px');node.style.setProperty('--ac-r3-media-extra',p.mediaExtra+'px');if(p.compact)node.dataset.commercialCompact='true'})
 // Fail closed: never clip a price, deadline, warning, CTA or utility.
 if(children.some(node=>!boxFits(node))){natural(shelf,'content-fit-fallback');if(rail)parent.scrollLeft=scroll;return}
 if(rail){
  parent.scrollLeft=scroll
  if(anchor){const after=rtl?anchor.getBoundingClientRect().right:anchor.getBoundingClientRect().left;parent.scrollLeft+=after-anchorOffset}
 }
}
export function registerCommercialCard(frame:HTMLElement){
 const parent=frame.parentElement;if(!parent)return()=>{}
 let shelf=shelves.get(parent)
 if(!shelf){
  const observer=new MutationObserver(records=>{if(records.every(record=>{const el=record.target instanceof Element?record.target:record.target.parentElement;return Boolean(el?.closest('dialog,[data-elastic-feed]'))}))return;const current=shelves.get(parent);if(current)schedule(current)})
  shelf={parent,frames:new Set(),width:parent.clientWidth,observer};shelves.set(parent,shelf)
  observer.observe(parent,{childList:true,subtree:true,characterData:true})
  if(!resize)resize=new ResizeObserver(entries=>{for(const entry of entries){const s=shelves.get(entry.target as HTMLElement);if(s&&Math.abs(s.width-s.parent.clientWidth)>1){s.width=s.parent.clientWidth;schedule(s)}}})
  resize.observe(parent)
  document.fonts?.ready.then(()=>{const current=shelves.get(parent);if(current)schedule(current)})
 }
 shelf.frames.add(frame);owners.set(frame,shelf);schedule(shelf)
 const imageLoad=()=>{const current=owners.get(frame);if(current)schedule(current)}
 frame.addEventListener('load',imageLoad,true)
 return()=>{frame.removeEventListener('load',imageLoad,true);const current=owners.get(frame);owners.delete(frame);clearFrame(frame);if(!current)return;current.frames.delete(frame);if(!current.frames.size){current.observer.disconnect();resize?.unobserve(parent);pending.delete(current);clearShelf(current);shelves.delete(parent);if(!shelves.size){resize?.disconnect();resize=undefined}}else schedule(current)}
}
export function refreshCommercialCard(frame:HTMLElement){const shelf=owners.get(frame);if(shelf)schedule(shelf)}
