'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
// Explicit, reviewed integration exceptions. Six exact blobs from required
// ancestor e1490c2337fa; composed header from the attested unified 06d822a2d2fb.
// Cross-World R31: exact reviewed server-seeded currency shell from 993369a8a1f7.
// R6 customer challenge timing and BD catalogue badge-only additions:
// exact reviewed blobs from unified source 955e96ae0a80; all other pins unchanged.
// Dec 8 approved integration: BD badge placement (PR #64) and R8 customer email-correction entry (PR #70), reviewed against the consolidated b7762eb tree.
// Never derive accepted hashes from the checkout or from an editable manifest.
const approved=Object.freeze({
  "angelcare-marketplace/public-universe/components/GlobalPublicShell.tsx": "f8dadc461fe54f5e47042da91a8caac895ce361b",
  "angelcare-marketplace/customer-commerce/customer-auth.ts": "088a35fa93782d5e76f6a7ce05c52f937681b9fb",
  "angelcare-marketplace/customer-commerce/api-handlers.ts": "72d0519dceaa4a7c864404392af6967079beea11",
  "angelcare-marketplace/service-commerce-experience/approved-detail/ServiceDetailBody.tsx": "aac31f803d4dd719ee2872de2fa76be826d9491d",
  "angelcare-marketplace/service-commerce-experience/approved-detail/projection.ts": "79e023f091ec5b17e6c9254bd7e7ebf015202074",
  "angelcare-marketplace/atomic-offer-experience/selection.ts": "dcd8b0b3872f6da3bbcd1e6f847fbc0a8e360975",
  "angelcare-marketplace/approved-cards/ApprovedOfferCard.tsx": "51b24f4baac6453cb252b248f31f19dc06341ee4",
  "app/angelcare-marketplace/[locale]/account/page.tsx": "0c8b65f41b67109baf9f134758782b20e5ddd1bd"
});
function assertPreserved(root,file,expected,legacySource){
 const bytes=fs.readFileSync(path.join(root,file));
 const original=crypto.createHash('sha256').update(legacySource===undefined?bytes:legacySource).digest('hex');
 if(original===expected)return;
 if(Object.hasOwn(approved,file)){
  const blob=crypto.createHash('sha1').update(Buffer.from('blob '+bytes.length+'\0')).update(bytes).digest('hex');
  assert.equal(blob,approved[file],'Unreviewed integrated contract drift: '+file);
  return;
 }
 assert.equal(original,expected,file);
}
module.exports={assertPreserved};
