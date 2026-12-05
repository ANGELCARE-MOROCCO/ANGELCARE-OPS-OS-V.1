import {strict as assert} from 'node:assert'
import {calculateWholeUnitQuote} from '../angelcare-marketplace/one-world-currency/finance'
for(const [amount,rate,currency,expected] of [
 ['98.74','1','EUR','99.00'],['99','1','EUR','99.00'],['99.000000000001','1','EUR','100.00'],['1000','0.10956','USD','110.00'],['0','1','EUR','0.00'],['1','1.00001','JPY','2']
]) assert.equal(calculateWholeUnitQuote({amount,rate,currency}).amount,expected)
assert.throws(()=>calculateWholeUnitQuote({amount:'-1',rate:'1',currency:'EUR'}))
console.log('ONE_WORLD_R5_WHOLE_UNIT=PASS')
