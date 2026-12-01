'use client'
/**
 * R3: measured, source-order-preserving commercial shelf dispatcher.
 * Never clones/reparents offers; only direct, all-commercial grid/flex shelves
 * participate. Compact presentation is reversible and never hides metadata.
 */
export type Density='compact'|'medium'|'tall'
export function commercialDensity(v:{facts:number;highlights:number;notes:number;strips:number;critical:boolean;context:boolean}):Density{
 if(v.critical||v.facts>=5||v.notes>=3)return 'tall'
 if(v.context||v.facts>=3||v.notes>=2||v.strips>=3)return 'medium'
 return 'compact'
}
export type MeasuredCard={natural:number;compact:number;density:Density}
export type Placement={index:number;column:number;top:number;height:number;compact:boolean}
type Lane={indices:number[];height:number;pair:boolean}
const GAP=8
/** Local, contiguous pairs, never reorder ranking or manufacture empty cards. */
export function dispatchCommercialCards(cards:MeasuredCard[],columns:number,rail:boolean):Placement[]{
 const result:Placement[]=[];let cursor=0,bandTop=0,railColumn=0
 columns=Math.max(1,Math.floor(columns))
 while(cursor<cards.length){
  const initial=cursor
  const target=Math.max(...cards.slice(cursor,cursor+columns).map(v=>v.natural))
  const anchor=cards.slice(cursor,cursor+columns).some(v=>v.density==='tall')
  const lanes:Lane[]=[]
  while(cursor<cards.length&&lanes.length<columns){
   const a=cards[cursor],b=cards[cursor+1]
   const total=b?a.compact+b.compact+GAP:Infinity
   const pair=anchor&&columns>=2&&a.density==='compact'&&b?.density==='compact'&&a.compact>0&&b.compact>0&&total<=target+4&&target-total<=Math.max(70,target*.18)
   if(pair){lanes.push({indices:[cursor,cursor+1],height:total,pair:true});cursor+=2}
   else{lanes.push({indices:[cursor],height:a.natural,pair:false});cursor++}
  }
  // A tall anchor must actually be present in the constructed band.
  if(!lanes.some(l=>!l.pair&&cards[l.indices[0]].density==='tall')&&lanes.some(l=>l.pair)){
   cursor=initial;lanes.length=0
   while(cursor<cards.length&&lanes.length<columns){lanes.push({indices:[cursor],height:cards[cursor].natural,pair:false});cursor++}
  }
  const bandHeight=Math.max(...lanes.map(l=>l.height))
  lanes.forEach((lane,column)=>{
   const x=rail?railColumn+column:column,top=rail?0:bandTop
   if(lane.pair){
    const first=cards[lane.indices[0]].compact,second=cards[lane.indices[1]].compact
    const slack=Math.max(0,bandHeight-first-second-GAP)
    // Never create the very whitespace we set out to remove.
    if(slack>Math.max(80,bandHeight*.2)){
     result.push({index:lane.indices[0],column:x,top,height:first,compact:true},{index:lane.indices[1],column:x,top:top+first+GAP,height:second,compact:true})
    }else{
     const h=first+Math.floor(slack/2)
     result.push({index:lane.indices[0],column:x,top,height:h,compact:true},{index:lane.indices[1],column:x,top:top+h+GAP,height:bandHeight-h-GAP,compact:true})
    }
   }else result.push({index:lane.indices[0],column:x,top,height:lane.height,compact:false})
  })
  railColumn+=lanes.length;bandTop+=bandHeight+GAP
 }
 return result
}
type Shelf={parent:HTMLElement;frames:Set<HTMLElement>;width:number;observer:MutationObserver}
const shelves=new Map<HTMLElement,Shelf>(),owners=new WeakMap<HTMLElement,Shelf>(),pending=new Set<Shelf>()
let resize:ResizeObserver|undefined,raf=0
const clearFrame=(frame:HTMLElement)=>{delete frame.dataset.commercialCompact;for(const key of ['--ac-r3-column','--ac-r3-row','--ac-r3-height'])frame.style.removeProperty(key)}
function clearShelf(shelf:Shelf){delete shelf.parent.dataset.commercialDispatch;for(const key of ['--ac-r3-columns','--ac-r3-rows'])shelf.parent.style.removeProperty(key);shelf.frames.forEach(clearFrame)}
function schedule(shelf:Shelf){pending.add(shelf);if(!raf)raf=requestAnimationFrame(()=>{raf=0;const batch=[...pending];pending.clear();batch.forEach(s=>{if(shelves.get(s.parent)===s)layout(s)})})}
function layout(shelf:Shelf){
 const parent=shelf.parent
 if(!parent.isConnected)return
 const scroll=parent.scrollLeft
 clearShelf(shelf)
 const children=Array.from(parent.children).filter((node):node is HTMLElement=>node instanceof HTMLElement&&getComputedStyle(node).display!=='none')
 if(!children.length||!children.every(node=>shelf.frames.has(node)))return
 const style=getComputedStyle(parent)
 if(!['grid','inline-grid','flex','inline-flex'].includes(style.display))return
 const rail=['auto','scroll'].includes(style.overflowX)&&(style.display.includes('flex')?style.flexDirection==='row'||style.flexDirection==='row-reverse':style.gridAutoFlow.includes('column'))
 const width=parent.clientWidth-parseFloat(style.paddingLeft||'0')-parseFloat(style.paddingRight||'0')
 if(width<=0)return
 parent.dataset.commercialDispatch='natural'
 const cardWidth=children[0].getBoundingClientRect().width
 const columns=Math.max(1,Math.floor((width+GAP)/(cardWidth+GAP)+.02))
 // Keep existing single-column and narrow mobile shelf behavior.
 if(width<560||columns<2||children.length<3||cardWidth<220||cardWidth>460)return
 const natural=children.map(node=>Math.ceil(node.getBoundingClientRect().height))
 const densities=children.map(node=>(node.dataset.cardDensity||'medium') as Density)
 if(!densities.includes('tall')||densities.filter(v=>v==='compact').length<2)return
 // Compact candidate measurements use the same actual card width and all content.
 children.forEach((node,i)=>{if(densities[i]==='compact')node.dataset.commercialCompact='true'})
 const compact=children.map((node,i)=>densities[i]==='compact'?Math.ceil(node.getBoundingClientRect().height):0)
 children.forEach(clearFrame)
 const placements=dispatchCommercialCards(natural.map((height,i)=>({natural:height,compact:compact[i],density:densities[i]})),columns,rail)
 if(!placements.some(p=>p.compact))return
 const starts=[...new Set([0,...placements.flatMap(p=>[p.top,p.top+p.height])])].sort((a,b)=>a-b)
 const rows=starts.slice(1).map((end,i)=>(end-starts[i])+'px').join(' ')
 const laneCount=Math.max(...placements.map(p=>p.column))+1
 // Preserve native equal column widths, including incomplete last rows.
 parent.style.setProperty('--ac-r3-columns',rail?'repeat('+laneCount+', '+cardWidth+'px)':'repeat('+columns+', minmax(0,1fr))')
 parent.style.setProperty('--ac-r3-rows',rows)
 parent.dataset.commercialDispatch='stacked'
 placements.forEach(p=>{const node=children[p.index];node.style.setProperty('--ac-r3-column',String(p.column+1));node.style.setProperty('--ac-r3-row',(starts.indexOf(p.top)+1)+' / '+(starts.indexOf(p.top+p.height)+1));node.style.setProperty('--ac-r3-height',p.height+'px');if(p.compact)node.dataset.commercialCompact='true'})
 if(rail)parent.scrollLeft=scroll
}
export function registerCommercialCard(frame:HTMLElement){
 const parent=frame.parentElement;if(!parent)return()=>{}
 let shelf=shelves.get(parent)
 if(!shelf){
  const observer=new MutationObserver(()=>{const current=shelves.get(parent);if(current)schedule(current)})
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
