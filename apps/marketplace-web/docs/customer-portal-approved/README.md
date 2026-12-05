# Approved customer portal implementation

The approved overview, orders, bookings, Wallet and family compositions now form the shared customer portal design. All other account destinations and linked family pages inherit the same compact white, navy and teal system. The implementation is based on commit `a3dcd59b23264ca2dcb467d39c7f7b0a3d2a7083`, retaining the preceding product detail, checkout, service detail and service-request changes.

## Coverage

See `route-coverage.json` for all 21 account pages, 15 linked family pages and the existing localized aliases. Portfolio views include products/kits, home care/recurring services, Academy, B2B quotations, subscriptions, Quality Check and the native detail journeys. Utility pages include favourites, required actions, documents, notifications, payments, support, settings and all Wallet views.

FR, EN and AR are supported. Arabic uses RTL. Linked legacy family pages use the existing account language preference; submitted category and option values remain native values. A compact desktop sidebar becomes a two-row horizontal navigation at narrow widths. Panels, controls and private account content have square edges, thin separators and small gaps. The public header and corporate footer and the native product-card component are unchanged.

## Data and actions

Existing repositories, authentication, ownership, API routes and payment authority remain in place. Native mutation bodies and Wallet CSV semantics are checked structurally against the baseline. The interface renders actual records and empty states. Unknown amounts render as an em dash; zero is shown as zero. Refund totals stay separated by currency. A registered request does not become a confirmed booking; missing providers and schedules are explicitly unavailable. Family overviews exclude private health notes and unpublished reports.

No production fixtures or invented financial benefits, assigned professionals, ratings or activity counts were introduced. The QA records in `scripts/customer-portal-approved/fixture.ts` are used only by the standalone browser harness.

## Editorial imagery

`PortalMedia` consumes the existing published `home` Imagery Studio configuration; there is no new database page key. These portal placements intentionally share their published image with the corresponding homepage placement:

| Portal placement | Existing slot |
| --- | --- |
| Editorial care/family/Wallet banner | `home.commerce.r1.heroCare` |
| Editorial orders banner | `home.commerce.r1.heroKits` |
| Home-care gateway | `home.commerce.r1.closing-home-services` |
| Development gateway | `home.commerce.r1.closing-development` |
| Montessori gateway | `home.visual.living-commerce-homepage.8` |
| Kits gateway | `home.commerce.r1.closing-kits` |
| Academy gateway | `home.commerce.r1.closing-academy` |
| Establishment gateway | `home.visual.living-commerce-homepage.3.5` |

Editorial images are labelled as editorial. Catalogue and child images do not consume these overrides. If the imagery endpoint is unavailable, existing local imagery remains and account controls stay accessible. The imagery validator now accepts existing exact registered camel-case commerce slot IDs; unknown slots, asset-ID checks and publication rules remain enforced. This corrects the conflict between registered `heroCare`/`heroKits` IDs and the previous lowercase-only generic key grammar.

## Verification

Run from `apps/marketplace-web`:

- `npm run customer:portal:typecheck`
- `npm run customer:portal:verify`
- `npm run customer:portal:browser`

The browser harness bundles the actual UI components with esbuild and serves explicit local API fixtures. It does not run a Next production build or access production data. It covers desktop and mobile widths, FR/EN/AR, zero corner radii, compact panel padding, no document overflow, empty states, native form commands, error handling, CSV export and imagery publication/fallback. See `verification.json` for the completed run. Shared server route loaders/authentication are verified by source contracts and TypeScript; the standalone harness is not a production end-to-end certification. The Wallet privileges server page uses an equivalent fixture composition for visual verification. Existing bank/payment integrations and production database execution were not exercised.

## Delivery boundary

No new SQL or migration is required. No production database writes, production build, workflow dispatch or deployment was performed. This is a committed source implementation on the no-build staging branch, ready for the normal release process.
