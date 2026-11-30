"use strict";
/* Fail-closed provenance gate for the paired Marketplace + JobKix R2 release.
 * This supplements, never weakens, the consolidated Marketplace release gate.
 */
const assert = require("node:assert/strict");
const cp = require("node:child_process");
const path = require("node:path");
const root = path.resolve(__dirname, "../../../..");
const git = (...args) => cp.execFileSync("git", args, {cwd:root, encoding:"utf8"}).trim();
const base = "38adf88348643de73ac2a2072e6fce0d902ee387";
const prefix = "apps/marketplace-web/workers/jobkix-robot/";
const allowed = new Set([
  prefix+"robot/browser.py",
  prefix+"robot/request_policy.py",
  prefix+"tests/test_request_policy.py",
  "apps/marketplace-web/scripts/release/verify-jobkix-robot-r2-scope.cjs",
  ".github/workflows/jobkix-supply-robot-r1.yml",
  ".github/workflows/build-marketplace-ghcr-oneoff.yml",
]);
assert.equal(git("rev-parse",base+"^{commit}"),base,"Release baseline commit unavailable");
const ancestor=git("merge-base",base,"HEAD");
assert.equal(ancestor,base,"JobKix R2 branch must descend from deployed production commit");
const changes = git("diff","--name-status",base,"HEAD").split("\n").filter(Boolean);
assert(changes.length>=3 && changes.length<=allowed.size,"Unexpected JobKix release file count");
const changed = [];
for(const line of changes){
  const [status,filename,...rest] = line.split("\t");
  assert(["A","M"].includes(status),"Unsupported release change: "+line);
  assert(rest.length===0 && allowed.has(filename),"Out-of-scope release change: "+line);
  changed.push(filename);
}
for(const necessary of [prefix+"robot/browser.py",prefix+"robot/request_policy.py",prefix+"tests/test_request_policy.py"])
  assert(changed.includes(necessary),"Missing essential JobKix R2 change: "+necessary);
const head=git("rev-parse","HEAD");
const branch=process.env.GITHUB_HEAD_REF || process.env.GITHUB_REF_NAME || "";
assert(branch.startsWith("fix/jobkix-robot-") || branch === "release/angelcare-jobkix-r2-paired-20261130","Not an authorized JobKix paired release branch");
const diff=git("diff","--name-only",base,"HEAD","--","apps/marketplace-web/angelcare-marketplace","apps/marketplace-web/app","apps/marketplace-web/deployment","apps/ops-web");
assert.equal(diff,"","Marketplace app, data and OPS files must remain unchanged");
console.log("JOBKIX_R2_SOURCE_SCOPE=PASS; BASE="+base+"; HEAD="+head+"; FILES="+changed.length+"; MARKETPLACE_UNCHANGED=YES");
