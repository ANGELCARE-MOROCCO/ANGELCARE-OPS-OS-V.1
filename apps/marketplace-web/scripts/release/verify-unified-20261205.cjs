'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'../../../..'),manifest=require('./unified-20261205.json');
const git=(...args)=>cp.execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:64*1024*1024}).trim();
for(const sha of manifest.requiredAncestors)assert.equal(git('merge-base',sha,'HEAD'),sha,'Missing required release lineage '+sha);
const changed=git('diff','--name-only',manifest.base,'HEAD').split('\n').filter(Boolean).sort();
const own='apps/marketplace-web/scripts/release/unified-20261205.json';
assert.deepEqual(changed,[...manifest.files.map(x=>x.path),own].sort(),'Unexpected unified release file delta');
for(const e of manifest.files){
 const record=git('ls-tree','HEAD','--',e.path);
 if(e.deleted){assert.equal(record,'','Deleted file remains '+e.path);continue}
 assert.equal(record.split(/\s+/)[2],e.blob,'Unreviewed git tree blob '+e.path);
 if(e.mode==='100644'||e.mode==='100755')assert.equal(git('hash-object','--no-filters',path.join(root,e.path)),e.blob,'Unreviewed checkout drift '+e.path);
}
const card=fs.readFileSync(path.join(root,'apps/marketplace-web/angelcare-marketplace/approved-cards/ApprovedOfferCard.tsx'),'utf8');
assert(card.includes('data-approved-card="r1"'));
for(const token of ['onSave||native.save','onCompare||native.compare','onPreview?onPreview()','navigator.share'])assert(card.includes(token),'Native action missing '+token);
const css=fs.readFileSync(path.join(root,'apps/marketplace-web/angelcare-marketplace/approved-cards/approved-cards.module.css'),'utf8');
assert(css.includes('aspect-ratio:1 / 1'));assert(css.includes('container-type:inline-size'));
console.log('ANGELCARE_UNIFIED_RELEASE_LINEAGE=PASS; FILES='+changed.length+'; SHA='+git('rev-parse','HEAD'));
cp.execFileSync(process.execPath,[path.join(root,'apps/marketplace-web/scripts/angelcare-marketplace/verify-approved-header-localization-r6.mjs')],{cwd:root,stdio:'inherit'});
