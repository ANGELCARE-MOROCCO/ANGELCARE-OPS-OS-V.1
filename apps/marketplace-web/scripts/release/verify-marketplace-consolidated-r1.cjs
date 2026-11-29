'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const cp=require('node:child_process')
const path=require('node:path')
const repo=path.resolve(__dirname,'../../../..')
const manifest=require('./marketplace-consolidated-source-r1.json')
const run=(...args)=>cp.execFileSync('git',args,{cwd:repo,encoding:'utf8'}).trim()
assert.equal(run('rev-parse',manifest.base+'^{commit}'),manifest.base,'base commit missing or wrong')
const expected=new Set([...manifest.sourceFiles.map(x=>x.path),
  '.github/workflows/marketplace-consolidated-source-r1.yml',
  'apps/marketplace-web/docs/MARKETPLACE_CONSOLIDATED_R1_20261129.md',
  'apps/marketplace-web/scripts/release/marketplace-consolidated-source-r1.json',
  'apps/marketplace-web/scripts/release/verify-marketplace-consolidated-r1.cjs'])
const actual=run('diff','--name-only',manifest.base,'HEAD').split('\n').filter(Boolean)
assert.equal(actual.length,expected.size,'Unexpected source file count')
for(const p of actual)assert(expected.has(p),'Out-of-scope change: '+p)
for(const info of manifest.sourceFiles){
  const sha=run('rev-parse','HEAD:'+info.path)
  if(!manifest.overrides.includes(info.path))assert.equal(sha,info.sha,'Source blob drift from PR #'+info.pr+': '+info.path)
}
const source=(p)=>fs.readFileSync(path.join(repo,p),'utf8')
const app=source('.github/workflows/build-marketplace-ghcr-oneoff.yml')
const worker=source('.github/workflows/jobkix-supply-robot-r1.yml')
const home=source('.github/workflows/angelcare-homepage-payload-integrity-r1.yml')
assert(app.includes(manifest.branch),'Marketplace build does not target integration branch')
assert(app.includes('verify-homepage-payload-projection-r1.test.mjs'),'Homepage tests missing from image gate')
assert(app.includes('publisher-discovery-modern-r2.test.mjs'),'Publisher tests missing from image gate')
assert(app.includes("ANGELCARE_HOMEPAGE_PAYLOAD_LITE_R1: 'disabled'"),'Homepage flag not off')
assert(app.includes("ANGELCARE_PUBLISHER_DISCOVERY_R2: 'disabled'"),'Publisher flag not off')
assert(worker.includes(manifest.branch),'JobKix worker image does not target integration branch')
assert(worker.includes('Verify native browser workflows, mobile and Arabic'),'JobKix browser tests missing')
assert(worker.includes('Verify actual Scrapling browser, HTTP lane, profiles and private service'),'JobKix Python tests missing')
assert(home.includes("github.head_ref != '"+manifest.branch+"'"),'Standalone PR strict scope not reconciled')
assert(source('apps/marketplace-web/app/robots.ts').includes('appendJobkixSitemap'),'JobKix robots lost')
assert(source('apps/marketplace-web/app/robots.ts').includes('buildRobots()'),'Web Presence robots lost')
assert(source('apps/marketplace-web/app/robots.ts').includes('/seo-power-sitemap.xml'),'SEO Power robots lost')
assert(source('apps/marketplace-web/angelcare-marketplace/studio-universal/StudioPublishedRenderer.tsx').includes("ANGELCARE_HOMEPAGE_PAYLOAD_LITE_R1"),'Homepage opt-in guard missing')
console.log('MARKETPLACE_CONSOLIDATED_R1_SOURCE_AUTHORITY=PASS; ORIGINAL_BLOBS='+manifest.sourceFiles.length+'; EXTRA_FILES=4; FILES='+actual.length)
