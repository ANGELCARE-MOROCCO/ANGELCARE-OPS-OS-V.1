import assert from 'node:assert/strict'
import {kinds,parseCSV,encodeCSV,referenceValid,lookupKeys} from '../../angelcare-marketplace/bd-network/contract.ts'
import {BD_PRESETS,BD_MOTIONS} from '../../angelcare-marketplace/bd-network/visual.ts'
import {validFormula,defaultFormula,ruleProgress} from '../../angelcare-marketplace/bd-network/rules.ts'
assert.deepEqual(kinds,['product','service','academy','b2b'])
assert.equal(BD_PRESETS.length,337)
assert.equal(new Set(BD_PRESETS.map(x=>x.id)).size,337)
assert.equal(BD_MOTIONS.length,23)
const rows=[{title:'Titre, "quoted"',reference:'000100'},{title:'Titre, "quoted"',reference:'000200'}]
assert.deepEqual(parseCSV(encodeCSV(rows)),rows)
assert.equal(referenceValid('0'.repeat(64)),true)
assert.equal(referenceValid('0'.repeat(65)),false)
assert.throws(()=>parseCSV('title,reference\nhello,1e6'))
assert.deepEqual(lookupKeys('academy','10000000-0000-0000-0000-000000000003'),['academy:10000000-0000-0000-0000-000000000003'])
assert.equal(validFormula(defaultFormula()),true)
assert.equal(ruleProgress({started_at:'2026-12-01T00:00:00Z',ends_at:'2026-12-03T00:00:00Z',finished_at:'2026-12-02T00:00:00Z'},'2026-12-07T00:00:00Z'),50)
console.log('ANGELCARE_BD_NETWORK_R1_MODEL=PASS')

import {readFileSync} from 'node:fs'
import {BD_COUNTER_PRESETS,defaultCounters,validCounterMode,interpolateCounter,counterReels} from '../../angelcare-marketplace/bd-network/counter.ts'
assert.equal(BD_COUNTER_PRESETS.length,5)
assert.deepEqual(defaultCounters(),{catalogue:'none'})
assert.equal(validCounterMode('none'),true)
assert.equal(validCounterMode('invalid'),false)
for(const mode of ['count-up','ease-out'] as const){
 const from='0'+'9'.repeat(62),to='1'+'0'.repeat(63)
 for(const [a,b] of [[from,to],[to,from],['000001','000009'],['000009','000001'],['999999','01']]){
  assert.equal(interpolateCounter(a,b,0,mode),a)
  assert.equal(interpolateCounter(a,b,1,mode),b)
  let last=BigInt(a)
  for(let i=1;i<100;i++){const next=BigInt(interpolateCounter(a,b,i/100,mode));assert.ok(BigInt(b)>=BigInt(a)?next>=last&&next<=BigInt(b):next<=last&&next>=BigInt(b));last=next}
 }
}
for(const [mode,duration] of [['odometer',950],['staggered-roll',1850],['slot-machine',1950]] as const){
 const reels=counterReels('0'.repeat(64),'9'.repeat(64),mode)
 assert.equal(reels.length,64)
 assert.equal(reels.map(r=>r.digits.at(-1)).join(''),'9'.repeat(64))
 assert.equal(Math.max(...reels.map(r=>r.duration)),duration)
 assert.equal(counterReels('9999','001',mode).map(r=>r.digits.at(-1)).join(''),'001')
}
const badgeSource=readFileSync(new URL('../../angelcare-marketplace/bd-network/Badge.tsx',import.meta.url),'utf8')
assert.match(badgeSource,/<CounterValue key=\{signature\} value=\{value\} mode=\{mode\}/)
assert.doesNotMatch(badgeSource,/title=\{value\}|>BD \{value\}/)
assert.match(badgeSource,/role="img" aria-label=\{"BD reference "\+value\}/)
console.log('ANGELCARE_BD_NETWORK_COUNTER_R1_MODEL=PASS')

const cardSource=readFileSync(new URL('../../angelcare-marketplace/approved-cards/ApprovedOfferCard.tsx',import.meta.url),'utf8')
assert.match(cardSource,/<BDBadge kind=\{view.domain\} id=\{item.id\} card\/>/)
assert.equal((cardSource.match(/<BDBadge /g)||[]).length,1)
assert.match(badgeSource,/resolveBDPublicIdentity/)
assert.doesNotMatch(badgeSource,/\.from\("ac_bd_visual_public_r1"\)/)
for(const [domain,body] of [['product','ProductDetailBody'],['service','ServiceDetailBody'],['academy','CourseDetailBody'],['b2b','B2BDetailBody']]){const src=readFileSync(new URL('../../angelcare-marketplace/'+domain+'-commerce-experience/approved-detail/'+body+'.tsx',import.meta.url),'utf8');assert.match(src,new RegExp('<BDBadge kind="'+domain+'"[^>]*\\/>\\}\\s*<h1>'))}
console.log('ANGELCARE_BD_PUBLIC_IDENTITY_R2_SOURCE=PASS')
