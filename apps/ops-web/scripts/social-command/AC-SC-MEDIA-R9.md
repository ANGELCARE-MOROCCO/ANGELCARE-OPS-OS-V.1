# AngelCare Social Command media continuity R9

Scope: Social Command media vault, existing AngelCare publication worker,
native media gateway and matching AngelCare n8n autopilot graphs only.
Home & Family Solutions Posts and Stories are an acceptance case, not an
allowlist. Existing and new campaigns/collections/assignments are resolved
dynamically. No automatic cross-campaign assignments.

## Release order (not executed)

1. Confirm the live AngelCare WSL Supabase schema and function definitions
   match the migration contracts; snapshot existing definitions and grants.
   Apply the continuity SQL and then native authority SQL in that database,
   not VoltHub's Coolify Supabase. Both files include transactional guards.
2. Qualify the dedicated Windows Social Command gateway offline with FFmpeg
   installed and adequate storage. Replace only its own server implementation.
   Verify existing signed delivery, upload, immutable SHA checks and variant
   delivery with synthetic data. No WhatsApp or Marketplace gateway changes.
3. Build/deploy the Ops web source when separately authorized. Verify the
   existing native actor/credential and worker tick. Exercise a real
   assigned-media lookup without publishing. Check binary status and
   assignment UI independently.
4. Run stage-ac-sc-media-r9-n8n.py on Coolify with the stable authenticated
   AngelCare Ops origin and a new private output directory. Review manifest;
   any source drift, disabled requisite node, draft graph changes or missing
   workflow remains held. Candidate graphs are not imports. Apply using the
   native n8n versioning interface only after new API qualification; preserve
   draft settings, schedules, credentials, active states and notifications.
5. Verify every campaign-format pair dynamically, compare scoped assignment
   counts to UI, test full original/variant access, then certify normal
   scheduled delivery. Never replay uncertain historical publications.

## Integrity and recovery

Assignments are independent of physical availability. The recovery tick
rechecks incomplete and stale assets in bounded batches. Exact same-ID
metadata or filename recovery requires the registered SHA-256/size/MIME
identity. It cannot recreate a missing original, search arbitrary folders,
or authorize mismatched bytes. Originals remain immutable. Derivatives are
prepared only for publication and use the existing signed delivery contract.
A missing or incompatible file is held, with native release logic preserved;
there is no in-execution swap behind a reservation or repeat of uncertain
provider publication. Reels require video. Conversion uses FFmpeg, and
provider limits still apply.

## Tests

Run from apps/ops-web:
- node scripts/social-command/verify-ac-sc-media-r9.mjs
- node scripts/social-command/verify-ac-sc-media-r8.mjs

The fixture tests do not touch production, perform a Next build, apply SQL,
or certify Windows deployment, actual production binaries or provider
publication. Full type/build and live migration certification are pending.
