# Approved compact service request configurator R1

Base: `c1fb82397833eab049166c2a029a6e85bffc25ad`, including the approved service detail, product detail/reviews and checkout work. The approved projection is the service request **after** the detail CTA, not another service-detail redesign.

The existing `/angelcare-marketplace/{locale}/booking/{slug}` and native service quotation routes now present a compact white/navy/teal body: selected offer, source reference, three stages, preferences, contact, verification matrix, sticky live summary, explicit agreements and request receipt. French, English and RTL Arabic share the design. Controls are 28–32px; panels use 6–8px padding, fine borders and shallow corners. Responsive columns collapse without horizontal overflow. The existing header, footer, product cards, product detail, checkout, payment component and route/API wrappers are unchanged.

The supporting content uses the **same public dossier authority** as service detail: published inclusions, practical facts, preparation, cancellation, exclusions and source-derived questions. Missing sections stay absent. The actual service image is preloaded; additional imagery is lazy loaded. The existing editorial resolver retains offer/Studio overrides and media-key mappings; promotional imagery remains labelled editorial.

## Native request contract

| Area | Behaviour |
| --- | --- |
| Scope | Only `base_family=service` configuration pages receive this body. Product, Academy and B2B configurator presentations retain their existing body. |
| Preferences | Date, time, city, duration and requested child count are native customer intent; optional when the source schema does not require them. A duration announced in source text is a preference, never a fabricated priced variant. Child count has the native 1–99 payload bound, not a claim of service capacity. |
| Options | Only offered option subsets and active published variants appear. Optional published lists are not automatically selected. Required native recurrence/variant choices remain required. |
| Catalogue boundary | Service request validation checks customer choices against the published offer. Publication/import validation is unchanged. Missing merchant authoring fields are not customer requirements; requests cannot rewrite published price, policy, age or capacity. |
| Identity | Full name plus email **or** phone; no forced account creation. No new address, allergy, child or emergency-contact intake fields. Published preparation requirements remain informational. |
| Price | Published starting price is separate from the checked amount. Starting/hourly/daily price models and quotes never appear as a final total. No price × duration/child arithmetic, shipping, savings or payment claims. |
| Availability | Actual native decisions; manual review and hold-required responses are labelled pending. Requested slots are not guaranteed bookings. |
| Verification | Native create → configuration PATCH → revalidate. Changes to contact or configuration invalidate the check. Expired checks immediately disable confirmation. Expired journeys create a new session with the current draft. |
| Confirmation | Fresh server snapshot/session, explicit terms/privacy and conditional non-medical agreement required. The backend enforces fresh service verification, not only the UI. |
| Retry | Same create key survives lost responses. Server lookup recovers an existing owned session, including a uniqueness race. Native stable confirmation key and action lock remain. Storage-disabled guests retain one visitor identity in memory for the tab. Completed receipts recover without creating another handover; cleared preferences explicitly replace earlier merged values. |
| Receipt | Actual returned `public_reference` only. Inputs lock after recording; copy/account/support actions remain. Receipt explicitly awaits operational validation and makes no delivery/payment claim. |

## SQL

**No new runtime migration is required by this redesign.** Run `VERIFY_SERVICE_REQUEST_PREREQUISITES_R1.sql` only to inspect the existing runtime; it is read only and safe to rerun. It reports missing tables/RPC/permission instead of installing anything. No production SQL was executed during this implementation.

The earlier, independent detail-review installers remain at:

- `docs/product-detail-approved/INSTALL_PRODUCT_REVIEWS_R1.sql`
- `docs/service-detail-approved/INSTALL_SERVICE_REVIEWS_R1.sql`

They are not service-request migrations. Do not infer that either is installed in production from repository presence. If the prerequisite audit reports missing native runtime components, inspect the existing migration ledger before applying older platform migrations.

## Verification

Run `npm run service:request:typecheck`, `npm run service:request:verify`, and `npm run service:request:browser` from `apps/marketplace-web`. Browser validation uses actual React components and native service validation with explicitly synthetic local API responses. It is not a live booking/payment test.

The browser runner accepts `SERVICE_CONFIGURATOR_CHROME`, `SERVICE_CONFIGURATOR_PLAYWRIGHT` and `SERVICE_CONFIGURATOR_EVIDENCE`. It checks FR/EN/AR at 1440/1024/768/390/320px, transferred choices, contact, verification freshness, unavailable/quoted/held results, conditional consents, storage failure, retry idempotency, receipt locking and editorial image overrides. Contract tests also protect shared shell, cards, details, checkout and unchanged route/API wrappers by hash.

The read-only audit is exercised against empty and installed fixtures with PGlite; repository handlers are checked with an isolated service-client fixture. Final validation passed TypeScript, 20 contract/backend/database tests and 31 browser checks. See `verification.json` for recorded local results and practical limits.

Source delivery: `staging/service-configurator-approved-r1-no-build-20261204`. Build, image publication, deployment and production database writes remain untriggered.
