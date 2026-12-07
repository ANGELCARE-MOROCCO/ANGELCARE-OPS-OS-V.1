# CUSTOMER ACCESS R6 / CUSTOMER COMMUNICATION R6 — release contract

Source-only repair on isolated branch. Do not mark production green from CI, SMTP greeting, or provider acceptance alone.

## Existing authorities retained
- GoTrue generates, verifies and consumes the single-use challenge. Browser does not mint tokens or grant access.
- Both premium link (fragment -> same-origin POST -> verifyOtp) and typed code converge on the existing customer account and session checks.
- Fragment prevents ordinary HTTP GET scanners from consuming the credential; JS-executing mail scanners still require live testing. Legacy callback and access-token fragment flows remain.
- Five-minute expiry is an instance-wide GoTrue setting. The browser's deadline uses the server request-start timestamp as a conservative estimate, not an exact delivery timestamp; it never substitutes for Auth verification. No challenge expiry is advertised if the corresponding Marketplace setting is missing.
- Existing R2 transaction outbox/worker and 73-event premium catalog are reused. Do not send marketing messages without explicit preferences/consent. Never infer a delivery, refund, certification, or appointment from an unrelated status.

## Activation, in this order
1. Run isolated CI and full Marketplace build. Review shared Auth/OPS/JobKix regression, including six-digit OTP length. Deploy the tested release; preserve current legacy relay and original stopped backup.
2. Verify existing production SQL migrations and R2 core (20261205194000_customer_communication_r2_core.sql); apply 20261207010000_customer_communication_r6.sql only once tested against actual schema.
3. Verify the existing native mailbox identities (supports and it.support), credentials, provider profiles, bridge and actual test delivery from BOTH identities. A relay test using it.support alone is insufficient. Do not expose credentials or rotate automatically.
4. Configure Marketplace runtime:
   ANGELCARE_AUTH_EMAIL_MARKETPLACE_ORIGIN=https://my.angelcarehub.com
   ANGELCARE_AUTH_EMAIL_INLINE_ENABLED=true
   ANGELCARE_CUSTOMER_MAIL_R2_ENABLED=true
   ANGELCARE_CUSTOMER_EMAIL_OTP_EXP_SECONDS=300
   ANGELCARE_CUSTOMER_EMAIL_RESEND_SECONDS=30
   Reuse existing bridge URL/token, service-role key and worker secret; do not create another scheduler if one is already active.
5. Inspect actual Auth container env and Compose files (known WSL distribution AngelCare-Ubuntu-Recovery, project /home/angelcare/angelcare/supabase, service auth, 3 existing compose files). Save a private rollback config. Once shared-flow and SMTP tests pass, configure the real auth service:
   GOTRUE_MAILER_OTP_EXP=300
   GOTRUE_MAILER_OTP_LENGTH=6
   GOTRUE_SMTP_MAX_FREQUENCY=30s
   GOTRUE_HOOK_SEND_EMAIL_ENABLED=true
   GOTRUE_HOOK_SEND_EMAIL_URI=pg-functions://postgres/public/angelcare_marketplace_auth_email_hook
   Ensure email confirmation remains required, canonical callback origin is allowlisted, no token-bearing URL is logged. Apply database/marketplace-auth-email-native-r6-expiry.sql in coordination with this five-minute config, after R1 ledger is present. Review existing queued jobs; don't flush/replay them.
   Recreate ONLY auth using original Compose project/config files. No changes to other services or SMTP relay.
6. Live acceptance on fresh controlled identities: FR/EN/AR signup via link and via OTP, link on different browser, resend, expiry, wrong code, replay, passwordless and password recovery, existing OPS and JobKix, purchase registration, captured payment, wallet, cancellation and refund. Verify branded email, recipient, actual inbox and usable links, customer session, no second login, correct destination, queue status. Roll back hook/config to the working relay if Auth delivery fails (review queued jobs first).
7. Keep the relay's regex correction as a separate container persistence issue; do not remove the current working relay. Credential values are not part of this release.

## Lifecycle mapping coverage
R2 existing: welcome, order_received, order_preparing, booking_received, booking_cancelled, recurring_received, enrollment_received, project_received, payment_pending, payment_received.
R6 additions: order_cancelled, booking_confirmed (persisted scheduled start), recurring_schedule (persisted scheduled start), payment_failed, refund_started (processing), refund_recorded (completed and external provider evidence), wallet_credit and wallet_debit (immutable ledger).
R6 also captures late owner assignment of a registered journey and verifies ownership again before dispatch. Existing event-key deduplication, lease protection, and conservative provider acceptance are retained. These are source mappings, not live delivery evidence.
The remaining catalog templates require their own persisted event/evidence bindings (shipment/delivery, returns, support replies, invoices/receipts, academy/certificates, reminders, preference-gated marketing, etc.). They are not automatically enabled by this migration. No unsupported events are fabricated. All 73 template definitions are covered by the renderer test; that does not certify all 73 trigger bindings.
