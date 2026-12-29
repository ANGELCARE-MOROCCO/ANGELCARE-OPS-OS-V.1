# AngelCare Ops OS — native media R8
Scope: the Social Command Media Vault, canonical Windows media registry and assignment. No change to existing Windows storage roots, gateway routes, publication scheduling, Meta, or n8n workflow definitions.

## Release
1. Verify the Ops OS Social Command media build on GitHub (Node 24 / locked dependencies / production Next build).
2. Apply the two additive SQL migrations in the AngelCare production Supabase SQL editor, in order:
   - `20261229_ac_sc_media_r7.sql`
   - `20261229_ac_sc_media_r8_assignment.sql`
   These create service-role-only transactional helpers and a read view; they do not rewrite records. A missing-function-only compatibility path is available so the app is safe to deploy before migration. The compatibility path is add-only, idempotent and marks ready last, but is not one database transaction. Install both migrations for full atomicity.
3. Deploy the verified main commit using the native Ops OS Coolify deployment (no image tag override). No Windows service restart or zip injection is needed.
4. In Media Vault, select all visible or individually select files, choose **Assign campaigns & formats**, select campaigns and each format, confirm the primary for previously unassigned assets. Confirm the receipts. **Verify binaries** retries registry finalization for existing readable but incomplete files, without uploading them again.

## Consumer compatibility
Existing `campaign_id` is a single primary: never overwritten by bulk placement if non-null. All additional campaign and format memberships use the existing native collection-item rows. Existing collection-aware workflows see them. A consumer filtering solely on `social_command_media_assets.campaign_id` still sees only the primary campaign by design; it must opt into the membership view `public.ac_sc_media_campaign_memberships_r8` or authenticated GET `/api/social-command/media?campaignId=UUID&format=post` (format optional) to see secondary placements. No existing workflow is changed. Format destinations use the canonical collection names or uniquely matching existing names; incompatible/ambiguous or inactive destinations fail instead of silently guessing. Existing primary, existing collection membership, publication history and usage are preserved.

## Missing originals
Registry rows that say ready but return 404 on signed native delivery are not repaired by metadata alone. The three known PROD LIVRE files were absent from the discovered native storage roots; they require the original binary or a verified backup. This release will not fabricate data, silently delete records, rewrite past publications, or falsely mark unreadable files ready. The range check verifies native existence, content type and expected size; it trusts the gateway's SHA-256 receipt and does not download entire files. Historical ready rows are not automatically quarantined because a temporary gateway failure must not disturb existing schedules.

## Rollback
Revert this source commit through the normal deployment path. The two optional RPCs and read view are additive and can remain installed safely; the previous app never calls them. Do not delete the native collection relationships added by operators.
