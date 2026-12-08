export const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v)
type Account={email?:string|null;status?:string|null;email_verified_at?:string|null;display_name?:string|null;phone?:string|null;public_reference?:string|null}
type Identity={email?:string|null;verifiedAt?:string|null;bannedUntil?:string|null;pendingEmailChange?:boolean}|null
export function actionEligibility(c:Account,a:Identity){
 const allowed=Boolean(a?.email&&!a.pendingEmailChange&&(!a.bannedUntil||Date.parse(a.bannedUntil)<=Date.now())&&['active','pending_verification'].includes(c.status||''))
 const same=allowed&&!!c.email&&c.email.toLowerCase()===a?.email?.toLowerCase(),verified=Boolean(a?.verifiedAt),active=same&&verified&&c.status==='active'&&!!c.email_verified_at
 return {recover:active,resend:same&&!verified,magic:active,welcome:active,profile_reminder:active&&!!c.public_reference&&(!c.display_name?.trim()||!c.phone?.trim()),reconcile:allowed&&verified&&(!same||!c.email_verified_at),locale:['active','pending_verification'].includes(c.status||''),sync_auth_locale:active,suspend:c.status==='active',restore:c.status==='suspended'&&!!a?.verifiedAt&&!!c.email_verified_at&&c.email?.toLowerCase()===a.email?.toLowerCase()&&!a.pendingEmailChange&&(!a.bannedUntil||Date.parse(a.bannedUntil)<=Date.now()),review:true,request_email_change:active,cancel_email_change:true,dispatch:active,cancel:true} as Record<string,boolean>
}
export function templateClass(key:string){if(['welcome','profile_reminder'].includes(key))return 'independent';if(key==='marketplace_digest')return 'marketing_unavailable';if(['profile_updated','preferences_updated','new_device','account_closed','loyalty_updated'].includes(key))return 'account_event';return 'contextual'}

export const marketingEvents=['product_review','saved_available','basket_reminder','service_feedback','course_feedback','wishlist_price','personalized_offer','marketplace_digest'] as const
export function canDispatchNative(state:unknown,event:unknown){return ['queued','retry_wait'].includes(String(state))&&!marketingEvents.some(k=>k===event)}
