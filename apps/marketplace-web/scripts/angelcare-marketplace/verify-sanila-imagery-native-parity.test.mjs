import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
const root=fileURLToPath(new URL('../../angelcare-marketplace/',import.meta.url))
const load=(p)=>readFileSync(join(root,p),'utf8')
const native='marketplace-imagery/',sanila='sanila-admin/imagery/'
test('SANILA uses identical native Studio and runtime CSS',()=>{for(const p of ['studio.module.css','imagery.module.css'])assert.equal(load(sanila+p),load(native+p))})
test('SANILA native capabilities and isolation',()=>{const s=load(sanila+'Studio.tsx'),r=load(sanila+'Runtime.tsx'),b=load(sanila+'BatchTools.tsx'),v=load(sanila+'service.ts');for(const name of ['LiveDeliveryInspector','CopyPageImagery','BatchTools','NativeImagePicker','Undo2','Redo2','resolveSlot','publicHostname','imageryPlacement','setDiscovered'])assert.ok(s.includes(name),name);assert.ok(s.includes('sanila.imagery.draft.v1.'));assert.ok(s.includes('sanila_imagery_publish'));assert.ok(!s.includes('angelcare_imagery_publish'));assert.ok(r.includes('nextPlayableIndex'));assert.ok(r.includes('/public/sanila/imagery?page='));assert.ok(r.includes('sanila-imagery-ready'));assert.ok(b.includes('hostChanged'));assert.ok(v.includes('reconcilePublishedImagery'));assert.ok(v.includes('sanila-imagery-'));assert.ok(v.includes('tenantId:null,territoryId:null'));assert.ok(v.includes('draftDigest'));assert.ok(v.includes('viewRecord'));})
