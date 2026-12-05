# JobKix Supply Robot R18 — autonomous operations contract

Status: implementation candidate; not a production certification. Based on release commit 8faba7e54591f12f47a7287ad76270df8f33130c. R17 live audit: 70 sources, 49 browser sources with recipes, 21 API sources, 0 orphan browser pairs, 0 production-ready current pairs. The 14 technical holds remain holds. Counts describe the supplied audit, not a new live query.

## 1. Operational objective

One control plane for the permanent source/recipe portfolio, reusable collection, editorial exceptions and publication. The normal operator path is select a source/recipe or Start all enabled → queue → verify if necessary → activate → collect → assess → dispatch eligible offers. The operator should not paste SQL, reimport CSV, enter existing approval references repeatedly, select the same source repeatedly, promote each verified revision, or reenter known mission parameters. Never infer publication rights, employer identity, an application destination, or verification evidence.

## 2. Findings from the native implementation

- Recipes are immutable revision identities, not rows containing source_id. Associations are observed through mission/schedule history, source-specific verification, and primary-domain matching. Domain matching alone does not certify selectors.
- The Studio originally defaulted source and recipe selectors to the first 50 records. This is inadequate for the current 70-source inventory.
- Test missions are permitted on drafts. Native verification requires completed test, positive accepted count, and passed assertions. Native production requires the active revision and matching current source-version proof.
- The current workspace exposes CRUD in separate areas, but originally required individual activation, manual assignments, and fragmented bulk commands.
- Source.save originally reconstructed configuration and incremented the source version on every save; this risks losing additional retained config and unnecessarily invalidating verification.
- Publication assessment is distinct from recipe activation. A technically valid mission does not establish a publishable offer. Keep the native R4 assessment, official application domain, expiry, deduplication, evidence and rights checks.

## 3. R18 implementation candidate in this branch

- Migration 090_robot_workflow_r18.sql: service-role-only pair candidate view; automatic promotion of current recipe revisions supported by genuine native completed test receipts and matching hash/source version; existing verified-draft backfill; serialized smart launch; successful newly requested smart verification continues to a production mission; native audit events; controlled source lifecycle CRUD. Failure of the follow-up launch is recorded and does not deliberately fabricate verification.
- API: recipe.batch_start and source.batch_start, max 20 IDs per request; one exact non-archived primary-domain candidate required, ambiguity and missing pairs are explicit outcomes. Native plan() validates destination domains, source authorization, controls, variable bindings and profile scope. Reuse variables only from completed/partial same source, recipe revision and source version. Existing open missions are returned rather than deliberately duplicated. New smart tests are marked for continuation.
- Registry UI: single Start, Start selected, Start all enabled; one consolidated confirmation for the entire portfolio; per-item queued/existing/blocked receipts; source/recipe relationship and native activation readiness; source enable/disable/archive/restore; recipe archive/restore; bulk mission pause/resume/cancel. Restore does not secretly enable a disabled source.
- Catalogue selectors in Workspace, Studio and Mission Planner page through the registry with deterministic name/id ordering. Bounded at 10,000 rows; beyond that require narrowing search. No silent first-page truncation.
- Source edit merges retained configuration before applying validated editable fields; unchanged saves return the existing version; archived sources cannot be enabled by source.save.
- No actual production publication, source-rights creation, forced verification, worker build or production deployment is included in this branch operation.

## 4. Target workspace information architecture

One compact responsive FR/EN/AR workspace using existing design system. Preserve native navigation and public storefronts. Main tabs: Overview, Sources & Recipes, Missions, Results, Publication, Automation, Settings & Audit. Keep existing detailed editors accessible; consolidate duplicate operational entry points rather than deleting specialized tools. Default dense tables, sticky toolbar, search, facets, column controls, stable pagination, selection counts, 50/100/1000 page sizes for operations where backend supports them, explicit all-filtered selection, persistent outcome drawer, no full-page reload. Every number must come from live native records, not decorative or page-local counters.

Overview: source coverage, ready/verify/disabled/ambiguous pairs, worker health and global pause, queued/running/completed, accepted/rejected observations, unique pending/publishable/published/blocked offers; last refresh and drilldown. Count definitions distinguish observations from canonical vacancies and mission throughput from public offers. Surface the highest-impact exceptions and a fix/action, not an undifferentiated red blocker count.

Sources & Recipes: side-by-side relationship, endpoint, primary/allowed/application domains, saved/current/active revision, source version, native proof, recent mission, next action, quality and throughput. One action Start; advanced manual assignment remains optional. No matching recipe → create/import from source preselected. No source → register with prefilled observed endpoint and explicit administrator authority where missing. Ambiguous domain → choose an explicit association; never guess between ATS tenants. Editing rights/availability does not change existing content rights retroactively; preserve audit. Importing CSV creates a reusable recipe once, not a new source/recipe per run.

Mission state and recipe state are separate dimensions: recipe Draft/Verifying/Verified/Active/Needs reverification/Archived; mission Queued/Running/Paused/Partial/Completed/Failed/Cancelled/Intervention; source Enabled/Disabled/Archived/Authority required; publication Pending/Eligible/Published/Rejected/Withdrawn. Labels must report current revision and mission's pinned revision, show prior active revision if a new draft exists, and distinguish a technical test from production collection.

## 5. CRUD and bulk action matrix

