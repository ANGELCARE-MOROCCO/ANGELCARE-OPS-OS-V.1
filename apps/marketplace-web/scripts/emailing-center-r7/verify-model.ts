import assert from 'node:assert/strict'
import {WORLDS,TABS,isWorld,readEmailCsv} from '../../angelcare-marketplace/emailing-center/model.ts'
assert.equal(WORLDS.length,4)
assert.equal(TABS.length,12)
assert.equal(WORLDS.find(w=>w.id==='jobkix')?.locale,'en')
assert.equal(isWorld('ops'),false)
assert.deepEqual(readEmailCsv('email\na@example.invalid\nb@example.invalid'),['a@example.invalid','b@example.invalid'])
assert.deepEqual(readEmailCsv('nom;courriel;langue\n"Test; Nom";a@example.invalid;fr'),['a@example.invalid'])
assert.deepEqual(readEmailCsv('\uFEFFEMAIL,nom\n"a@example.invalid","Test, Nom"'),['a@example.invalid'])
assert.throws(()=>readEmailCsv('name,city\nTest,Rabat'))
assert.throws(()=>readEmailCsv('email\n"unfinished'))
assert.throws(()=>readEmailCsv('email\n'))
console.log('R7_SOURCE_MODEL_VERIFICATION_PASS')
