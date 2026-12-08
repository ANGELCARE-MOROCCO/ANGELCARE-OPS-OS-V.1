'use client'
import {useState,useEffect,useRef} from 'react'
import {useR7Language} from './i18n'
import type {World} from './model'
import {canDispatchNative} from './r8-contract'
import s from './r8.module.css'
type Row=Record<string,any>
const api='/api/angelcare-marketplace/admin/emailing-center/customer-operations'
const words:Record<string,[string,string,string]>={
 title:['COMMANDES CLIENT · R8','CUSTOMER OPERATIONS · R8','عمليات العملاء · R8'],
 search:['Email, nom, téléphone, référence, UUID, reçu','Email, name, phone, reference, UUID, receipt','البريد، الاسم، الهاتف، المرجع، المعرّف، الإيصال'],
 resolve:['Résoudre','Resolve','بحث'],refresh:['Actualiser le dossier','Refresh dossier','تحديث الملف'],
 identity:['Identité & rapprochement','Identity & reconciliation','الهوية والمطابقة'],actions:['Actions immédiates','Immediate actions','إجراءات فورية'],
 ledger:['Journal des communications natives','Native communication ledger','سجل المراسلات الأصلية'],
 receipts:['Reçus des commandes','Command receipts','إيصالات الأوامر'],matrix:['Matrice des modèles natifs','Native template matrix','مصفوفة القوالب الأصلية'],
 diagnostics:['Diagnostic & transport','Diagnostics & transport','التشخيص والنقل'],reason:['Motif opérationnel (sans secret)','Operational reason (no secrets)','سبب الإجراء (دون أسرار)'],
 execute:['Exécuter','Execute','تنفيذ'],preview:['Aperçu natif','Native preview','معاينة أصلية'],recover:['Récupération du mot de passe','Password recovery','استعادة كلمة المرور'],
 resend:['Renvoyer la confirmation','Resend confirmation','إعادة إرسال التأكيد'],magic:['Lien de connexion sécurisé','Secure sign-in link','رابط دخول آمن'],
 welcome:['Message de bienvenue','Welcome email','رسالة الترحيب'],profile_reminder:['Compléter le profil','Profile reminder','تذكير بإكمال الملف'],
 reconcile:['Rapprocher avec email Auth vérifié','Reconcile to verified Auth email','مطابقة البريد المؤكد في Auth'],
 locale:['Langue du profil Marketplace','Marketplace profile language','لغة ملف Marketplace'],
 dispatch:['Traiter maintenant (file native)','Dispatch now (native queue)','معالجة الآن (الطابور الأصلي)'],cancel:['Annuler avant envoi','Cancel before dispatch','إلغاء قبل الإرسال'],
 unknown:['État indéterminé : ne pas renvoyer sans rapprochement.','Unknown outcome: do not resend before reconciliation.','النتيجة غير مؤكدة: لا تعاود الإرسال قبل المطابقة.'],
 worlds:['Les répertoires sont séparés. Utiliser les onglets natifs du monde pour les opérations qui ne sont pas raccordées à R8.','Directories are separate. Use native world tabs for operations not connected to R8.','الأدلة منفصلة. استخدم تبويبات العالم الأصلية للعمليات غير المتصلة بـ R8.'],
 boundaries:['Adresse Auth : modification par le parcours sécurisé du client uniquement. Révocation distante des sessions et replay des événements commerciaux non disponibles ici.','Auth address changes require the customer’s secure flow. Remote session revocation and commercial event replay are not available here.','تغيير بريد Auth عبر مسار العميل الآمن فقط. إلغاء الجلسات عن بعد وإعادة أحداث التجارة غير متاحين هنا.'],
 status:['Reçu Auth ≠ acceptation SMTP ≠ livraison. Les messages indéterminés ne sont jamais rejoués automatiquement.','Auth receipt ≠ SMTP acceptance ≠ delivery. Unknown messages are never automatically replayed.','إيصال Auth لا يعني قبول SMTP أو التسليم. الرسائل غير المؤكدة لا تعاد تلقائياً.'],
 pending:['Traitement en cours','Processing','جاري المعالجة'],select:['Sélectionnez un compte','Select an account','اختر حساباً'],
 next:['Suivant','Next','التالي'],prev:['Précédent','Previous','السابق'],unavailable:['Non disponible','Unavailable','غير متاح'],
 native:['Ouvrir le dossier client natif','Open native customer dossier','فتح ملف العميل الأصلي'],authLedger:['Journal Auth natif (preuves disponibles)','Native Auth ledger (available evidence)','سجل Auth الأصلي (الأدلة المتاحة)'],review:['Consigner la revue (pas une preuve de livraison)','Record review (not delivery proof)','تسجيل المراجعة (ليس إثبات تسليم)'],suspend:['Suspendre accès Marketplace','Suspend Marketplace access','تعليق الوصول إلى Marketplace'],restore:['Restaurer une suspension R8','Restore an R8 suspension','استعادة الوصول المعلق عبر R8'],sync_auth_locale:['Synchroniser la langue Auth','Synchronize Auth locale','مزامنة لغة Auth']
}
const actions=['recover','resend','magic','welcome','profile_reminder','reconcile','locale','sync_auth_locale','suspend','restore']
const str=(v:unknown)=>v==null?'—':typeof v==='object'?JSON.stringify(v):String(v)
function Table({rows,onPick,keys}:{rows:Row[]|null|undefined;onPick?:(r:Row)=>void;keys?:string[]}){if(!rows)return <p>— N/D</p>;const cols=keys||Object.keys(rows[0]||{});return <div className={s.scroll}><table><thead><tr>{cols.map(k=><th key={k}>{k}</th>)}{onPick&&<th>→</th>}</tr></thead><tbody>{rows.map((r,i)=><tr key={r.id||r.key||i}>{cols.map(k=><td key={k}>{str(r[k])}</td>)}{onPick&&<td><button onClick={()=>onPick(r)}>→</button></td>}</tr>)}</tbody></table></div>}
export default function CustomerOperations({world,initialId,onNative}:{world:World;initialId?:string;onNative:()=>void}){
 const {language}=useR7Language(),tr=(k:string)=>words[k]?.[language==='en'?1:language==='ar'?2:0]||k
 const [query,setQuery]=useState(''),[rows,setRows]=useState<Row[]>([]),[total,setTotal]=useState(0),[offset,setOffset]=useState(0),[selected,setSelected]=useState<Row|null>(null),[d,setD]=useState<Row|null>(null),[ledgerOffset,setLedgerOffset]=useState(0),[action,setAction]=useState('recover'),[reason,setReason]=useState(''),[locale,setLocale]=useState('fr'),[mail,setMail]=useState<Row|null>(null),[reviewReceipt,setReviewReceipt]=useState<Row|null>(null),[result,setResult]=useState<Row|null>(null),[preview,setPreview]=useState<Row|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 const lock=useRef(false),requestKey=useRef<string|null>(null),alive=useRef(true)
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[])
 async function call(body:Row){const r=await fetch(api,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({world,...body}),cache:'no-store'});const j=await r.json();if(!r.ok)throw Error(j.error?.message||'HTTP '+r.status);return j.data}
 async function run(fn:()=>Promise<void>){if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await fn()}catch(e){if(alive.current)setError(String(e))}finally{lock.current=false;if(alive.current)setBusy(false)}}
 async function resolve(o=0){await run(async()=>{const r=await call({op:'resolve',query,offset:o});if(!alive.current)return;setRows(r.rows||[]);setTotal(r.total||0);setOffset(o);setSelected(null);setD(null);setResult(null);setPreview(null);setMail(null);requestKey.current=null})}
 async function load(id:string,o=0){const r=await call({op:'dossier',customerId:id,offset:o});if(!alive.current)return;setD(r);setSelected(r.account);setLedgerOffset(o);setLocale(r.account.preferred_locale||'fr')}
 useEffect(()=>{if(world==='angelcare'&&initialId)void run(()=>load(initialId))},[initialId])
 function pick(r:Row){if(lock.current)return;setReviewReceipt(null);setSelected(r);setD(null);setPreview(null);setResult(null);setMail(null);requestKey.current=null;if(world==='angelcare')void run(()=>load(String(r.id)))}
 function choose(a:string){setAction(a);setPreview(null);setResult(null);requestKey.current=null}
 const eligible=Boolean(d?.eligibility?.[action])&&(action==='review'?!!reviewReceipt:action==='dispatch'?!!mail&&canDispatchNative(mail.state,mail.event_type):action==='cancel'?!!mail&&['queued','retry_wait'].includes(mail.state):true)
 async function execute(){if(!d||!eligible||reason.trim().length<3)return;await run(async()=>{requestKey.current??=crypto.randomUUID();const argument=action==='reconcile'?String(d.auth.email).toLowerCase():action==='locale'?locale:action==='sync_auth_locale'?String(d.account.preferred_locale):action==='review'?String(reviewReceipt?.id||''):['dispatch','cancel'].includes(action)?String(mail?.id||''):'';const r=await call({op:'execute',customerId:d.account.id,action,argument,reason,requestId:requestKey.current});if(!alive.current)return;setResult(r);setPreview(null);setMail(null);setReason('');await load(d.account.id,ledgerOffset)})}
 async function showPreview(){if(!d)return;await run(async()=>{const r=await call({op:'preview',customerId:d.account.id,key:action});if(alive.current)setPreview(r)})}
 return <section className={s.root} dir={language==='ar'?'rtl':'ltr'} lang={language}><header><b>{tr('title')}</b><small>{world.toUpperCase()} · Native Auth / R2 / R7</small></header>
 <form className={s.bar} onSubmit={e=>{e.preventDefault();void resolve()}}><input aria-label={tr('search')} placeholder={tr('search')} value={query} disabled={busy} maxLength={320} onChange={e=>setQuery(e.target.value)}/><button disabled={busy||query.trim().length<3}>{tr('resolve')}</button>{busy&&<span role="status">{tr('pending')}</span>}</form>
 {error&&<p role="alert" className={s.error}>{error}</p>}
 {rows.length>0&&<><Table rows={rows} keys={world==='angelcare'?['public_reference','display_name','email','phone','status']:Object.keys(rows[0])} onPick={pick}/><div className={s.bar}><small>{offset+1}–{offset+rows.length} / {total}</small><button disabled={busy||offset===0} onClick={()=>void resolve(Math.max(0,offset-50))}>{tr('prev')}</button><button disabled={busy||offset+50>=total} onClick={()=>void resolve(offset+50)}>{tr('next')}</button></div></>}
 {world!=='angelcare'?<><h3>{tr('identity')}</h3>{selected&&<Table rows={[selected]}/>}<p>{tr('worlds')}</p><button onClick={onNative}>{tr('native')}</button></>:!d?<p>{tr('select')}</p>:<>
 <div className={s.split}><div><h3>{tr('identity')}</h3><Table rows={[d.account]}/><Table rows={d.auth?[d.auth]:[{status:d.authState}]}/><button disabled={busy} onClick={()=>void run(()=>load(d.account.id,ledgerOffset))}>{tr('refresh')}</button></div><div><h3>{tr('diagnostics')}</h3><Table rows={[d.transport]}/><Table rows={d.health}/><p>{tr('boundaries')}</p><button onClick={onNative}>{tr('native')}</button></div></div>
 <h3>{tr('actions')}</h3><div className={s.tiles}>{actions.map(a=><button key={a} disabled={busy||!d.eligibility[a]} data-active={action===a} onClick={()=>choose(a)}>{tr(a)}</button>)}</div>
 <div className={s.command}><b>{tr(action)}</b><span dir="ltr">{d.auth?.email||'—'}</span>{action==='locale'&&<select value={locale} disabled={busy} onChange={e=>{setLocale(e.target.value);requestKey.current=null}}>{['fr','en','ar'].map(l=><option key={l}>{l}</option>)}</select>}{mail&&<span dir="ltr">{mail.id} · {mail.state}</span>}{action==='review'&&reviewReceipt&&<span dir="ltr">{reviewReceipt.id}</span>}
 <input value={reason} disabled={busy} maxLength={500} placeholder={tr('reason')} onChange={e=>{setReason(e.target.value);requestKey.current=null}}/>
 {['welcome','profile_reminder'].includes(action)&&<button disabled={busy||!eligible} onClick={()=>void showPreview()}>{tr('preview')}</button>}
 <button disabled={busy||!eligible||reason.trim().length<3} onClick={()=>void execute()}>{tr('execute')}</button></div>
 {preview&&<div className={s.preview}><b>{preview.subject}</b><small>{preview.sender} → {preview.recipient} · {preview.locale} · R{preview.revision}</small><iframe title={tr('preview')} sandbox="" srcDoc={preview.html}/><details><summary>TEXT</summary><pre>{preview.text}</pre></details></div>}
 {result&&<div role="status" className={s.receipt}><b>{str(result.receipt?.state)}</b> · {str(result.receipt?.id)} · {str(result.mail?.state)} · {str(result.diagnostic||result.receipt?.result_code)}{['unknown','reserved'].includes(result.receipt?.state)&&<p>{tr('unknown')}</p>}</div>}
 <h3>{tr('ledger')}</h3><Table rows={d.mail} keys={['id','event_type','state','attempts','error_code','provider_message_id','r8_recipient_at_dispatch','r8_template_revision','r8_dispatch_locale','created_at']} onPick={r=>{if(lock.current)return;setMail(r);choose('dispatch')}}/>
 {mail&&<div className={s.bar}><b>{mail.event_type} · {mail.state}</b><button disabled={busy||!canDispatchNative(mail.state,mail.event_type)||!d.eligibility.dispatch} onClick={()=>choose('dispatch')}>{tr('dispatch')}</button><button disabled={busy||!['queued','retry_wait'].includes(mail.state)} onClick={()=>choose('cancel')}>{tr('cancel')}</button></div>}
 <h3>{tr('authLedger')}</h3><Table rows={d.authHistory} keys={['id','action','recipient_slot','recipient','locale','state','attempts','last_error_code','provider_message_id','created_at']}/><h3>{tr('receipts')}</h3><Table rows={d.commands} keys={['id','operation','state','actor','recipient','previous_recipient','result_code','mail_id','created_at']} onPick={r=>{if(lock.current||!['reserved','unknown'].includes(r.state)||!['recover','resend','magic','sync_auth_locale'].includes(r.operation)||Date.now()-Date.parse(r.updated_at)<300000)return;setReviewReceipt(r);setMail(null);choose('review')}}/><div className={s.bar}><small>{ledgerOffset+1} · {d.mailTotal??'N/D'} / {d.commandTotal??'N/D'}</small><button disabled={busy||!ledgerOffset} onClick={()=>void run(()=>load(d.account.id,Math.max(0,ledgerOffset-50)))}>{tr('prev')}</button><button disabled={busy||ledgerOffset+50>=Math.max(d.mailTotal||0,d.commandTotal||0,d.authTotal||0)} onClick={()=>void run(()=>load(d.account.id,ledgerOffset+50))}>{tr('next')}</button></div>
 <h3>{tr('matrix')}</h3><Table rows={d.matrix}/><p>{tr('status')}</p>
 </>}
 </section>
}
