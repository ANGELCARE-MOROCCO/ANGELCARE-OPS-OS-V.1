# Marketplace Final R2 — qualified release handoff

Source: `38adf88348643de73ac2a2072e6fce0d902ee387`  
Merged release branch: `upgrade/next-angelcare-upgrade`  
Merged PR: https://github.com/ANGELCARE-MOROCCO/ANGELCARE-OPS-OS-V.1/pull/38

## Included work

- JobKix R8 and Supply Robot R1, preserving the exact approved robot/SQL/worker source from `15befbb8340c6145c8ba863a5a23272ae6c473f9`.
- PR #31 homepage payload projection.
- Modern Publisher Discovery #34, safely replacing legacy #30.
- Consolidated candidate #35.
- Sitemap SEO/locale/canonical correction #37 at `21fea8f4eea070ce6ec4438bda5233152a595807`.
- No OPS OS or root Vercel Analytics changes.

PR #35 is merged through ancestry. PRs #31, #34 and #37 are closed as incorporated into #38, retaining their branches and history. Legacy #30 is closed as superseded, rather than applying its outdated layouts.

## Published, qualified image pair

Both repositories publish the same full source tag:

```text
38adf88348643de73ac2a2072e6fce0d902ee387
```

Marketplace:
```text
ghcr.io/angelcare-morocco/angelcare-marketplace:38adf88348643de73ac2a2072e6fce0d902ee387
ghcr.io/angelcare-morocco/angelcare-marketplace@sha256:741ef253c9d8f760d9a99e159fccadbc6b1ca565737d8e590007cafe44572e9e
```

Robot:
```text
ghcr.io/angelcare-morocco/jobkix-supply-robot:38adf88348643de73ac2a2072e6fce0d902ee387
ghcr.io/angelcare-morocco/jobkix-supply-robot@sha256:5aa880f031710ed7675c106bffaf615956332ee200088f0357a4188f55c502a0
```

These digests identify the qualified pre-merge publication. A normal automatic rebuild after the exact-source fast-forward may republish the same SHA tag with a different digest; do not confuse that with a new source revision. For byte-identical image selection use the recorded digest. If using the familiar source tag, verify the selected image's OCI revision and runtime after deployment.

## Acceptance evidence

- Marketplace container, compiled routes, runtime identity, real browser/Media Vault playback, Lighthouse and GHCR publication: https://github.com/ANGELCARE-MOROCCO/ANGELCARE-OPS-OS-V.1/actions/runs/46331683614
- Worker: 30 contract, 28 PostgreSQL, 12 UI, 11 actual worker/browser tests; R8 22 source/API, 21 SQL, 24 browser checks plus native regressions. Published image revision and offline executable-browser/shared-contract smoke: https://github.com/ANGELCARE-MOROCCO/ANGELCARE-OPS-OS-V.1/actions/runs/46331683607
- Publisher tests and full Next.js production build: https://github.com/ANGELCARE-MOROCCO/ANGELCARE-OPS-OS-V.1/actions/runs/46331717790
- Homepage projection and independent production build: https://github.com/ANGELCARE-MOROCCO/ANGELCARE-OPS-OS-V.1/actions/runs/46331717791
- SEO/locale/proxy/full production TypeScript: https://github.com/ANGELCARE-MOROCCO/ANGELCARE-OPS-OS-V.1/actions/runs/46331717800
- Exact-source authority: https://github.com/ANGELCARE-MOROCCO/ANGELCARE-OPS-OS-V.1/actions/runs/46331717870

Every listed run completed successfully before the shared branch was advanced. The pre-existing invalid desktop release workflow is outside the Marketplace image qualification. Local clean-source parity and 101 contract/database checks passed. Borrowed local dependencies could not provide full-app TypeScript/browser acceptance; the successful clean-install CI and real image tests above are the release authority.

## Existing Coolify setup — two changes, two deployments

1. Existing Marketplace application: keep the Docker image repository `ghcr.io/angelcare-morocco/angelcare-marketplace`; set Docker Image Tag to the full source SHA above. Preserve all existing application variables, including `JOBKIX_ROBOT_WORKER_ORIGIN=http://jobkix-supply-robot:8765` and the existing shared worker key. Save and deploy Marketplace once; verify the running revision and application health.
2. Existing `jobkix-supply-robot` Compose service: change only `JOBKIX_ROBOT_IMAGE` to its full tagged worker reference above. Keep the Compose image interpolation, Marketplace origin, shared key, profile encryption key, robot ID, `coolify` network and persistent volume. Save and deploy the robot once after Marketplace passes.
3. Keep the worker without a public domain or host port. Never recreate its volume or encryption key for an image update.
4. Open `/angelcare-marketplace/admin/jobkix/strategic-supply/robots` and verify authenticated worker readiness: private callback, matching contract, writable data and actual browser launch. Running/green Docker health alone is insufficient.
5. Collection remains paused until real source/recipe verification and the controlled collection → preparation → human approval → public offer path are accepted.

No new SQL migration is introduced by this consolidation. The operator reported migrations 034–037 applied; do not rerun the installer for this image-only release.

The existing `ANGELCARE_HOMEPAGE_PAYLOAD_LITE_R1` and `ANGELCARE_PUBLISHER_DISCOVERY_R2` switches remain off by default. Merging code does not activate those production data paths or establish AdSense approval. No production deployment or external service configuration was performed during this repository release.

For rollback, retain the previously running Marketplace and worker image references and preserve existing keys, volume and additive schema. Do not revert the database automatically when reverting an image.
