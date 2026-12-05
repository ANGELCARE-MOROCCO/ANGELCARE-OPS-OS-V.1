import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'
import vm from 'node:vm'
const read = p => fs.readFileSync(p, 'utf8')
const login = read('lib/carelink/mobile-login-session.ts')
const proxy = read('proxy.ts')
const admin = read('app/api/carelink/ops/agents/[id]/mobile-access/route.ts')
const guard = read('lib/carelink/mobile-auth.ts')
assert.ok(login.includes('credentialClient.auth.signInWithPassword'))
assert.ok(!login.includes('supabase.auth.signInWithPassword'))
assert.ok(proxy.includes("hasCookie(request, ['angelcare_ops_session'])"))
assert.ok(admin.includes('await requireCareLinkIdentityManager()'))
assert.ok(admin.includes('suspended_at:null'))
assert.ok(guard.includes('String(linkedUser.id) !== String(user.id)'))
assert.ok(!login.includes('.ilike('))
const exports = {}
const sandbox = { exports, console, require: () => ({}), Date, Map, Set, String, Number, Object, Array, Error, crypto: globalThis.crypto }
vm.runInNewContext(ts.transpileModule(login, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, sandbox)
const db = tables => ({from(table) { let rows = tables[table] || []; return {select(){return this},eq(key,value){rows=rows.filter(r=>r[key]===value);return this},limit(n){return Promise.resolve({data:rows.slice(0,n),error:null})}} }})
const a={id:1,caregiver_id:20,email:'a@example.test',username:'agent',login_identifier:'agent',auth_user_id:'auth-a',mobile_enabled:true,access_status:'active'}
const u={id:'legacy-id',email:a.email,username:a.email,role:'caregiver',status:'active'}
const client=db({carelink_agent_app_access:[a],app_users:[u],caregivers:[{id:20}]})
assert.equal((await exports.findCareLinkAccessForLoginIdentifier(client,'AGENT')).id,1)
assert.equal(await exports.findCareLinkAccessForLoginIdentifier(client,'%'),null)
assert.equal((await exports.findExistingMobileAppUser(client,'auth-a',a.email)).id,'legacy-id')
assert.equal((await exports.upsertCareLinkMobileAppUserFromAccess({supabase:client,authUserId:'auth-a',email:a.email,caregiverId:20})).id,'legacy-id')
await assert.rejects(()=>exports.findCareLinkAccessForLoginIdentifier(db({carelink_agent_app_access:[a,{...a,id:2}]}),'agent'), /review/)
await assert.rejects(()=>exports.upsertCareLinkMobileAppUserFromAccess({supabase:client,authUserId:'auth-a',email:a.email,caregiverId:22}), /review/)
await assert.rejects(()=>exports.upsertCareLinkMobileAppUserFromAccess({supabase:db({carelink_agent_app_access:[a],caregivers:[{id:20}],app_users:[{...u,status:'inactive'}]}),authUserId:'auth-a',email:a.email,caregiverId:20}), /inactive/)
await assert.rejects(()=>exports.findExistingMobileAppUser(db({app_users:[{...u,role:'admin'}]}),'auth-a',a.email), /review/)
console.log('CARELINK_AUTH_INTEGRITY_R1=PASS')
