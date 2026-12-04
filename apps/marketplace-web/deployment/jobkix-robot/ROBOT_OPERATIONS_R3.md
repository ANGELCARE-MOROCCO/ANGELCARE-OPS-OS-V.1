# JobKix Robot Operations R3
Apply `angelcare-marketplace/jobkix/migrations/038_robot_operations_r3.sql` after the installed R1/R2 database authority and before deploying the R3 Marketplace revision. Apply as postgres / supabase_admin. The existing worker service protocol is unchanged. Reapply R3 after any future reinstall of migration 037.
- Private retention is transactionally coupled to the fenced native worker batch. Verification stays private until explicit promotion. Historical payloads that were never retained cannot be reconstructed.
- The dedicated robot inventory, facets, proposal and duplicate review use proven robot provenance. Canonical vacancies and public visibility remain native.
- The bulk dispatch operation applies automatic preparation, exact-version approval and publication using the native publication RPC. Ineligible items receive individual errors; there is no rights override.
- Test with `node apps/marketplace-web/scripts/jobkix-supply-robot-r1/verify-sql.cjs` in the repository's pinned verification environment and `npx tsc -p tsconfig.jobkix-robot.json --pretty false` in Marketplace. No production image build is required to run these checks.
- Retention migration and UI deployment must be paired. Do not deploy the UI before installing the migration.
