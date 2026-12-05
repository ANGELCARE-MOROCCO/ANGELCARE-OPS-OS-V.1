import test from 'node:test';
import assert from 'node:assert/strict';
import {LIBRARY_R29,libraryStrategy,canonicalSourceUrl} from '../../angelcare-marketplace/jobkix/supply/robot/library-r29.ts';
test('36 unique preinstalled strategies with translations and explicit dispatch modes',()=>{
 assert.equal(LIBRARY_R29.length,36);
 assert.equal(new Set(LIBRARY_R29.map(x=>x.id)).size,36);
 assert.equal(libraryStrategy('auto').mode,'discovery');
 assert.equal(libraryStrategy('apply').mode,'recovery');
 assert.equal(libraryStrategy('scroll').mode,'saved');
 assert(LIBRARY_R29.every(x=>x.en&&x.fr&&x.ar));
});
test('URL-only registration canonicalizes public website inputs and rejects credentials, local addresses and tokens',()=>{
 assert.equal(canonicalSourceUrl('school.org/careers#jobs'),'https://school.org/careers');
 for(const x of ['http://127.0.0.1','http://localhost','https://user:secret@school.org','https://school.org/?token=x','https://foo.internal','ftp://school.org'])assert.throws(()=>canonicalSourceUrl(x));
});
