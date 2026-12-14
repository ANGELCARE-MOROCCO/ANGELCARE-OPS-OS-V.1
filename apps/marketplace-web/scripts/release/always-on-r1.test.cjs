const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../../../..');
const here=__dirname;
const workflow=fs.readFileSync(path.join(root,'.github/workflows/build-marketplace-ghcr-oneoff.yml'),'utf8');
const publish=fs.readFileSync(path.join(here,'always-on-r1-publish.sh'),'utf8');
const host=path.join(root,'apps/marketplace-web/deployment/always-on-r1/host.sh');
const deploy=path.join(root,'apps/marketplace-web/deployment/always-on-r1/deploy.sh');
test('tracked source only and original Nixpacks, runtime and regression gates retained',()=>{
 assert.match(workflow,/git archive "\$TARGET_SHA" apps\/marketplace-web/);
 assert.match(workflow,/nixpacks build "\$MARKETPLACE_RELEASE_SOURCE"/);
 assert.match(workflow,/Verify compiled Marketplace route constitution/);
 assert.match(workflow,/Verify Marketplace runtime identity inside candidate image/);
 assert.match(workflow,/Verify universal KidFlix PDF delivery and canvas rendering/);
 assert.match(workflow,/Verify public Imagery Studio runtime recovery/);
});
test('promotion is opt-in, canonical, immutable, size and robot gated',()=>{
 for(const s of ['WORKER_PAIR_RECERTIFICATION_REQUIRED','IMAGE_SIZE_BUDGET_EXCEEDED','STALE_RELEASE_NOT_PROMOTED','ALIAS_DIGEST_MISMATCH','for alias in latest production','ALWAYS_ON_ENABLED','IMMUTABLE_IMAGE_PUSH=PASS']) assert.ok(publish.includes(s),s);
 assert.ok(publish.indexOf('push_retry "$ref"')<publish.indexOf('for alias in latest production'));
 assert.doesNotMatch(publish,/curl.*deploy|docker (system|image|volume) prune/);
});
test('scripts parse and host preparation does not remove or replace containers',()=>{
 for(const f of [path.join(here,'always-on-r1-publish.sh'),host,deploy]){
  const r=spawnSync('bash',['-n',f],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);
 }
 const s=fs.readFileSync(host,'utf8');
 assert.doesNotMatch(s,/docker (rm|stop|restart|system prune|volume prune)|systemctl (stop|restart)/);
 assert.match(s,/docker pull "\$repo:\$tag"/);
});

test('native consumer pins prepared SHA and refuses nonrolling configuration',()=>{
 const s=fs.readFileSync(deploy,'utf8');
 for(const x of ['APPLICATION_CHANGED_DURING_PULL','EXISTING_APPLICATION_NOT_HEALTHY','/api/health/ready','queue_application_deployment','PREVIOUS_REVISION','PUBLIC_PROBE_FAILURES','PUBLIC_REVISION_NOT_VERIFIED','--certified']) assert.ok(s.includes(x),x);
 assert.ok(s.indexOf('host.sh" prepare')<s.indexOf('queue_application_deployment'));
 assert.doesNotMatch(s,/docker (rm|stop|restart|system prune|volume prune)|systemctl (stop|restart)/);
 const timer=fs.readFileSync(path.join(path.dirname(deploy),'angelcare-always-on-r1.service'),'utf8');assert.match(timer,/ConditionPathExists=\/etc\/angelcare-always-on-r1\/CERTIFIED/);
});
