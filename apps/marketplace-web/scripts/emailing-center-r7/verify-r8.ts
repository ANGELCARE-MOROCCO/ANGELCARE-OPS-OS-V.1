import assert from 'node:assert/strict'
import {actionEligibility,templateClass,uuid,canDispatchNative} from '../../angelcare-marketplace/emailing-center/r8-contract.ts'
const c={email:'customer@example.invalid',status:'active',email_verified_at:'2026-12-01',display_name:'Test',phone:null,public_reference:'AC-TEST'}
const a={email:c.email,verifiedAt:'2026-12-01'}
assert.equal(actionEligibility(c,a).recover,true)
assert.equal(actionEligibility(c,a).profile_reminder,true)
assert.equal(actionEligibility({...c,phone:'+123456789'},a).profile_reminder,false)
assert.equal(actionEligibility({...c,status:'suspended'},a).magic,false)
assert.equal(actionEligibility(c,{...a,email:'different@example.invalid'}).welcome,false)
assert.equal(actionEligibility(c,{...a,email:'different@example.invalid'}).reconcile,true)
assert.equal(actionEligibility(c,{...a,pendingEmailChange:true}).reconcile,false)
assert.equal(actionEligibility(c,{...a,verifiedAt:null}).recover,false)
assert.equal(actionEligibility({...c,status:'pending_verification'},{...a,verifiedAt:null}).resend,true)
assert.equal(actionEligibility(c,{...a,bannedUntil:'2099-01-01'}).welcome,false)
assert.equal(templateClass('payment_received'),'contextual')
assert.equal(templateClass('marketplace_digest'),'marketing_unavailable')
assert.equal(templateClass('welcome'),'independent')
assert.equal(uuid('not-a-uuid'),false)
console.log('AC_EMAILING_CENTER_R8_ELIGIBILITY_PASS')

assert.equal(canDispatchNative('queued','marketplace_digest'),false)
assert.equal(canDispatchNative('delivery_unknown','welcome'),false)
assert.equal(canDispatchNative('retry_wait','welcome'),true)
