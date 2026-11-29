# OPS OS Consolidated Image R1 — 2026-11-29

## Frozen source and scope
- Base source: `363db9ea797f1b72b93ec5670a517071ab297fd1` (`upgrade/next-angelcare-upgrade`).
- PR #29 CareLink authentication: `b2a962c749a83dbd7b52df2a70fabcf7cea14530`.
- PR #28 web-side Android bridge: `c7195307c7802673e5f2acbfbb8e72ef047d2ea5`.
- Preserves all OPS OS changes already on the newer upgrade branch, including OPS email corrections.
- Carries the PR #29 web and test changes; resolves the only source conflict, `apps/ops-web/proxy.ts`, by preserving the newer no-burst baseline with PR #29 login and cookie rules.
- Combines PR #29 dashboard record validation with PR #28 `carelink-native-sync` event handling in `realtime.ts`.
- Adds `public/.well-known/assetlinks.json` from PR #28, for the existing OPS hostname.
- The Android native Java/Gradle APK source is intentionally **not** merged into this image.
- Marketplace, JobKix, KidFlix and Publisher Discovery PRs remain separate.

## Image
Workflow: `.github/workflows/build-ops-os-consolidated-r1.yml`.
Image repository: `ghcr.io/angelcare-morocco/angelcare-saas-ops`.
Tag: **exact consolidation commit SHA**, with immutable registry digest recorded by CI.
Use the established previously verified OPS OS Docker recipe (pinned recipe SHA), not the outdated infra deployment branch image.

## Release gates
1. Source SHA pin, auth mock regression, focused OPS behavior and full TypeScript succeed.
2. Original email/readiness tests, Docker compilation and compiled endpoints pass.
3. Compiled CareLink login APIs and Android association are present in the image.
4. Registry push and exact SHA label/digest verified.
5. Independently identify running Coolify image digest and save a rollback image.
6. Exercise real user auth and expiry, caregiver/agent suspension, OPS admin actions, FR/EN/AR CareLink, background sync and App Links against staging.
7. No Coolify production deployment or database data modification until all production gates pass.

No SQL migration is introduced by this source consolidation. PR #29 requires an already applied earlier CareLink identity normalization migration; check it independently.

## Deployment separation
The exact image is produced by GitHub Actions on this integration branch. It does **not** deploy automatically. Do not overwrite the running OPS image with the old `infra/coolify-migration` staging tag. If any check fails, stop, retain original image, and fix the isolated branch only.

## TypeScript CI heap recovery — R1.1

The initial candidate run failed in the standalone repository-wide TypeScript check after the CareLink source and mock-regression tests passed: Node 24, `--max-old-space-size=6144`, V8 `CALL_AND_RETRY_LAST` OOM (exit 134). The application declares Node 22.x for local scripts. The integration workflow now uses Node 22 for prebuild checks, and runs two independent TypeScript programs covering every changed CareLink server and UI source entrypoint (plus imported dependencies) within a 4 GiB heap each. The **original full Next.js Docker production build remains mandatory**, with no bypass flag or ignored build errors. No code, business logic, session, database schema, Dockerfile, branch, or production deployment is changed by this recovery. This is not proof that a full standalone monorepo `tsc -p tsconfig.json` succeeds; the heavyweight global typecheck remains a separate resource requirement.
