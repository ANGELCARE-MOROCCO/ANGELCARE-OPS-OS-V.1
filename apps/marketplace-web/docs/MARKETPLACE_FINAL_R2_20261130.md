# Marketplace final R2 — coordinated release

User-authorized consolidation of all current Marketplace work on 2026-11-30.

Preserves the complete JobKix source at `15befbb8340c6145c8ba863a5a23272ae6c473f9`, combines PR #31 (payload), the safe replacement #34 for legacy Publisher Discovery #30, consolidated #35 and Sitemap/locale SEO #37 at `21fea8f4eea070ce6ec4438bda5233152a595807`. No OPS OS, CareLink APK or root Vercel analytics changes are included.

The application source is byte-identical to the reviewed consolidated/SEO candidate. Only five CI workflow files are reconciled for paired final builds; the exact blob manifest and source authority gate list every permitted file. All existing robot code, shared contracts, deployment SQL and worker requirements remain identical to the qualified JobKix release. The legacy PR #30 must not replace modern layouts/routes.

Both images are built from the same final source commit and published under that full 40-character SHA in their respective repositories. Marketplace and robot remain separate images. Record each registry digest after all build, compiled-route, browser, Lighthouse, PostgreSQL and real worker-browser gates pass. No Coolify deployment is performed by these workflows.

Existing JobKix migrations 034–037 have already been applied according to the operator; this consolidation introduces no additional migration. Preserve the existing worker/profile keys, network and data volume. Optional `ANGELCARE_HOMEPAGE_PAYLOAD_LITE_R1` and `ANGELCARE_PUBLISHER_DISCOVERY_R2` switches remain disabled by default; integrating code does not activate unverified production data paths or guarantee AdSense approval.

Deployment handoff: use the final full source SHA for Marketplace's image tag, and the same SHA in `JOBKIX_ROBOT_IMAGE=ghcr.io/angelcare-morocco/jobkix-supply-robot:<SHA>`. Keep the Compose image interpolation unchanged. Deploy Marketplace first, verify it, then deploy the worker once. Keep collection paused until authenticated readiness, browser launch, contract/storage and a controlled collection/review/publication path pass. Record previous image refs for rollback; do not delete volumes, rotate keys or rerun SQL for an image-only release.
