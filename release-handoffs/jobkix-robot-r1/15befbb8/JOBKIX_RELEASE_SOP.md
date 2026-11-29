# JobKix release and update SOP

Status: engineering operating procedure. Applies to JobKix Marketplace code and its private scraping worker.

## What persists between releases

Reuse the existing Marketplace application and JobKix worker service in Coolify. Keep their resource identities, private network, worker network alias and persistent data volume. Retain JOBKIX_SUPPLY_WORKER_KEY and JOBKIX_ROBOT_PROFILE_KEY. Ordinary updates do not create new keys, services or volumes.

Recipes, source configuration, searches, schedules, capacity settings, collected offers and human review are managed in JobKix and Supabase. Those changes do not require an image build.

The R1 preparation helper and combined SQL installer are first-installation tools. Do not rerun them as the ordinary upgrade procedure.

## Decide which image changes

| Change | Release action |
|---|---|
| Recipes, searches, schedules, limits or offer data | Use JobKix admin; retain both images. |
| Marketplace code outside the worker/JobKix contract | Qualify and deploy Marketplace; retain the worker when compatibility is verified. |
| Worker implementation or browser dependencies | Build/qualify the worker and verify it against the intended Marketplace backend. |
| Shared recipe schema, protocol, JobKix backend or coordinated behavior | Qualify a coordinated Marketplace/worker pair and record both immutable digests. |
| Database schema | Declare the exact new migration files and order, backup and compatibility/rollback constraints. |

## Actual R1 build wiring

Verified against source 15befbb8340c6145c8ba863a5a23272ae6c473f9:

- JobKix Supply Robot R1 push builds run on feat/jobkix-supply-robot-r1 for its declared JobKix/worker paths. Verification runs before the worker image is published and executable-browser smoke-tested.
- Build Marketplace GHCR One-Off runs on the approved upgrade branch and the JobKix build branch for its declared paths. Marketplace compilation, compiled routes, runtime identity, browser playback and Lighthouse precede publication.
- A Marketplace push alone is not proof that a new worker image exists. Confirm the worker run and digest independently whenever that component is released.
- Do not assume a newly named branch is covered by these triggers. Review workflow branch/path filters before starting another release line.
- A post-merge rebuild can change the image digest even for the same source SHA. Record the final qualified digest, not an earlier candidate digest inferred from the tag.
- The repository default branch is main; do not assume a manual Actions button exists for a workflow only present on another branch. Use the verified push build lane or explicitly qualify a workflow-dispatch route before relying on it.

## Release sequence

1. **Freeze source.** Start from the current approved Marketplace baseline, preserve already accepted parallel work, and identify the exact JobKix commit and affected components. Confirm the diff excludes unapproved work. Never replace the modern Marketplace with an old infrastructure fork.
2. **Qualify builds.** Use the verified JobKix build lane for worker/shared-contract changes. Require passing relevant contract, SQL, browser, worker and connected-route type checks. For Marketplace, require the production image qualification workflow. Record each successful workflow and its source SHA.
3. **Integrate reviewed source.** Integrate JobKix after checking the latest target branch and head. Fast-forward preserves an already qualified source SHA when possible. If the source changes or conflicts are resolved, qualify that resulting source. Do not force-reset another release branch.
4. **Seal the release manifest.** Record the release ID, exact source SHA for each changed component, final Marketplace and worker image digests, relevant contract/protocol, migration list, prior running digests and backup references. Never record credentials or environment dumps in Git.
5. **Prepare production.** Pause collection in JobKix, stop new teaching activity and allow active missions to finish or checkpoint. Capture the current effective images and privately back up the relevant configuration. Back up the database before declared migrations and retain the encrypted profile/evidence volume with its matching key.
6. **Apply only declared changes.** Run only the new migrations required by this release, in their stated order. Stop the old worker first when a migration or protocol change is not backward compatible. Keep collection paused. Update only the image/configuration entries declared in the manifest.
7. **Deploy in order.** For the coordinated R1-compatible architecture, deploy Marketplace first and then its worker. If a future protocol requires a different cutover, document and qualify that order before production. Update JOBKIX_ROBOT_IMAGE to the new verified worker digest when the worker changes. Keep the same Coolify service, volume and keys.
8. **Verify actual operation.** Inspect running source/image identities. Check the private worker from Marketplace: authenticated readiness, matching backend/worker contract, writable persistent storage and actual browser launch. Docker liveness alone is insufficient. Run an authorized, controlled collection; inspect the review queue and evidence. A human must approve an exact revision before any publication test. Confirm the resulting public JobKix offer.
9. **Accept and resume.** Record the outcomes and time. Resume collection deliberately after the required checks pass. Keep the pool paused on failure or an unknown outcome; do not restart uncertain sends or publication commands blindly.

## Configuration update boundaries

| Coolify resource | Ordinary image update |
|---|---|
| Existing Marketplace application | Update its image reference to the qualified Marketplace version/digest. Preserve all unrelated variables and both JobKix runtime settings. |
| Existing JobKix worker service | Update JOBKIX_ROBOT_IMAGE when releasing a new worker. Keep origin, shared key, encryption key, network, alias and storage. |
| Worker source compose | Reuse it unless the release explicitly changes runtime/storage requirements. Its image variable must continue to select the released image. |

Never rely on latest for production. A moving full-SHA tag is also insufficient to prove immutable contents after a rebuild; the manifest and runtime acceptance must include the registry digest.

## Rollback

Pause collection and retain diagnostic evidence. Restore the previously recorded compatible image references on the same resources; preserve keys, profiles and the volume. Repeat authenticated readiness before resuming.

Do not drop the additive schema or automatically restore the entire database to roll back code. Database recovery is a separate operation that must account for writes since the backup. If the prior images cannot run against the migrated schema, keep the pool paused and follow the release's reviewed migration recovery plan.

## Current qualified R1 reference

Source: 15befbb8340c6145c8ba863a5a23272ae6c473f9, merged through PR #32.

Marketplace, post-merge qualified image:
ghcr.io/angelcare-morocco/angelcare-marketplace@sha256:ea51b736a85e3b1cc6b489699d3833e607575d1e01fac8542eb45fab4372c99c

Worker, qualified image:
ghcr.io/angelcare-morocco/jobkix-supply-robot@sha256:aa06e3e934b0a90ab9586808508f26b9bdc4927bc40ae554ad5be7110a92bb77

Marketplace workflow: https://github.com/ANGELCARE-MOROCCO/ANGELCARE-OPS-OS-V.1/actions/runs/46309694746
Worker workflow: https://github.com/ANGELCARE-MOROCCO/ANGELCARE-OPS-OS-V.1/actions/runs/46273988931

These are qualified build references, not a claim of completed live Dell acceptance. R1 production deployment/readiness/collection/publication remain separately verified steps. P30, P31 and OPS OS changes were excluded from this release.
