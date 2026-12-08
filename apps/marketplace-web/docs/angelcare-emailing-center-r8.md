# Emailing Center R8 — Customer Operations Command

## Implemented scope
Native identity search across four separate worlds; Marketplace customer dossier, recovery, confirmation resend, magic link, welcome/profile reminders, native previews and template matrix, recipient-protected targeted queue dispatch/cancellation, transactional command receipts, native Auth worker observation, verified Auth-to-profile reconciliation, locale synchronization, Marketplace suspension/restoration, and customer-confirmed email correction.

## Deployment order
Install supabase/migrations/20261208011000_emailing_center_r8_customer_operations.sql before deploying the changed worker; R7, R2 queue and native Auth infrastructure remain prerequisites. Run angelcare-marketplace/database/emailing-center-r8-verify.sql in production for read-only authority checks. CI fixtures are disposable only. No new transport or dependency is introduced.

## Security and evidence
Database-only commands and receipts commit together. External Auth/SMTP calls cannot be in that transaction. Unknown/reserved Auth operations require operator review after five minutes before another challenge; review is not proof of delivery. Native R2 worker checks the recipient identity and records dispatch recipient, locale and revision before transport. Revision zero means repository baseline. Native Auth observer records only explicit Marketplace associations and native provider evidence, never OTP or token payloads. Auth acceptance, provider acceptance and inbox delivery remain distinct. Suspension blocks Marketplace access; restoration is restricted to the exact R8 suspension revision with verified matching identity and no Auth ban.

## Email correction
Admin proposes a new address for 24 hours; native Auth sends a sign-in link to the verified existing address. The authenticated customer explicitly agrees, requests a six-digit code to the old mailbox and verifies it through GoTrue before initiating customer-scoped native email update. Completion requires actual Auth confirmation of the proposed address and no pending change. The original customer UUID is preserved. No admin bypass of mailbox verification. Pending correction cannot be cancelled after the native change request starts. Controlled live tests of dual confirmation and callback behavior remain necessary.

## Remaining scope and production acceptance
No direct marketing digest until consent and unsubscribe authority exist. Contextual dispatch uses existing eligible records only; no fabricated events or blind replay. Orphan identity recovery, remote Auth session revocation, inaccessible old-mailbox recovery, historical Auth evidence after payload erasure, inbox-delivery webhooks, completed contextual replay, automation activation/repair, and mutations in KidFlix/SANILA/JobKix remain outside this implementation. Existing R7 controls remain available. No real customer actions performed during development. Full CI, migration installation, deployment and controlled browser/provider acceptance required.
