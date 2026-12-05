import test from 'node:test';
import assert from 'node:assert/strict';
import {PublicReadCache} from '../../angelcare-marketplace/jobkix/server/public-read-cache-r25.ts';
test('100 concurrent equivalent reads share one backend call',async()=>{
 const cache=new PublicReadCache();let calls=0;
 const load=async()=>{calls++;await new Promise(r=>setTimeout(r,10));return {items:[1]}};
 const results=await Promise.all(Array.from({length:100},()=>cache.read('public:worldwide',load)));
 assert.equal(calls,1);assert.equal(cache.snapshot().coalesced,99);assert(results.every(x=>x.items[0]===1));
});
test('expiry, bounded LRU and error recovery',async()=>{
 let time=0,calls=0;const cache=new PublicReadCache(5,2,1024,2,()=>time);const load=async()=>++calls;
 assert.equal(await cache.read('a',load),1);assert.equal(await cache.read('a',load),1);
 time=6;assert.equal(await cache.read('a',load),2);
 await cache.read('b',load);await cache.read('c',load);assert.equal(cache.snapshot().entries,2);
 assert.equal(await cache.read('a',load),5);
 await assert.rejects(cache.read('error',async()=>{throw Error('fixture')}));
 assert.equal(await cache.read('error',load),6);
});
test('large responses do not consume the memory cache',async()=>{
 const cache=new PublicReadCache(5000,2,1024);let calls=0;
 const load=async()=>{calls++;return 'x'.repeat(200)};
 await cache.read('big',load);await cache.read('big',load);
 assert.equal(calls,2);assert.equal(cache.snapshot().bytes,0);
});
