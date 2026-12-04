# Approved AngelCare product detail R1

Implements the approved compact product-detail projection in the existing shared `ProductCommerceExperience`, used by native canonical product worlds and `StudioProductWorldRuntime`. The shared shell, header/footer, approved recommendation cards and purchase authorities are retained.

## Layout and data

Three-column desktop hero (native gallery, identity/facts, transactional selection), compact anchor row, essential facts, editorial overview, content rail, full specifications, source-declared usage contexts, editorial campaign, preparation/use, delivery/handover/conditions, FAQ, always-present compact reviews, native recommendations/comparison and a selection recap. On mobile the hero stacks, anchors scroll horizontally and reviews reorganize into a compact two-column summary/list with the form below.

EN/FR/AR interface copy and RTL are included. Only authored public fields render; unknown dimensions, prices, variants, certificates and review statistics are never manufactured. Digital, subscription, variant and unavailable-product branches retain their native semantics. Native JSON content is expanded into actual declared components, human-readable enums, icons and compact paired fields. Existing section visibility and names, editorial overrides and product-media bindings remain authoritative.

Published product media remains the gallery source. Existing 15 category-specific editorial photographs are reused; icons are bundled Lucide SVG components. The new optimized `cutting-booklets-editorial.webp` sheet contains five explicitly labelled illustrative booklet panels and one usage scene. It applies only to the matching, declared cutting-booklet content; other products do not inherit those illustrations. Per-entry authored images or native media keys `contents:<content-entry-key>` take priority. The original generated artwork is retained separately; no screenshot UI is shipped as a product image.

The primary product image is preloaded with high priority. The single optimized booklet sheet is preloaded at low priority only when its matching content will render. Other photography and native thumbnails use lazy loading. No unrelated category or video assets are eagerly downloaded. The existing product editorial controls can replace description/context/contents/detail/help or campaign media without changing the template.

## Reviews

The previous view hid reviews unless metadata already contained a note/count. Reviews now retain their full compact footprint in loading, empty, error and populated states: overall score, factual distribution, sortable/paged comments and a directly exposed rating/name/comment form. The hero and anchor row link to the section. Values load from the canonical product slug endpoint; successful POST refreshes the list and hero summary. Failed requests retain the user's text; repeat submissions retain an idempotency key.

This checkout contains no customer-review submission/list RPC to reuse. The change therefore adds a small product-only API and additive SQL migration, using the existing canonical catalogue target and server response/visitor conventions. No vehicle, service, partner, KidFlix or historical-import authority is modified. Existing catalogue rating/count metadata is preserved as a separate additive baseline. A five-star distribution is shown only when complete distribution data exists, rather than inventing a breakdown of historical aggregates.

**Database installation is required for live review read/write:** run `INSTALL_PRODUCT_REVIEWS_R1.sql` once against the Marketplace database. It creates a product-bound review table and two service-only RPCs, preserves canonical metadata, enforces published product/kit targets, idempotency, actual aggregate calculations and short-window spam throttling. Guest submission is supported; there is no extra login or double-approval gate. Private visitor hashes never enter public responses. The SQL was verified in an isolated embedded PostgreSQL instance, including a repeat installation; it has not been applied to production from this workspace.

## Verification

- Targeted TypeScript compilation: `tsc -p tsconfig.product-detail-approved.json --pretty false`.
- Pure projection and actual PostgreSQL migration/RPC tests: `node --test scripts/product-detail-approved/verify.cjs scripts/product-detail-approved/database.cjs` (requires the existing PGlite test dependency).
- `scripts/product-detail-approved/browser.cjs` bundles actual React components in an isolated local test harness, with real-source catalogue facts and explicitly local API fixtures. No production requests or writes occur. Checks cover FR/EN/AR, 1440/768/390/320 widths, gallery zoom, native card previews/comparison, favourites, basket receipts, variants, digital/missing states, review submission/recovery and asset preloads.
- The shell, footer, card source and native transactional handlers are verified outside the redesign scope. Browser screenshots are QA evidence; they are not product assets.

The recovery checkpoint and final source remain on a no-build staging branch. No workflow dispatch, production/container build, deployment or production SQL execution is performed.
