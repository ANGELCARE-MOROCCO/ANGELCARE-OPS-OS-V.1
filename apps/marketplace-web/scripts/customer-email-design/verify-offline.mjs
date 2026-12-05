import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
registerHooks({resolve(specifier,context,nextResolve){try{return nextResolve(specifier,context)}catch(error){if(error.code==='ERR_MODULE_NOT_FOUND'&&specifier.startsWith('.')&&context.parentURL?.includes('/customer-email-design/')&&!/\.[a-z]+$/i.test(specifier))return nextResolve(specifier+'.ts',context);throw error}}})
const {composeCustomerEmail,customerEmailDefinitions}=await import('../../angelcare-marketplace/customer-commerce/customer-email-design/catalog.ts')
assert.equal(Object.keys(customerEmailDefinitions).length,73)
const {supplementalCustomerKeys,supplementalCustomerDefinitions}=await import('../../angelcare-marketplace/customer-commerce/customer-email-design/supplemental.ts')
assert.equal(new Set(supplementalCustomerKeys).size,51)
assert.equal(new Set(Object.values(supplementalCustomerDefinitions).flatMap(x=>x.intro)).size,153)
const {renderAuthCustomerEmail}=await import('../../angelcare-marketplace/customer-commerce/customer-email-design/auth.ts')
const verifyLayout=(html,locale)=>{
 assert(html.includes('dir="'+(locale==='ar'?'rtl':'ltr')+'"'))
 assert(html.includes('name="viewport"'))
 assert(html.includes('/brand/angelcare-pearl-rim-colour-r1.png'))
 assert(!/border-radius:\s*[1-9]/i.test(html))
 assert(!html.includes('bgcolor="#102d49"'))
 assert(html.includes('.ac-pad{padding:8px 8px!important}'))
}
let count=0
for(const [key,definition] of Object.entries(customerEmailDefinitions))for(const locale of ['fr','en','ar']){
 const message=composeCustomerEmail(key,{locale,origin:'https://my.angelcarehub.com',state:definition.states[0],reference:'OFFLINE-FIXTURE',evidenceReference:'OFFLINE-NO-REAL-EVENT',amount:0,currency:'MAD',scheduledAt:'2026-10-20T09:00:00Z',timeZone:'Africa/Casablanca',customerReply:'Offline fixture — no email is sent.'})
 assert(message.html.includes('dir="'+(locale==='ar'?'rtl':'ltr')+'"'))
 assert(message.html.includes('/brand/angelcare-pearl-rim-colour-r1.png'))
 verifyLayout(message.html,locale)
 assert(message.text.includes(message.subject));count++
}
for(const action of ['signup','recovery','magiclink','invite','email_change','reauthentication','password_changed_notification'])for(const locale of ['fr','en','ar']){
 const message=renderAuthCustomerEmail({locale,origin:'https://my.angelcarehub.com',action,subject:'OFFLINE-FIXTURE',intro:'OFFLINE-FIXTURE',buttonLabel:'Offline action',link:action==='reauthentication'?'':'https://my.angelcarehub.com/angelcare-marketplace/'+locale,codeLabel:'Offline code',code:action==='reauthentication'?'123456':'',security:'Offline only'})
 verifyLayout(message.html,locale);assert(message.text.includes('OFFLINE-FIXTURE'));count++
}
assert.equal(count,240)
const base={locale:'fr',origin:'https://my.angelcarehub.com',reference:'OFFLINE-FIXTURE',state:'pending',amount:20,currency:'MAD',evidenceReference:'OFFLINE-NO-REAL-EVENT'}
assert.throws(()=>composeCustomerEmail('payment_received',base));count++
assert.throws(()=>composeCustomerEmail('booking_confirmed',{...base,state:'confirmed'}));count++
assert.throws(()=>composeCustomerEmail('refund_recorded',{...base,state:'requested'}));count++
assert.throws(()=>composeCustomerEmail('support_reply',{...base,state:'replied'}));count++
console.log(`CUSTOMER_EMAIL_OFFLINE=${count}/${count} PASS`)
console.log('No network, database, SMTP, email, build or production changes. Terminal remains open.')
