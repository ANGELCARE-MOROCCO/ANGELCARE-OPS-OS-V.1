'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
// Explicit, reviewed integration exceptions. Six exact blobs from required
// ancestor e1490c2337fa; composed header from the attested unified 06d822a2d2fb.
// Cross-World R31: exact reviewed server-seeded currency shell from 993369a8a1f7.
// Never derive accepted hashes from the checkout or from an editable manifest.
const approved=Object.freeze({
  "angelcare-marketplace/public-universe/components/GlobalPublicShell.tsx": "10f4753722dd0dab9ef1a80d6bab051aa5cdeb1f",
  "angelcare-marketplace/customer-commerce/customer-auth.ts": "81fd92a9c3240a23cbb465060ed8a3ca0a2a186e",
  "angelcare-marketplace/customer-commerce/api-handlers.ts": "78e0110d3a75233ec2ad7a0f35af501e7f8f4112",
  "angelcare-marketplace/service-commerce-experience/approved-detail/ServiceDetailBody.tsx": "9aaaee04d33fbf9846dc2f74c948f05336551ab0",
  "angelcare-marketplace/service-commerce-experience/approved-detail/projection.ts": "79e023f091ec5b17e6c9254bd7e7ebf015202074",
  "angelcare-marketplace/atomic-offer-experience/selection.ts": "dcd8b0b3872f6da3bbcd1e6f847fbc0a8e360975",
  "angelcare-marketplace/approved-cards/ApprovedOfferCard.tsx": "d9d880ce446795ef6fb81f0df46ffbf8db18de4c"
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
