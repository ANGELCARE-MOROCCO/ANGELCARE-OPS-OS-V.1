import {strict as assert} from 'node:assert'
import {calculateMadQuote} from '../angelcare-marketplace/one-world-currency/finance.ts'
const quote=(currency:string,targetPerUsd:string,upliftBp=0,mad='100')=>calculateMadQuote({mad,madPerUsd:'10',targetPerUsd,currency,upliftBp})
assert.equal(quote('USD','1').amount,'10.00')
assert.equal(quote('EUR','0.9',500).amount,'9.45')
assert.equal(quote('MAD','10').amount,'100.00')
assert.equal(quote('JPY','150').amount,'1500')
assert.equal(quote('KWD','0.3').amount,'3.000')
assert.equal(quote('USD','1',0,'0.05').amount,'0.01')
assert.throws(()=>quote('USD','0'))
assert.throws(()=>quote('USD','1',-10000))
console.log('ONE_WORLD_R4_FIXED_POINT_TESTS=PASS')
