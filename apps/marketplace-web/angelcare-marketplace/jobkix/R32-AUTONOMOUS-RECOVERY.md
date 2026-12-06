# R32 autonomous recovery

Install migrations 101, 102, and 103 in order, then deploy the paired application and existing worker. R32 uses the R30 writer and R31 local repair. The UI is embedded in existing inventory, review and publications views.

Operations support assess, recover without publishing, recover and publish, and database public-contract verification. Selection is capped at 100,000 items per job. Existing active work is deduplicated. Worker claims use leases and per-source concurrency exclusion, retry up to eight times with backoff, and resume after process restart. Pause/cancel are persisted. Field evidence is stored privately. Source observations are aggregated in the UI; known semantic API fallback paths are revalidated on each page against three distinct jobs and persisted as evidence; configured mapping is not mutated.

Independent JSON-LD recovery is restricted to approved sources with config.r32DirectRecovery=true and matching source host. Only enable after confirming permitted access to original pages. No credentials, redirects, private addresses or arbitrary URLs are used. R28 remains the fallback. Direct source recovery cannot guarantee completeness or recover deleted vacancies. Public-contract verification is not an actual anonymous HTTP browser test.

Regression: from apps/marketplace-web run node --test scripts/jobkix/commercial-publication-r30.test.cjs scripts/jobkix/commercial-publication-r31.test.cjs scripts/jobkix/autonomous-recovery-r32.test.cjs with the existing PGlite fixture dependencies. Tests are not certified until executed. Production deploy and DB migration require release verification.

Source configuration exposes explicit direct recovery, continuous recovery and auto-publication opt-ins. An authorized source opt-in is checked again during finalization. The worker automatically enqueues new eligible inventory versions, 1,000 items per source job. Direct page access remains off by default.
