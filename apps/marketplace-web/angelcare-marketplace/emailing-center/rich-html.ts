// Deliberately parse a small email-safe HTML vocabulary. Never execute imported markup.
const tags=new Set(['div','p','h1','h2','h3','strong','b','em','i','u','ul','ol','li','blockquote','table','tbody','thead','tr','td','th','span','a','br','hr','img'])
const voids=new Set(['br','hr','img'])
const escape=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')
function decode(s:string){return s.replace(/&(amp|lt|gt|quot|apos|nbsp|#39);/g,(_,key)=>({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:'\u00a0','#39':"'"}[key]||''))}
function link(value:string,image:boolean){
 const u=new URL(decode(value))
 if(u.protocol!=='https:'||u.username||u.password||(image&&u.origin!=='https://my.angelcarehub.com'))throw Error('R7_HTML_URL')
 return escape(u.href)
}
export function sanitizeRichHtml(source:string):string{
 if(!source.trim()||source.length>50000)throw Error('R7_HTML_LENGTH')
 const stack:string[]=[],pieces:string[]=[]
 let pos=0
 while(pos<source.length){
  if(source[pos]!=='<'){const next=source.indexOf('<',pos),end=next<0?source.length:next;pieces.push(escape(decode(source.slice(pos,end))));pos=end;continue}
  const end=source.indexOf('>',pos);if(end<0)throw Error('R7_HTML_TAG')
  const raw=source.slice(pos+1,end).trim(),m=/^(\/?)([a-z][a-z0-9]*)([\s\S]*)$/i.exec(raw)
  if(!m)throw Error('R7_HTML_TAG')
  const tag=m[2].toLowerCase(),attrs=m[3].trim().replace(/\/$/,'').trim()
  if(!tags.has(tag))throw Error('R7_HTML_TAG')
  if(m[1]){
   if(attrs||voids.has(tag)||stack.pop()!==tag)throw Error('R7_HTML_STRUCTURE')
   pieces.push('</'+tag+'>')
  }else{
   let attributes=''
   if(tag==='a'){
    const a=/^href\s*=\s*"([^"]+)"$/i.exec(attrs);if(!a)throw Error('R7_HTML_ATTRIBUTE')
    attributes=' href="'+link(a[1],false)+'"'
   }else if(tag==='img'){
    const a=/^src\s*=\s*"([^"]+)"\s+alt\s*=\s*"([^"]*)"$/i.exec(attrs);if(!a)throw Error('R7_HTML_ATTRIBUTE')
    attributes=' src="'+link(a[1],true)+'" alt="'+escape(decode(a[2]))+'" style="max-width:100%;height:auto"'
   }else if(attrs)throw Error('R7_HTML_ATTRIBUTE')
   pieces.push('<'+tag+attributes+'>');if(!voids.has(tag))stack.push(tag)
  }
  pos=end+1
 }
 if(stack.length)throw Error('R7_HTML_STRUCTURE')
 return pieces.join('')
}
export function nativeWrapper(source:string){
 if(source.split('{{native_content}}').length!==2)throw Error('R7_NATIVE_CONTENT_REQUIRED')
 // The marker must be a standalone text child (never a URL, attribute or heading).
 const sanitized=sanitizeRichHtml(source)
 if(!/(?:^|>)\s*\{\{native_content\}\}\s*(?:<|$)/.test(sanitized))throw Error('R7_NATIVE_CONTENT_REQUIRED')
 return sanitized
}
export function applyNativeWrapper<T extends {subject:string;html:string;text:string}>(mail:T,override:{subject:string;body_html:string;body_text:string}):T{
 const safe=nativeWrapper(override.body_html),m=/(<body\b[^>]*>)([\s\S]*)(<\/body>)/i.exec(mail.html)
 if(!m)throw Error('R7_NATIVE_LAYOUT_INVALID')
 return {...mail,subject:override.subject,html:mail.html.replace(m[0],()=>m[1]+safe.replace('{{native_content}}',()=>m[2])+m[3]),text:override.body_text.replace('{{native_content}}',()=>mail.text)}
}
