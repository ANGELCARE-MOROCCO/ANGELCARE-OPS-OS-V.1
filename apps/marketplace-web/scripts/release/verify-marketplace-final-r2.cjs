"use strict";
const assert = require('node:assert/strict');
const cp = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const manifest = require('./marketplace-final-r2.json');
const repo = path.resolve(__dirname, '../../../..');
const git = (...args) => cp.execFileSync('git', args, {cwd:repo, encoding:'utf8'}).trim();
const read = file => fs.readFileSync(path.join(repo,file),'utf8');
for (const commit of [manifest.base, manifest.candidate]) assert.equal(git('rev-parse',commit+'^{commit}'),commit);
const allowed = new Set([...manifest.sourceFiles.map(x=>x.path),...manifest.extraFiles]);
const changed = git('diff','--name-only',manifest.base,'HEAD').split('\n').filter(Boolean);
assert.equal(changed.length,allowed.size,'Incomplete or unexpected release file set');
for(const file of changed) assert(allowed.has(file),'Out-of-scope file: '+file);
for(const info of manifest.sourceFiles) {
  if(!manifest.overrides.includes(info.path)) assert.equal(git('rev-parse','HEAD:'+info.path), info.sha, 'Approved source drift: '+info.path);
}
for(const protectedPath of [
 'apps/ops-web',
 'apps/marketplace-web/angelcare-marketplace/jobkix/admin/robot',
 'apps/marketplace-web/angelcare-marketplace/jobkix/supply/robot',
 'apps/marketplace-web/workers/jobkix-robot',
 'apps/marketplace-web/deployment/jobkix-robot',
]) assert.equal(git('diff','--name-only',manifest.base,'HEAD','--',protectedPath),'','Protected source drift: '+protectedPath);
const app=read('.github/workflows/build-marketplace-ghcr-oneoff.yml');
const worker=read('.github/workflows/jobkix-supply-robot-r1.yml');
for(const source of [app,worker]) {
 assert(source.includes(manifest.branch),'Paired release build branch missing');
 assert(source.includes('verify-marketplace-final-r2.cjs'),'Final source authority gate missing');
}
for(const script of ['verify-homepage-payload-projection-r1.test.mjs','publisher-discovery-modern-r2.test.mjs','sitemap-seo-r6.test.cjs','presentation-routing.test.cjs']) assert(app.includes(script),'Missing combined gate: '+script);
for(const flag of ['ANGELCARE_HOMEPAGE_PAYLOAD_LITE_R1','ANGELCARE_PUBLISHER_DISCOVERY_R2']) assert(app.includes(flag+": 'disabled'"),'Optional feature build default changed');
assert(worker.includes('Verify native browser workflows, mobile and Arabic'));
assert(worker.includes('Verify actual Scrapling browser, HTTP lane, profiles and private service'));
assert.match(worker,/--entrypoint python.*-m robot\.smoke/);
console.log('MARKETPLACE_FINAL_R2_SOURCE_AUTHORITY=PASS; APPROVED_FILES='+manifest.sourceFiles.length+'; RELEASE_FILES='+changed.length+'; OPS_UNCHANGED=YES; ROBOT_CONTRACT_UNCHANGED=YES');
