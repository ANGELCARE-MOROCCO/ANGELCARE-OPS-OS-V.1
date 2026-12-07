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
