# Approved service detail R1 — 2026-12-04

Base: `a608b0acb446ed574f425481874a9496892b1740`, including the approved checkout and earlier consolidated homepage/product work.

The approved body is implemented in `service-commerce-experience/approved-detail`. The native service controller retains selection validation, saved drafts, booking/request routing, favourites, share and enquiry receipt handling. Shared header/footer, Gallery, Imagery Studio editorial resolution, ApprovedOfferCard and discovery handlers remain the existing components.

French, English and RTL Arabic share a dense three-column desktop hero, native preferences, compact anchors, inclusions/highlights, published format comparison, editable native plans, recurring planning, preparation, coverage, public provider profiles where present, source-derived mission stages, all public conditions, cancellation text, searchable details, practical answers, real compact reviews and native related cards. Missing fields are not manufactured. Studio hidden and responsive rules remain authoritative.

Announced narrative durations are informational only. They never create a variant, availability claim or calculated price. Published structured choices/ranges and plan configuration remain the native authority. Only a plan with an actual matching published duration and unambiguous price supplies a format price. The leading gallery image is preloaded; editorial and later imagery retain native lazy loading and override mappings.

## Service reviews

The existing compact review component now supports a service subject while preserving the product default. The service route is `/api/angelcare-marketplace/public/services/[slug]/reviews`. The server resolves the canonical published service by slug, validates origin, visitor and bounded review input, hashes the visitor and calls service-only RPCs. Ratings/counts/distributions come from recorded rows plus the existing additive historical baseline. Loading/unknown/error states do not fabricate numbers or comments. Submission requires a real receipt before success, retains drafts on failure and refreshes real aggregates on success.

`INSTALL_SERVICE_REVIEWS_R1.sql` is an additive, idempotent migration with service-only target checks, row privacy, publication filtering, idempotency and service-role-only RPC access. Install it in the deployment database before exposing service review submissions. It does not change product reviews or catalogue metadata. No production SQL or customer data has been written during this implementation.

## Local checks

- `node --test scripts/service-detail-approved/verify.cjs scripts/service-detail-approved/database.cjs scripts/service-detail-approved/api.cjs`
- `tsc -p tsconfig.service-detail-approved.json --pretty false`
- `node scripts/service-detail-approved/browser.cjs` (esbuild and Playwright test tooling; `SERVICE_DETAIL_CHROME` optionally selects Chromium and `SERVICE_DETAIL_EVIDENCE` selects output).

The browser harness renders actual service, gallery, reviews, enquiry and discovery components against explicitly isolated fixtures. It does not certify live database installation, real booking capacity or production payment handling. No Next build or deployment is invoked.

Delivery branch: `staging/service-detail-approved-r1-no-build-20261204`.

## Final validation

Targeted service and product TypeScript checks passed. Service validation: 13 contract/API/database tests and 24 browser checks, including Studio media overrides, one help-image placement, section visibility, all eleven native service destinations, 320–1440px geometry, real review POST/retry, saved selections, recurrence, duration ranges, priced plans and native card preview/comparison. Product regressions: 14 tests and 14 browser checks passed with the product review default unchanged.

Source photos and offer content remain authored data; UI labels cover FR/EN/AR and catalogue copy retains the existing locale fallback. No invented translations of missing catalogue content, age limits, service areas, caregiver identities, format prices or reviews were inserted.
