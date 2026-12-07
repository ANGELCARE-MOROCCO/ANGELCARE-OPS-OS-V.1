'use client'
import {useMemo,useRef} from 'react'
import {Bold,Italic,Heading2,List,Code,Eye,Upload,Link2} from 'lucide-react'
import {sanitizeRichHtml} from './rich-html'
import s from './workspace.module.css'
import {useR7Language} from './i18n'
export default function RichEditor({value,onChange,placeholder='HTML',native=false}:{value:string;onChange:(v:string)=>void;placeholder?:string;native?:boolean}){
 const {t}=useR7Language()
 const area=useRef<HTMLTextAreaElement>(null)
 const preview=useMemo(()=>{try{return {html:value.trim()?sanitizeRichHtml(value):'',error:''}}catch{return {html:'',error:'HTML non valide ou élément non pris en charge.'}}},[value])
 function wrap(open:string,close:string){const field=area.current,start=field?.selectionStart??value.length,end=field?.selectionEnd??start;onChange(value.slice(0,start)+open+value.slice(start,end)+close+value.slice(end));field?.focus()}
 async function importFile(file:File|null){if(!file)return;if(file.size>50000)return;const raw=await file.text();const doc=new DOMParser().parseFromString(raw,'text/html')
  const allowed=new Set(['div','p','h1','h2','h3','strong','b','em','i','u','ul','ol','li','blockquote','table','tbody','thead','tr','td','th','span','a','br','hr','img'])
  const skip=new Set(['script','style','iframe','object','embed','svg','form','input','button','meta','link','video','audio'])
  const esc=(x:string)=>x.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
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
  const html=Array.from(doc.body.childNodes).map(walk).join('')
  onChange(native&&!html.includes('{{native_content}}')?html+'<div>{{native_content}}</div>':html)
 }
 return <div className={s.richEditor}><div className={s.inline}><button type="button" title={t("Gras")} onClick={()=>wrap('<strong>','</strong>')}><Bold size={15}/></button><button type="button" title={t("Italique")} onClick={()=>wrap('<em>','</em>')}><Italic size={15}/></button><button type="button" title={t("Titre")} onClick={()=>wrap('<h2>','</h2>')}><Heading2 size={15}/></button><button type="button" title={t("Liste")} onClick={()=>wrap('<ul><li>','</li></ul>')}><List size={15}/></button><button type="button" title={t("Lien HTTPS")} onClick={()=>wrap('<a href="https://my.angelcarehub.com">','</a>')}><Link2 size={15}/></button><label className={s.importHtml}><Upload size={14}/> HTML<input type="file" accept=".html,.htm,text/html" onChange={e=>void importFile(e.target.files?.[0]||null)}/></label></div><div className={s.richSplit}><div><small><Code size={13}/>{t("Source HTML")}</small><textarea ref={area} aria-label={t("Source HTML")} rows={9} value={value} placeholder={placeholder} onChange={e=>onChange(e.target.value)} maxLength={50000}/></div><div><small><Eye size={13}/>{t("Aperçu")}</small>{preview.error?<p className={s.notice}>{t(preview.error)}</p>:<iframe title={t("Aperçu HTML")} sandbox="" srcDoc={'<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src https://my.angelcarehub.com; style-src \'unsafe-inline\'"><body style="font-family:Arial;padding:8px;color:#081c48">'+preview.html+'</body>'}/>}</div></div><small>{t("Import : structure, texte, liens HTTPS et images officielles. Styles et scripts externes non conservés.")}</small></div>
}
