import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { stripTypeScriptTypes } from "node:module";
import { execFileSync } from "node:child_process";

const root = process.argv[2] || new URL("../../../../", import.meta.url).pathname;
const storage=join(root,"apps/ops-web/lib/social-command/storage.ts");
const temp=mkdtempSync(join(tmpdir(),"ac-sc-r7-"));
try {
  for (const p of [
    "lib/social-command/storage.ts",
    "lib/social-command/repository.ts",
    "app/api/social-command/[...segments]/route.ts",
    "lib/social-command/media-vault.ts","lib/social-command/media-bulk-placement.ts","lib/social-command/media-placement-contract.ts"
  ]) {
    const stripped=stripTypeScriptTypes(readFileSync(join(root,"apps/ops-web",p),"utf8"),{mode:"strip"});
    const target=join(temp,"checked.mjs");
    writeFileSync(target,stripped);
    execFileSync(process.execPath,["--check",target]);
  }
  console.log("NON_TSX_SYNTAX_CHECK: PASS (6 modules)");
  let code=readFileSync(storage,"utf8")
    .replace('import { signCompact } from "@/lib/social-command/crypto"','const signCompact = () => "fixture-token"')
    .replace('import { cleanString } from "@/lib/social-command/db"','const cleanString = (value, max=10000) => String(value ?? "").trim().slice(0,max)');
  writeFileSync(join(temp,"storage.mjs"),stripTypeScriptTypes(code,{mode:"strip"}));
  process.env.SOCIAL_COMMAND_MEDIA_GATEWAY_PUBLIC_URL="https://fixture.invalid";
  const {verifyGatewayMedia}=await import(pathToFileURL(join(temp,"storage.mjs")));
  const id="7b106306-3f33-4aee-b8e7-190edcd888c9";
  const metadata={assetId:id,storageKey:"assets/fixture.png",safeFilename:"fixture.png",mimeType:"image/png",sizeBytes:100,sha256:"a".repeat(64),metadata:{fixture:true}};
  const response=(status=206, contentRange="bytes 0-0/100", mime="image/png", body=new Uint8Array([137]))=>new Response(body,{status,headers:{"content-range":contentRange,"content-type":mime}});
  let calls=0;
  globalThis.fetch=async(url,opts)=>{calls++;assert.equal(new URL(url).pathname,`/media/${id}/fixture.png`);assert.equal(opts.headers.Range,"bytes=0-0");assert.equal(opts.redirect,"manual");return response()};
  const verified=await verifyGatewayMedia(id,metadata);
  assert.equal(verified.size_bytes,100);
  assert.equal(verified.sha256_hash,"a".repeat(64));
  assert.equal(calls,1);
  for(const bad of [
    {...metadata,sha256:""},
    {...metadata,sizeBytes:0},
    {...metadata,storageKey:""},
    {...metadata,assetId:"wrong-id"},
    {...metadata,safeFilename:"../fixture.png"},
    {...metadata,mimeType:"text/html"}
  ]) await assert.rejects(()=>verifyGatewayMedia(id,bad));
  assert.equal(calls,1);
  for(const fixture of [
    ()=>response(404), ()=>response(200),
    ()=>response(206,"bytes 0-0/99"), ()=>response(206,"bytes 0-0/100","text/html"),
    ()=>response(206,"bytes 0-0/100","image/png",new Uint8Array([]))
  ]) {
    globalThis.fetch=async()=>fixture();
    await assert.rejects(()=>verifyGatewayMedia(id,metadata));
  }
  console.log("GATEWAY_VERIFICATION_FIXTURES: PASS (12 cases)");
  const contractPath=join(root,"apps/ops-web/lib/social-command/media-placement-contract.ts");
  writeFileSync(join(temp,"placement.mjs"),stripTypeScriptTypes(readFileSync(contractPath,"utf8"),{mode:"strip"}));
  const {parseMediaCampaignPlacement,effectiveMediaCampaignIds,collectionMatchesFormat,canonicalCollectionName}=await import(pathToFileURL(join(temp,"placement.mjs")));
  const second="8f7c51f9-1bc7-4934-bf5c-2b625b93bead";
  const placement=parseMediaCampaignPlacement({targets:[{campaignId:id,formats:["post","story","post"]},{campaignId:second,formats:[]},{campaignId:id,formats:["reel"]}],primaryCampaignId:second});
  assert.deepEqual(placement,{targets:[{campaignId:id,formats:["post","story","reel"]},{campaignId:second,formats:[]}],primaryCampaignId:second});
  assert.throws(()=>parseMediaCampaignPlacement({targets:[]}));
  assert.throws(()=>parseMediaCampaignPlacement({targets:[{campaignId:id,formats:["unknown"]}]}));
  assert.throws(()=>parseMediaCampaignPlacement({targets:[{campaignId:id,formats:[]}],primaryCampaignId:second}));
  assert.deepEqual(effectiveMediaCampaignIds({campaign_id:id,collections:[{campaign_id:second,status:"active"},{campaign_id:id,status:"active"},{campaign_id:"archived",status:"archived"}]}),[id,second]);
  assert.equal(collectionMatchesFormat("Campaign - Stories","story"),true);
  assert.equal(collectionMatchesFormat("Campaign - Stories","post"),false);
  assert.equal(canonicalCollectionName("Campaign","carousel"),"Campaign - Carousels");
  console.log("PLACEMENT_CONTRACT_FIXTURES: PASS (8 cases)");
  console.log("LIVE_NETWORK_REQUESTS: ZERO");
} finally { rmSync(temp,{recursive:true,force:true}); }
