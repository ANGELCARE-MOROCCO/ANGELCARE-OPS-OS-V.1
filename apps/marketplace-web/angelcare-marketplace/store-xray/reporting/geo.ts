import {readFile,readdir} from 'node:fs/promises'
import {join} from 'node:path'
import type {Bundle,Section} from './model'
import {countryValues,layerAvailable,layerNames,region,regionNames} from './model'
import type {Layer,MapMode} from './contract'
type Point=number[]
type Feature={properties:{code?:string|null;name?:string};geometry:{type:string;coordinates:unknown}}
export type Assets={features:Feature[];flags:Record<string,string>;codes:string[]}
let pending:Promise<Assets>|undefined
export function assets(){return pending??=(async()=>{
 const base=join(process.cwd(),'public','angelcare-marketplace'),dir=join(base,'visitor-country','flags')
 const raw=JSON.parse(await readFile(join(base,'xray','world-r15.geojson'),'utf8')) as {features:Feature[]}
 if(!Array.isArray(raw.features)||raw.features.length<100)throw Error('GEOMETRY_UNAVAILABLE')
 const files=(await readdir(dir)).filter(f=>/^[a-z]{2}\.svg$/i.test(f)).sort()
 if(files.length<257)throw Error('FLAG_LIBRARY_INCOMPLETE')
 const flags:Record<string,string>={}
 await Promise.all(files.map(async f=>{flags[f.slice(0,2).toUpperCase()]=(await readFile(join(dir,f))).toString('base64')}))
 return {features:raw.features,flags,codes:Object.keys(flags).sort()}
 })().catch(e=>{pending=undefined;throw e})}
export const esc=(x:unknown)=>String(x??'N/D').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
const names=new Intl.DisplayNames(['fr'],{type:'region'})
export function countryName(c:string){if(c==='??')return 'Non résolu';try{return names.of(c)||c}catch{return c}}
export function flag(c:string,a:Assets){return a.flags[c]?'<img class="flag" alt="" src="data:image/svg+xml;base64,'+a.flags[c]+'">':'<svg class="flag" viewBox="0 0 16 12"><circle cx="8" cy="6" r="5" fill="none" stroke="#596879"/><path d="M3 6h10M8 1c-3 3-3 7 0 10 3-3 3-7 0-10" fill="none" stroke="#596879" stroke-width=".7"/></svg>'}
function rings(f:Feature):Point[][]{const c=f.geometry?.coordinates;if(f.geometry?.type==='Polygon')return (c as Point[][])||[];if(f.geometry?.type==='MultiPolygon')return ((c as Point[][][])||[]).flat();return []}
export function drawMap(b:Bundle,a:Assets,layer:Layer,mode:MapMode='world'){
 const current=countryValues(b.current,layer),old=b.compare?countryValues(b.compare,layer):new Map<string,number>(),change=mode==='change',available=layerAvailable(b.current,layer)&&(!change||!!b.compare&&layer!=='active'&&layerAvailable(b.compare,layer))
 const features=a.features.filter(f=>mode==='country'?f.properties.code===b.config.filters.country:mode==='world'||mode==='change'?true:region(f.properties.code||'')===mode)
 let minX=-180,maxX=180,minY=-60,maxY=84
 if(mode!=='world'&&mode!=='change'&&features.length){const pts=features.flatMap(rings).flat();if(pts.length){minX=180;maxX=-180;minY=90;maxY=-90;for(const p of pts){minX=Math.min(minX,p[0]);maxX=Math.max(maxX,p[0]);minY=Math.min(minY,p[1]);maxY=Math.max(maxY,p[1])}const dx=Math.max(1,(maxX-minX)*.08),dy=Math.max(1,(maxY-minY)*.08);minX-=dx;maxX+=dx;minY-=dy;maxY+=dy}}
 const W=760,H=320,scale=Math.min((W-12)/(maxX-minX),(H-12)/(maxY-minY)),x=(lon:number)=>(W-(maxX-minX)*scale)/2+(lon-minX)*scale,y=(lat:number)=>(H-(maxY-minY)*scale)/2+(maxY-lat)*scale
 const max=Math.max(1,...current.values(),...old.values()),dmax=Math.max(1,...[...new Set([...current.keys(),...old.keys()])].map(k=>Math.abs((current.get(k)||0)-(old.get(k)||0))))
 const paths=features.map(f=>{const c=f.properties.code||'??',n=current.get(c)||0,d=n-(old.get(c)||0),v=change?Math.abs(d):n,opacity=.18+.82*Math.log1p(v)/Math.log1p(change?dmax:max),fill=!available||v===0?'#e5ebef':change?(d<0?'#b73549':'#187b64'):'#176fa5';return '<path d="'+rings(f).map(r=>r.map((p,i)=>(i?'L':'M')+x(p[0]).toFixed(2)+','+y(p[1]).toFixed(2)).join(' ')+'Z').join(' ')+'" fill="'+fill+'" fill-opacity="'+(v&&available?opacity.toFixed(3):'1')+'" stroke="#8395a3" stroke-width=".35" fill-rule="evenodd"><title>'+esc(countryName(c))+' '+esc(available?(change?d:n):'N/D')+'</title></path>'}).join('')
 const polygonCodes=new Set(a.features.map(f=>f.properties.code)),outside=[...current].filter(([k])=>k!=='??'&&!polygonCodes.has(k)).reduce((n,[,v])=>n+v,0)
 return '<div class="map"><svg viewBox="0 0 760 320" role="img" aria-label="'+esc(layerNames[layer])+'"><rect width="760" height="320" fill="#f2f7fa"/>'+paths+'</svg><div class="mapnote"><b>'+esc(layerNames[layer])+'</b> · '+esc(regionNames[mode]||mode)+' · '+(available?(change?'Écart absolu: rouge baisse / vert hausse':'Intensité logarithmique: faible → forte'):'SOURCE / COMPARAISON INDISPONIBLE')+' · Non résolu '+esc(available?(current.get('??')||0):'N/D')+' · Hors polygones '+esc(available?outside:'N/D')+' · Natural Earth, frontières indicatives'+(!features.length?' · Aucun polygone pour ce territoire':'')+'</div></div>'
}
