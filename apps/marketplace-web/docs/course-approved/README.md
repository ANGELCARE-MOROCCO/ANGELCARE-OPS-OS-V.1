# Approved Academy detail and enrollment experience

The approved course projection is implemented in `academy-commerce-experience/approved-detail`, and its next-step form in `customer-experience/approved-academy-configurator`. Both use the existing public course dossier and the native conversion controller. Base commit: `a1caeec2a80e62dbe5a1475c25306ec0d64b2e89`, retaining the completed product, checkout, service, service-request and customer-portal changes.

## Presentation

French, English and RTL Arabic share a dense three-column course opening, square edges, tiny controls, atomic icon/fact cells, section anchors, learning outcomes, searchable curriculum, retained learning brief, inclusions, organization/session details, public trainers, conditional assessments and credentials, pathway links, preparation, source-derived progression, conditions, a compact searchable field summary, practical questions, visible compact reviews and native offer discovery. Full characteristics remain available through search and the expand control. Existing source copy follows its native locale fallback; missing translations are not fabricated.

All five native Academy schemas are covered: `academy-course`, `academy-cohort`, `certification-pathway`, `parent-workshop`, and `institutional-training`. Explicit Studio hidden/responsive section rules and existing editorial placement configuration remain authoritative. The shared public header/footer, native offer-card component, enquiry handlers, catalogue repositories, enrollment route loader and conversion APIs are preserved.

Native course media remains native. If no course photograph is published, the configured editorial visual is used with an explicit editorial label. Documents and other real course assets remain accessible in the gallery. The initial visual is preloaded; subsequent editorial and discovery images retain native loading. Existing editorial source/Studio overrides are reused, with no new invented gallery assets or named trainers.

The published study course remains the source example: `Accueil parent premium à l’entrée`, `CAT-889407E33D`, starting at 4,100 MAD, on site, in French, starter group 3–8, duration 6–15 hours according to scope, no certification announced. The four outcome axes are not advertised as four authored video lessons. No fictional dates, available seats, discount, rating, credentials or trainer identities were added.

## CTA and enrollment

Course CTAs retain `nativeDetailPath` and the existing saved-selection/query handoff. Course, cohort, pathway and workshop conversions go to the native `/[locale]/enrollment/[slug]` route. Institutional training retains its native quotation route. The new form presentation is selected for the Academy world in `ConfiguratorPage`.

The following page retains contact identity, organization/individual participation, published choices, real cohort selection and the learning brief. The existing controller still creates the session, patches the configuration, validates price/availability, checks current verification and consents, and commits with the native idempotency key. Editing after verification invalidates readiness; unavailable, expired and invalid sessions cannot submit. A receipt is displayed only after the server returns a real public reference. It represents a received request, not a paid booking or guaranteed place. Follow-up links lead to the customer Academy portfolio and support.

## Course reviews: one SQL installation

Run **`INSTALL_COURSE_REVIEWS_R1.sql`** in the deployment database before exposing course-review submissions. The identical migration is also recorded at `supabase/migrations/20261205090000_angelcare_course_reviews_r1.sql`. These are two copies of the same migration, not two separate installation steps. The course layout and native enrollment flow require no other new SQL from this change.

The migration is additive and idempotent. It installs the course review table and course-only read/submit RPCs, validates the canonical published Academy schema and kind, filters hidden reviews, isolates targets, preserves retry idempotency, and exposes only public review fields. RLS and function privileges restrict direct access to the service role. Existing product/service review tables and functions are unchanged.

The HTTP bridge resolves the canonical course by slug through the existing discovery view; client-supplied target IDs are ignored. It checks origin, bounded input and visitor reference, hashes the visitor, calls the course-specific RPC, and combines real native aggregates with an existing source baseline when present. Empty/loading/error states do not manufacture scores or comments. A failed submission retains the draft and never announces success. The compact review section remains visible even when there is no rating.

## Verification

From `apps/marketplace-web`:

- `npm run course:approved:typecheck`
- `npm run course:approved:verify`
- `npm run course:approved:browser`

The browser harness bundles the actual UI components with esbuild and runs local explicit API fixtures. It covers FR/EN/AR, desktop/tablet/mobile widths, geometry, zero corners, compact panel padding, Studio visibility, missing data, all five native schema variants, source-based curriculum/cohorts, selection handoff, review submission/retry, enquiry receipts, and enrollment success/failure/staleness. Synthetic QA scenarios remain in test tooling; source-course facts were captured from the public catalogue for the design study. The database test executes the actual migration twice and checks target isolation, privacy, aggregation, retries and privileges. Public server route loaders and native mutation logic are protected by source hashes.

See `verification.json` for the final local results. These checks do not certify a production SQL installation, live capacity, payment settlement or live transaction. No Next production build, workflow dispatch, production database write or deployment was performed.
