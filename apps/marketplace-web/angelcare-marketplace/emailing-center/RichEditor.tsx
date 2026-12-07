'use client'
import {useEffect,useMemo,useRef,useState} from 'react'
import {Bold,Italic,Heading2,List,Code,Eye,Upload,Link2,PanelTop,ImagePlus,Plus} from 'lucide-react'
import {sanitizeRichHtml} from './rich-html'
import {useR7Language} from './i18n'
import s from './workspace.module.css'
const allowed=new Set(['div','p','h1','h2','h3','strong','b','em','i','u','ul','ol','li','blockquote','table','tbody','thead','tr','td','th','span','a','br','hr','img'])
const skip=new Set(['script','style','iframe','object','embed','svg','form','input','button','meta','link','video','audio'])
const esc=(x:string)=>x.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
function normalize(raw:string){
 const tpl=document.createElement('template');tpl.innerHTML=raw
 function walk(n:Node):string{
  if(n.nodeType===Node.TEXT_NODE)return esc(n.textContent||'')
  if(n.nodeType!==Node.ELEMENT_NODE)return ''
  const el=n as Element,tag=el.tagName.toLowerCase();if(skip.has(tag))return ''
  const inner=Array.from(el.childNodes).map(walk).join('')
  if(!allowed.has(tag))return inner
  if(tag==='br'||tag==='hr')return '<'+tag+'>'
  if(tag==='a'){try{const u=new URL(el.getAttribute('href')||'');if(u.protocol==='https:'&&!u.username&&!u.password)return '<a href="'+esc(u.href)+'">'+inner+'</a>'}catch{}return inner}
  if(tag==='img'){try{const u=new URL(el.getAttribute('src')||'');if(u.origin==='https://my.angelcarehub.com'&&!u.username&&!u.password)return '<img src="'+esc(u.href)+'" alt="'+esc(el.getAttribute('alt')||'')+'">'}catch{}return ''}
  return '<'+tag+'>'+inner+'</'+tag+'>'
 }
 return Array.from(tpl.content.childNodes).map(walk).join('')
}
export default function RichEditor({value,onChange,placeholder='HTML',native=false}:{value:string;onChange:(v:string)=>void;placeholder?:string;native?:boolean}){
 const {t,language}=useR7Language(),[mode,setMode]=useState<'visual'|'source'>('visual'),[importError,setImportError]=useState('')
 const area=useRef<HTMLTextAreaElement>(null),visual=useRef<HTMLDivElement>(null),range=useRef<Range|null>(null)
 const preview=useMemo(()=>{try{return {html:value.trim()?sanitizeRichHtml(value):'',error:''}}catch{return {html:'',error:'HTML non valide ou élément non pris en charge.'}}},[value])
 useEffect(()=>{if(mode==='visual'&&visual.current&&document.activeElement!==visual.current)visual.current.innerHTML=preview.html},[mode,preview.html])
 function sync(){if(visual.current)onChange(normalize(visual.current.innerHTML))}
 function remember(){const sel=window.getSelection();if(sel?.rangeCount&&visual.current?.contains(sel.anchorNode))range.current=sel.getRangeAt(0).cloneRange()}
 function wrap(open:string,close:string){
  if(mode==='source'){const field=area.current,start=field?.selectionStart??value.length,end=field?.selectionEnd??start;onChange(value.slice(0,start)+open+value.slice(start,end)+close+value.slice(end));field?.focus();return}
  const box=visual.current;if(!box)return
  const selection=window.getSelection();const chosen=range.current&&box.contains(range.current.commonAncestorContainer)?range.current:document.createRange()
  if(!range.current||!box.contains(range.current.commonAncestorContainer)){chosen.selectNodeContents(box);chosen.collapse(false)}
  const selected=chosen.extractContents(),container=document.createElement('div');container.append(selected)
  const html=normalize(open+container.innerHTML+close);const frag=chosen.createContextualFragment(html);const tail=frag.lastChild;chosen.insertNode(frag);if(tail)chosen.setStartAfter(tail);chosen.collapse(true);selection?.removeAllRanges();selection?.addRange(chosen);box.focus();remember();sync()
 }
 async function importFile(file:File|null){
  if(!file)return
  try{if(file.size>50000)throw Error();const html=normalize(await file.text());const result=native&&!html.includes('{{native_content}}')?html+'<div>{{native_content}}</div>':html;sanitizeRichHtml(result);onChange(result);if(visual.current)visual.current.innerHTML=result;setImportError('')}
  catch{setImportError('HTML non valide ou élément non pris en charge.')}
 }
 const choose=(fr:string,en:string,ar:string)=>language==='ar'?ar:language==='en'?en:fr
 return <div className={s.richEditor}><div className={s.inline}>
 <button type="button" data-active={mode==='visual'} onClick={()=>setMode('visual')}><PanelTop size={14}/>{choose('Visuel','Visual','مرئي')}</button>
 <button type="button" data-active={mode==='source'} onClick={()=>setMode('source')}><Code size={14}/>HTML</button>
 <button type="button" title={t('Gras')} onMouseDown={e=>e.preventDefault()} onClick={()=>wrap('<strong>','</strong>')}><Bold size={15}/></button>
 <button type="button" title={t('Italique')} onMouseDown={e=>e.preventDefault()} onClick={()=>wrap('<em>','</em>')}><Italic size={15}/></button>
 <button type="button" title={t('Titre')} onMouseDown={e=>e.preventDefault()} onClick={()=>wrap('<h2>','</h2>')}><Heading2 size={15}/></button>
 <button type="button" title={t('Liste')} onMouseDown={e=>e.preventDefault()} onClick={()=>wrap('<ul><li>','</li></ul>')}><List size={15}/></button>
 <button type="button" title={t('Lien HTTPS')} onMouseDown={e=>e.preventDefault()} onClick={()=>wrap('<a href="https://my.angelcarehub.com">','</a>')}><Link2 size={15}/></button>
 {native&&<button type="button" onClick={()=>onChange(value+'<div>{{native_content}}</div>')}><Plus size={13}/>{choose('Contenu natif','Native content','المحتوى الأصلي')}</button>}
 <label className={s.importHtml}><Upload size={14}/> HTML<input type="file" accept=".html,.htm,text/html" onChange={e=>void importFile(e.target.files?.[0]||null)}/></label>
 </div>{importError&&<p className={s.notice}>{t(importError)}</p>}<div className={s.richSplit}><div><small>{mode==='visual'?<PanelTop size={13}/>:<Code size={13}/>} {mode==='visual'?choose('Éditeur visuel','Visual editor','محرر مرئي'):t('Source HTML')}</small>
 {mode==='source'?<textarea ref={area} aria-label={t('Source HTML')} rows={9} value={value} placeholder={placeholder} onChange={e=>onChange(e.target.value)} maxLength={50000}/>:<div ref={visual} className={s.visualEditor} contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label={choose('Éditeur visuel','Visual editor','محرر مرئي')} onInput={()=>{remember();sync()}} onMouseUp={remember} onKeyUp={remember} onBlur={sync} onDrop={e=>e.preventDefault()} onClick={e=>{if((e.target as HTMLElement).closest('a'))e.preventDefault()}} onPaste={e=>{e.preventDefault();const raw=e.clipboardData.getData('text/html'),plain=e.clipboardData.getData('text/plain');const safe=raw?normalize(raw):esc(plain).replace(/\n/g,'<br>');const sel=window.getSelection();if(!sel?.rangeCount||!visual.current?.contains(sel.anchorNode))return;const r=sel.getRangeAt(0);r.deleteContents();const f=r.createContextualFragment(safe);const tail=f.lastChild;r.insertNode(f);if(tail)r.setStartAfter(tail);r.collapse(true);sel.removeAllRanges();sel.addRange(r);remember();sync()}}/>}
 </div><div><small><Eye size={13}/> {t('Aperçu')}</small>{preview.error?<p className={s.notice}>{t(preview.error)}</p>:<iframe title={t('Aperçu HTML')} sandbox="" srcDoc={'<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src https://my.angelcarehub.com; style-src \'unsafe-inline\'"><body dir="'+(language==='ar'?'rtl':'ltr')+'" style="font-family:Arial;padding:8px;color:#081c48">'+preview.html+'</body>'}/>}</div></div><small>{t('Import : structure, texte, liens HTTPS et images officielles. Styles et scripts externes non conservés.')}</small></div>
}
