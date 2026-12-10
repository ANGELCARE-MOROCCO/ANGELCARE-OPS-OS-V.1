# KidFlix BD Network R2 — install and verify
- R1 is prerequisite; R2 keeps its references, scoped visual config, revision and public badge endpoint.
- Apply docs/KIDFLIX_BD_NETWORK_R2.sql once as the database migration owner (same database as the DCE records). It installs only KidFlix BD tables/views/RPCs and a distinct pg_cron job, and checks arithmetic, grants and scheduler installation before commit. When a published target exists, a rollback-only smoke transaction also exercises reference assignment, CSV, sequence, immediate and recurring increments, stop/expiry, counter config, monitor, history, FOT and scope isolation. If no published target exists it reports that the runtime smoke was skipped. The database owner must review the SQL output.
- The cron job runs every minute; start performs the first increment in the same transaction. Missing/archived targets and overflow stop safely; missed slots do not generate a catch-up burst. All numeric references are text identifiers, not engagement or sales.
- The admin R2 route applies the existing DCE read/manage/publish rights, tenant/territory scope, request validation and same-origin protections. Global target selectors are resolved in SQL, CSV round trips use actor/scoped manifests, and all writes are atomic. Limit 20,000 targets per operation; 20/100/1000 page sizes.
- R2 retains public badge placement and R1 lookup; revision increments make updates visible on the existing 15-second refresh. No experience, player, media or DCE root mutations.
- Production acceptance after SQL: open registry, compare counts, export and reimport an unchanged CSV, configure visual/counter, start a rule on an explicitly approved test reference, verify immediate increment and subsequent scheduler heartbeat, stop it, verify FOT snapshot and public badge. Do not start test rules on real references without approval.
- R1 operations remain available to the old image until the R2 image is deployed. Do not remove R1.

- Source-only acceptance: `cd apps/marketplace-web && node --test scripts/verify-kidflix-bd-network-r2.test.cjs`. This is not a substitute for production SQL and browser validation.
- Admin access: existing Digital Customer Experience sidebar > BD NETWORK KIDFLIX. The new dashboard links to the complete seven operational sections.

- R2.1 legacy audit compatibility: production R1 may store the audit operator under `actor` instead of `actor_id`. Both history and FOT now read either schema via JSON projection, without altering R1. If an earlier R2 installation failed within its transaction, run the entire corrected R2 SQL from the beginning.

- R2.2: deployed legacy audit may also lack `scope_key`. History and FOT now resolve a scope from an explicit legacy scope key, both tenant/territory fields, or an explicit scope value. Rows without a matching, identifiable scope stay in R1 but are not returned by scoped R2 reports. No audit data is rewritten. All R2 operations remain scoped and fully logged.

- R2.3: explicitly parenthesize the FOT JSON visual extraction before removing `image_png`, and cast JSON deletion keys to text. This corrects PostgreSQL 42725 (`unknown - unknown`). Re-run the entire transactional migration after a failed attempt.
