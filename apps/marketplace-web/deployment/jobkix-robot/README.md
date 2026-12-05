# Dell / Coolify deployment — JobKix Supply Robot R1

The release consists of the existing Marketplace application image, one additional worker image and `JOBKIX_SUPPLY_ROBOT_R1_INSTALL.sql`. Use the full source SHA and registry digest reported by the two successful image workflows. Do not deploy a floating `latest` tag.

1. Take and verify a Supabase backup. Apply the combined SQL installer as `postgres` or `supabase_admin`. It requires installed JobKix through Supply R4, installs/reapplies R8, and adds robot R1 in one transaction. Initial robot execution is globally paused.
2. Create one Coolify Docker Compose application using this folder's `compose.yml`. Join the same private Docker network as Marketplace. The worker needs no host port, public domain or inbound router rule.
3. Set `JOBKIX_ROBOT_IMAGE` to the verified worker digest. Set `JOBKIX_MARKETPLACE_ORIGIN` to the reachable Marketplace origin, and use the **same existing private** `JOBKIX_SUPPLY_WORKER_KEY` in both applications (at least 32 characters). Generate `JOBKIX_ROBOT_PROFILE_KEY` once with `openssl rand -base64 32`; retain it with the volume backup. Never paste either key into a recipe or support log.
4. Set Marketplace `JOBKIX_ROBOT_WORKER_ORIGIN=http://jobkix-supply-robot:8765`, and deploy the matching verified Marketplace image. The compose network alias must resolve from that application.
5. Open `/angelcare-marketplace/admin/jobkix/strategic-supply/robots`. Check **Worker status**. Readiness checks the private callback, matching contract hash, writable data storage and actual browser launch. Docker liveness alone is insufficient.
6. Register an approved source with its collection/publication basis and official application hosts. Create, teach or import a recipe; pin the exact source and profile. Run verification, inspect extracted records and activate that verified revision. Review Controls and deliberately resume the global pool.
7. Run a bounded initial mission, then extend or clear cumulative budgets as appropriate. Inspect collection/evidence. Complete source-confirmed preparation, preview the actual JobKix card/detail and choose **Approve & publish**. Confirm the resulting public page. A second crawl with changed content must create a proposal while the approved page remains unchanged.

## Storage and recovery

`robot-data` persists encrypted profiles and private evidence. The container uses non-root UID 10001, a read-only root filesystem, a writable temporary filesystem and shared memory for Chromium. Back up the volume with its matching encryption key. Evidence retention and its byte budget are editable in Controls; audit and publication history are database records and are not removed by evidence cleanup.

A large job does not need a larger transport batch. The worker checkpoints and commits deduplicated chunks. Pages/results/minutes are optional cumulative budgets. Pool concurrency must fit the actual Dell resources and existing applications; begin with the documented defaults and inspect host load before raising it.

For operational rollback, pause the pool, stop the worker and retain its volume, profiles, database tables, evidence and audit. Existing legacy screens remain at `/strategic-supply/overview`. Do not automatically drop the additive schema or remove the publication-protection trigger while old collectors are running. Restore the verified pre-install database backup only as a separately reviewed recovery operation.

## Source workflow

**Saved recipe:** choose a verified revision, source, profile, searches/locations and controls; inspect the effective plan and launch.

**Teach:** open an approved page, navigate, mark repeating results and fields, add the recorded steps, then define repetition/end rules, required fields and assertions. Secret input is manual and can be retained only through the encrypted profile. Save, verify against the source, then activate.

**CSV:** download the installed template, worked example, dictionary and author instructions. One file describes one entire recipe. Inspect all errors and the target revision difference before committing a disabled draft. Imports never start a browser or publish an offer.

Challenges, login walls, ambiguous selectors and unknown dictionary values remain visible interventions. Use takeover to inspect and correct the source-specific recipe. This system does not promise universal site access or fabricate missing facts.

The generated `recipe-contract/` folder contains the exact downloadable CSV template, worked example, JSON dictionary and author instructions. `SHA256.json` records their hashes. CI compares each file to the installed schema before building the worker.

## R28 operational upgrade

Upgrade an existing R24/R25 installation with migrations 098 and 099, then deploy the paired Marketplace and worker images built from the same verified source SHA. Keep the existing worker origin, profile volume, keys, controls and approved source scopes. Pause claims and drain active missions before changing both images; resume only after readiness succeeds. Do not mix an old worker with a new recovery/discovery-enabled Marketplace.

Daily operation: Start a bound source or recipe (including enabled incomplete templates); inspect actual collection results; select incomplete canonical vacancies and choose Recover; reconcile exceptions; publish only eligible records. A template Run creates a real discovery revision within its approved source scope, not an artificial verification receipt. The worker discovers visible job links, reads matching detail pages and follows observed pagination. Ordinary recipes retain their explicit mappings; native detail enrichment fills only missing information. Recovery revisits selected original vacancy URLs, retains canonical IDs and uses version-bound receipts. Streaming admission retains acknowledged real observations during a qualification mission. A deliberately reached collection budget is not a technical failure where the actual qualification evidence is complete.

No extra service, CSV format or source authorization is required. Transport uses bounded 40-record batches and acknowledged checkpoints. Browser-only discovery cannot guarantee access to a particular source: login walls, access restrictions, unobservable dynamic controls and ambiguous detail identity remain genuine exceptions. The 24 source-specific templates must be certified with actual runtime evidence, not by toggling a database flag. Collection does not submit job applications and never grants republication permission.

## R29 autonomous library
Apply 100_robot_portfolio_r29.sql after 098/099. Deploy paired images from the same verified revision. In the existing operations workspace choose **New mission**, select a strategy and existing sources or enter a public recruitment website URL. New domains are collection-only and do not gain external publication permission. Existing sources retain authority. The 36-strategy library uses shared native discovery, conservative commercial profile filters and existing explicit saved recipes for interactive/search/feed/location navigation. Technology hints are observed, not certification. A durable portfolio dispatches through the existing worker tick; closing the modal does not cancel it. Review actual receipts in Command Centre/Missions. Optional daily/weekly schedules use the native scheduler and activate only following actual qualification. Advanced planner and existing recipe CSV format remain. Monitor actual budget consumption, not guessed site completion; commercial inventory assessment is separately shown. Automatic missing-field recovery uses the native R28 mission path once after generated discovery collection. Publish eligible inventory through existing bulk publication. Opaque dynamic controls and restricted sources require supported source-specific configuration.
