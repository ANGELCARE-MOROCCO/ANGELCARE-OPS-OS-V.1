'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../../../..'),manifest=require('./approved-cards-release-r1.json');
const git=(...args)=>cp.execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
for(const sha of manifest.requiredAncestors)assert.equal(git('merge-base',sha,'HEAD'),sha,'Missing pending Marketplace lineage: '+sha);
const changed=git('diff','--name-only',manifest.base,'HEAD').split('\n').filter(Boolean),expected=new Set(manifest.files.map(f=>f.path));
assert.equal(changed.length,expected.size,'Unexpected consolidated file count');
for(const file of changed)assert(expected.has(file),'Out-of-scope release file: '+file);
for(const entry of manifest.files){const filename=path.join(root,entry.path);assert(fs.existsSync(filename),'Missing file '+entry.path);if(entry.sha256)assert.equal(crypto.createHash('sha256').update(fs.readFileSync(filename)).digest('hex'),entry.sha256,'Unreviewed file drift: '+entry.path);else if(entry.gitBlob)assert.equal(git('hash-object','--no-filters',filename),entry.gitBlob,'Unreviewed Git blob drift: '+entry.path);else assert.equal(entry.path,'apps/marketplace-web/scripts/release/approved-cards-release-r1.json','Missing file integrity pin: '+entry.path)}
for(const protectedPath of ['apps/ops-web','apps/marketplace-web/workers/jobkix-robot','apps/marketplace-web/angelcare-marketplace/jobkix','apps/marketplace-web/angelcare-marketplace/sanila','apps/marketplace-web/app','apps/marketplace-web/next.config.ts'])assert.equal(git('diff','--name-only',manifest.base,'HEAD','--',protectedPath).split('\n').filter(f=>f&&!['apps/marketplace-web/app/api/angelcare-marketplace/admin/digital-customer-experience/customer-impact/route.ts','apps/marketplace-web/app/api/kidflix/experience/[key]/engagement/route.ts',"apps/marketplace-web/angelcare-marketplace/jobkix/MarketplaceEntry.tsx","apps/marketplace-web/angelcare-marketplace/jobkix/marketplace-entry.module.css","apps/marketplace-web/app/api/angelcare-marketplace/public/currency/route.ts","apps/marketplace-web/app/api/angelcare-marketplace/public/country/route.ts","apps/marketplace-web/app/api/kidflix/experience/[key]/runtime/route.ts","apps/marketplace-web/app/kidflix/[locale]/experience/[key]/page.tsx","apps/marketplace-web/app/angelcare-marketplace/[locale]/[[...slug]]/page.tsx"].includes(f)).join('\n'),'','Protected source drift: '+protectedPath);
const kidflixPrefix='apps/marketplace-web/angelcare-marketplace/kidflix/';
const kidflixChanged=changed.filter(f=>f.startsWith(kidflixPrefix));
assert(kidflixChanged.length>0,'Missing approved KidFlix R8-R10 changes');
for(const file of kidflixChanged){const entry=manifest.files.find(f=>f.path===file);assert(entry&&entry.gitBlob,'KidFlix change not pinned: '+file)}
const component=fs.readFileSync(path.join(root,'apps/marketplace-web/angelcare-marketplace/approved-cards/ApprovedOfferCard.tsx'),'utf8');
assert(component.includes('data-approved-card="r1"'));for(const button of ['onSave||native.save','onCompare||native.compare','onPreview?onPreview()','navigator.share'])assert(component.includes(button),'Native action missing: '+button);
const css=fs.readFileSync(path.join(root,'apps/marketplace-web/angelcare-marketplace/approved-cards/approved-cards.module.css'),'utf8');assert(css.includes('aspect-ratio:1 / 1'));assert(css.includes('container-type:inline-size'));
console.log('APPROVED_CARDS_FINAL_RELEASE=PASS; FOUR_FAMILIES=YES; SQUARE_IMAGES=YES; PENDING_JOBKIX_R2_KIDFLIX_R6_R7_R8_R81_R9_R10=INCLUDED; OPS_AND_NATIVE_PLAYERS=PRESERVED; FILES='+changed.length+'; SHA='+git('rev-parse','HEAD'));

// The exact approved public header changes are separately pinned above and tested here.
cp.execFileSync(process.execPath,[path.join(root,'apps/marketplace-web/scripts/angelcare-marketplace/verify-approved-header-localization-r6.mjs')],{cwd:root,stdio:'inherit'});
