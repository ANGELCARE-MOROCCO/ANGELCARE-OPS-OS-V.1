# AngelCare Payload Integrity 360 — Protected Intervention R1

## Release status
**Candidate only. No production deployment, merge, migration, or flag activation.**

Source pin: `363db9ea797f1b72b93ec5670a517071ab297fd1` from `upgrade/next-angelcare-upgrade`.
This is separate from the diverged OPS migration and Coolify Marketplace branches.
PR #30 (Publisher Discovery) remains outside scope.

## Target and risk boundary
The published Studio homepage can render the source-owned Living Marketplace:
`getPublishedStudioHomepage -> StudioPublishedRenderer -> getHomepageExperience
-> LivingMarketplaceHomepage -> LivingCommerceHomepage -> contract/useCommerce/ExperienceUI`.
Fallback Flagship remains unchanged.

This patch minimizes JSON objects **only** at the existing Living Marketplace client
boundary, without changing full server-side CMS, Supabase, catalogue, booking or
product-detail records. The default behavior stays byte-for-byte on the original path.

## Enable in non-production only
Set server environment `ANGELCARE_HOMEPAGE_PAYLOAD_LITE_R1=enabled` **only**
in a supervised staging/canary deployment, after typecheck and tests pass.
Unset the variable and restart the staging process to revert. No frontend
`NEXT_PUBLIC_` variable and no database migration are involved.

## Consumer field audit
* `canonicalItems` requires complete eligible item **identities** and an
  explicit empty `catalogItems` when no products exist.
* `matchesNeed/schema` require category memberships, item type, service
  capability, audience, sellable type and schema key.
* `ageRanges/matchesGoal` require defined age/domain/configuration keys.
* `LivingCommerceHomepage` reads configuration `components`.
* `useCommerce` requires item IDs, saved/compare selections, locale,
  territory scope, and stable API calls.
* `ExperienceUI` requires existing price, availability, slug, title and media.
* Flagship, admin, Studio CMS documents and Experience360 must remain intact.

## Frozen constraints
No code, schema, data, UI/CSS, routing, checkout, SEO, CDN, Caddy,
Coolify, KidFlix or JobKix changes outside the two existing runtime lines.
Do not replace `catalogItems` with curated rails or truncate the inventory.
Do not change `HomepageExperience` or `HomepageItem` TypeScript contracts.
Do not deploy from `infra/coolify-marketplace-migration` by accident.

## Independent acceptance gates
1. Confirm exact deployed application **image digest** vs source SHA, record
   the original immutable image and rollback mechanism.
2. CI passes source contract/parity tests, plus full TypeScript and
   Marketplace production build against the candidate branch.
3. Capture fresh, uncompressed HTML and RSC payloads for FR/EN/AR,
   authenticated and unauthenticated, before/after using the same data snapshot.
4. Confirm total catalogue counts, identities, order, ages, goals,
   localization, prices, discounts, availability, save/compare/search, basket,
   checkout, source media, CMS publication revisions and SEO Power parity.
5. Confirm desktop/mobile visual screenshots and no console/hydration errors.
6. Canary in staging; then explicit reviewed production authorization,
   immutable digest, rollback verification and production observation.

**Any failed/unknown gate => no merge and no production release.**
Actual uncompressed HTML target: <= 1 MB (aspirational <= 500 KB);
functional and provenance correctness outrank payload reduction.

## Known limitation
The focused tests use representative deterministic fixtures, not live Supabase
snapshots. This PR is insufficient evidence for production activation without
independent end-to-end and real payload acceptance.
