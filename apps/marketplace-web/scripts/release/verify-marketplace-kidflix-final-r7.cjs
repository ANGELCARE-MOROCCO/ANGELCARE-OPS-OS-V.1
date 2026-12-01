"use strict";
/* Final AngelCare Marketplace R6+R7 release attestation.
 * App-wide provenance gate: no unrelated products, robot or OPS changes.
 * Runs before compile and GHCR publication.
 */
const assert = require("node:assert/strict");
const cp = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "../../../..");
const git = (...args) => cp.execFileSync("git", args, {cwd: root, encoding: "utf8"}).trim();
const read = p => fs.readFileSync(path.join(root, p), "utf8");
const BASE = "3553e30490fc8d28f5051b41538e7a52aa51d117";
const BRANCH = "feat/kidflix-immersive-r7-preserve-native-20261130";
const allowed = new Set([
 ".github/workflows/build-marketplace-ghcr-oneoff.yml",
 ".github/workflows/kidflix-detail-horizontal-r6-verify.yml",
 ".github/workflows/kidflix-immersive-r7-verify.yml",
 "apps/marketplace-web/angelcare-marketplace/kidflix/Icons.tsx",
 "apps/marketplace-web/angelcare-marketplace/kidflix/detail/Detail.tsx",
 "apps/marketplace-web/angelcare-marketplace/kidflix/detail/shared.tsx",
 "apps/marketplace-web/angelcare-marketplace/kidflix/detail/workspace/Workspace.tsx",
 "apps/marketplace-web/angelcare-marketplace/kidflix/detail/workspace/immersive-policy.ts",
 "apps/marketplace-web/angelcare-marketplace/kidflix/detail/workspace/use-immersive-stage.ts",
 "apps/marketplace-web/angelcare-marketplace/kidflix/detail/workspace/workspace.module.css",
 "apps/marketplace-web/angelcare-marketplace/kidflix/journey/Tools.tsx",
 "apps/marketplace-web/angelcare-marketplace/kidflix/journey/journey.module.css",
 "apps/marketplace-web/scripts/verify-kidflix-detail-horizontal-r6.test.mjs",
 "apps/marketplace-web/scripts/verify-kidflix-immersive-r7.test.mjs",
 "apps/marketplace-web/scripts/release/verify-marketplace-kidflix-final-r7.cjs",
 "docs/releases/KIDFLIX_R7_IMMERSIVE_ACCEPTANCE_20261130.md",
]);
assert.equal(git("rev-parse",BASE+"^{commit}"), BASE, "Missing paired Marketplace+JobKix R2 base");
assert.equal(git("merge-base",BASE,"HEAD"), BASE, "Final candidate does not descend from paired source");
const ref = process.env.GITHUB_REF_NAME;
if (ref) assert.equal(ref, BRANCH, "Wrong release branch for this exact scope check");
const files = git("diff","--name-status", BASE, "HEAD").split("\n").filter(Boolean);
const changed = new Set();
for (const line of files) {
 const [status, filename, ...rest] = line.split("\t");
 assert(["A","M"].includes(status), "Unexpected delete or rename: "+line);
 assert.equal(rest.length, 0, "Unexpected rename or copies: "+line);
 assert(allowed.has(filename), "Out of release scope: "+filename);
 changed.add(filename);
}
for (const required of [
 "apps/marketplace-web/angelcare-marketplace/kidflix/detail/workspace/Workspace.tsx",
 "apps/marketplace-web/angelcare-marketplace/kidflix/detail/workspace/immersive-policy.ts",
 "apps/marketplace-web/angelcare-marketplace/kidflix/detail/workspace/use-immersive-stage.ts",
 "apps/marketplace-web/angelcare-marketplace/kidflix/journey/Tools.tsx",
 "apps/marketplace-web/scripts/verify-kidflix-immersive-r7.test.mjs",
 "apps/marketplace-web/scripts/verify-kidflix-detail-horizontal-r6.test.mjs",
]) assert(changed.has(required), "Missing final R6/R7 required source: "+required);
for (const protectedPath of [
 "apps/ops-web", "apps/marketplace-web/workers/jobkix-robot",
 "apps/marketplace-web/angelcare-marketplace/jobkix",
 "apps/marketplace-web/angelcare-marketplace/angelcare",
 "apps/marketplace-web/angelcare-marketplace/sanila",
 "apps/marketplace-web/app", "apps/marketplace-web/next.config.ts",
]) {
 const drift = git("diff","--name-only",BASE,"HEAD","--",protectedPath);
 assert.equal(drift,"","Protected non-KidFlix application changed: "+protectedPath);
}
const workspace = read("apps/marketplace-web/angelcare-marketplace/kidflix/detail/workspace/Workspace.tsx");
const detail = read("apps/marketplace-web/angelcare-marketplace/kidflix/detail/Detail.tsx");
const interactive = read("apps/marketplace-web/angelcare-marketplace/kidflix/detail/UniversalInteractivePlayer.tsx");
const related = read("apps/marketplace-web/angelcare-marketplace/kidflix/detail/DiscoveryRails.tsx");
const workflow = read(".github/workflows/build-marketplace-ghcr-oneoff.yml");
assert.equal((workspace.match(/data-native-player-persistent/g)||[]).length, 1, "Native player mount drift");
assert.equal((workspace.match(/data-kidflix-horizontal-experience/g)||[]).length, 1, "Single R6 tab bar drift");
assert.equal((detail.match(/<DiscoveryRails m=\{m\}/g)||[]).length,1, "Related rail duplicated");
assert(related.includes("<ResourceCard"), "Original recommendation card missing");
assert(interactive.includes('sandbox="allow-scripts"'), "Interactive sandbox weakened");
assert(interactive.includes("e.data?.channel!==channel"), "Interactive message channel weakened");
assert(workflow.includes(BRANCH), "Final image build branch not included");
for (const file of [
 "scripts/verify-kidflix-detail-horizontal-r6.test.mjs",
 "scripts/verify-kidflix-immersive-r7.test.mjs",
 "scripts/verify-kidflix-player-skill-r1.test.mjs",
]) assert(workflow.includes(file),"Missing KidFlix test in final image gate: "+file);
assert(workflow.includes('ANGELCARE_HOMEPAGE_PAYLOAD_LITE_R1: \'disabled\''), "Homepage feature flag drift");
assert(workflow.includes('ANGELCARE_PUBLISHER_DISCOVERY_R2: \'disabled\''), "Publisher feature flag drift");
console.log("ANGELCARE_MARKETPLACE_R6_R7_FINAL_SOURCE=PASS; BASE="+BASE+"; HEAD="+git("rev-parse","HEAD")+"; SCOPE_FILES="+changed.size+"; JOBKIX_AND_OTHERS_PRESERVED=YES");
