import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const load=p=>readFileSync(new URL('../../angelcare-marketplace/'+p,import.meta.url),'utf8');
const m='marketplace-imagery/',s='sanila-admin/imagery/';
test('SANILA directly mounts the one canonical Marketplace editor and batch components',()=>{
 const entry=load(s+'Studio.tsx'),batch=load(s+'BatchTools.tsx'),studio=load(m+'Studio.tsx');
 assert.match(entry,/from "\.\.\/\.\.\/marketplace-imagery\/Studio"/);
 assert.match(entry,/<NativeMarketplaceImageryStudio adapter=\{sanilaStudioAdapter\}/);
 assert.ok(entry.length<600);
 assert.match(batch,/marketplace-imagery\/BatchTools/);
 assert.match(studio,/<BatchTools adapter=\{adapter\}/);
 assert.match(studio,/<CopyPageImagery adapter=\{adapter\}/);
 for(const name of ['LiveDeliveryInspector','NativeImagePicker','Undo2','Redo2','resolveSlot','publicHostname','setDiscovered','processQueue'])assert.ok(studio.includes(name),name);
 assert.equal(load(s+'studio.module.css'),load(m+'studio.module.css'));
 assert.equal(load(s+'imagery.module.css'),load(m+'imagery.module.css'));
});
test('SANILA adapter isolates persistence, preview and page registry',()=>{
 const a=load(s+'StudioAdapter.ts'),c=load(s+'client.ts'),r=load(s+'Runtime.tsx'),v=load(s+'service.ts'),studio=load(m+'Studio.tsx');
 assert.match(a,/namespace:"sanila"/);assert.match(a,/sanila_imagery/);assert.match(a,/from "\.\/registry"/);
 assert.match(a,/\/angelcare-marketplace\/fr\/sanila/);assert.match(a,/routeSlug\(page\)/);
 assert.match(c,/\/admin\/sanila\/imagery/);assert.match(r,/\/public\/sanila\/imagery/);
 assert.match(r,/nextPlayableIndex/);assert.match(v,/reconcilePublishedImagery/);assert.match(v,/sanila-imagery-/);
 assert.match(studio,/namespace\+"\.imagery\.draft\.v1\."/);
 assert.match(studio,/namespace\+"-imagery-"/);
 assert.match(a,/languages:\["fr"\]/);
});