| Resource | Create/read/update | Removal/restore policy | Bulk operations |
|---|---|---|---|
| Browser source | register, inspect, configure (native); enable/disable (R18) | archive/restore disabled (R18); never delete referenced source | start/enable/disable/archive/restore (R18); batch authority/domain editing remains target |
| API/RSS source | existing Sources & Engines mechanism | retain native policy, never require browser recipe | dedicated API bulk workflow remains target |
| Recipe | teach/import/export/validate/inspect/revise (native) | archive/restore (R18 registry UI), immutable historical revisions | smart start, archive/restore (R18); multi-CSV atomic import remains target |
| Mission | smart start (R18), preview/configure/inspect (native) | cancel; history retained | pause/resume/cancel (R18); fresh rerun, priority/configure batch remain target |
| Result | inspect/edit/prepare/assess/promote (native) | archive/restore (native); scoped permanent pending purge remains target | existing native result.batch; editable fields and dispatch already exposed |
| Publication | assess, dispatch, approve/publish, withdraw (native) | never silently delete public or historical records | eligible-only dispatch with exact outcomes; optional controlled auto-dispatch remains target |
| Schedule | create/edit/enable/disable (native) | reversible archive/restore remains target | bulk enable/disable/next due, preview and schedule from selected pairs remain target |
| Profiles | create/edit/read (native) | retire or delete only unreferenced profiles remains target | safe bulk updates, no credential export |
| Labels/dictionaries | create/update/read (native) | retire unreferenced or archived definitions; preserve pinned revisions | bulk import/edit/deduplication remains target |
| Evidence, audit, receipts | read/search/export according to authorization | retention policy, not ordinary editable CRUD | filter/export, controlled retention; no arbitrary alteration of proof |

## 6. Native automation and scaling contract

A smart-start request selects exact source + immutable recipe revision + source authority version, validates stored parameters, chooses production when verified and active, otherwise a private test. Only the actual native worker may create verification from successful tests. A new successful smart test promotes the latest revision, then queues a production continuation if the same source remains authorized, the version and hash match, and no conflicting open mission exists. Existing test missions returned as existing are not automatically converted into continuation requests by R18. The queue continues to obey global pause, browser/http/domain slots, leasing, fencing, source approval and backoff. Open mission reuse is serialized for R18 callers; legacy manual and schedule paths retain their own native checks. The final architecture must unify all launch paths under one admission authority, including schedule dispatch and retries.

Next scope revision separation: distinguish administrative record revision from collection scope revision. A no-op save must not bump either. Display labels, rights references and publication-only settings should not invalidate extraction verification when the effective collection scope is unchanged. Endpoint, allowed domains, auth routes, extraction-affecting controls, profile/auth changes and recipe code must invalidate relevant verification. Implement this atomically across claim, worker, resume, launch, schedule, promotion and audit; do not rewrite original proof or skip source authorization. R18 only implements no-op save prevention and config preservation; real source version changes still use the old strict semantics.

Collection quality: retain title, employer, country/city provenance, canonical and apply URLs, rich description, duties/requirements, expiry, taxonomy and native score. Technical verification means runnable recipe; publication eligibility means actual offer assessment passed. Add per-recipe field-coverage and sampled extraction quality metrics before calling recipes commercially certified. Retry recoverable source failures with bounded backoff, quarantine failed selectors rather than looping forever. Never increase quality counters or generate evidence to pass gates.

Editorial flow: auto normalize, assess and route eligible offers versus exceptions. Show reasons grouped by field and source; one bulk correction where verified data supports it, per-offer receipt, retry only failures. Optional auto-publication only under an explicit persistent policy, full rights and all native publication checks; never manufacture missing applications or silently publish expired/duplicate offers. Current R18 does not introduce automatic publication.

## 7. Acceptance / release gates

1. Install migration on a staging copy after current Robot R3 migration; repeat install without errors. No new source or publication during installation.
2. Verify source, recipe, published offer and retained observation counts unchanged by migration. Only eligible verified current drafts may activate; record exact native mission and source hash evidence.
3. Completed test with accepted>0 and assertions true activates its current revision; failed/partial/zero-result/old revision/source mismatch/archived/example-only do not auto-activate. A smart verification produces exactly one production continuation under uncontended normal operation. Preserve native verification if continuation fails, and surface its audit error.
4. Two R18 start requests for same pair must not create duplicate open missions. Repeat source/recipe Start selected and Start all; missing or ambiguous pairs yield exact outcomes and no fabricated association. Test paused pool, stale source version, invalid variable and 14 holds.
5. Test 70+ sources, 49+ recipes, multiple pages, sort ties, search, Arabic RTL, FR/EN, permissions; ensure no missing source selectors. Source archive/restore/disable must not alter recipe definitions, unknown config fields or rights. No-op save must keep version unchanged.
6. Confirm normal manual verification, recipe editor, mission preview, scheduler, native worker, editorial and publication flows still work. Run TypeScript typecheck, lint, SQL migration tests, integration tests, browser tests and paired image build only through approved release workflow. Verify service role access; anon/authenticated cannot invoke R18 SQL helpers directly.
7. Deploy schema before the matching application. Run staged smoke tests, record release commit/image digest and native counts. Rollback procedure: revert app; remove R18 trigger/view/helpers only after checking dependencies. Preserve native source/recipe/mission histories and genuine verification receipts. Do not rollback by deleting public offers.

## 8. Delivery boundary

This branch contains the first executable R18 workflow increment, not the completed final state of every CRUD and automation area. Remaining contract items above require implementation and verification. No live PostgreSQL installation, TypeScript build, worker execution, or browser certification is implied by repository commits. The current production database may contain additional migrations and changes; reconcile its actual schema before deployment.
