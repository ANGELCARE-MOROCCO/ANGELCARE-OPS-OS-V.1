# Approved B2B solution and request experience — R1

Implements the approved dense, square-edged solution detail and following request page in French, English and Arabic. The public shell, header/footer, native discovery cards, session API wrappers, price/capacity checks and operational reception remain in place. The page uses the existing nine B2B schema definitions rather than a parallel catalogue.

## Coverage

| Native schema | Existing CTA destination |
| --- | --- |
| school-managed-programme | quotation |
| school-staff-reinforcement | quotation |
| hospitality-kids-programme | quotation |
| corporate-childcare-benefit | quotation |
| health-adjacent-programme | quotation |
| event-venue-programme | quotation |
| partner-os-plan | subscription |
| quality-check-assessment | quotation, assessment intent retained |
| custom-managed-solution | quotation, diagnostic intent retained where configured |

The native action contract remains the route authority. These are request journeys, with actual outcomes and public references returned by the existing server. Submitting a brief does not invent an approved quote, paid order, subscription activation or guaranteed capacity.

## Design and source boundaries

- Compact gallery/identity/decision opening, anchored sections, source-defined modules and deliverables, populations, deployment, commercial conditions, governance, searchable facts, FAQ, compact reviews and native discovery.
- Studio image slots, section hiding, ordering, titles and responsive visibility remain supported through the existing dossier. Existing editorial images are labelled as editorial and never counted as product media or proof.
- No fabricated ratings, testimonials, prices, availability, certifications or completed projects. Missing source content is omitted or explicitly left unconfirmed. The review section remains visible in empty/loading/error states.
- The corporate example retains its actual quote-only status, published reference population of 500 and minimum of one site. Those catalogue facts do not prefill the customer's requested population/site count. Local territories and the 45-day indicative preparation period retain their published qualification.
- Customer scope is stored in a bounded `b2bScope` object alongside the existing organisation and brief. It is transported through the item-scoped draft, session configuration, conversion configuration, handover event and outcome snapshot. It grants no price, eligibility, policy or operational authority.
- Only native customer fields and published variant-group choices can modify the B2B configuration; server validation restores catalogue policy from the canonical item. Publisher metadata requirements are not imposed on customers. Native price and availability revalidation still runs.
- Organisation identity reaches the existing CRM reception identity context. Optional preparation checkboxes do not pretend to upload documents. Child identity/health data is explicitly discouraged.

## SQL — install one file once

Run **INSTALL_B2B_REVIEWS_R1.sql**, or its identical migration:
`supabase/migrations/20261205170000_angelcare_b2b_reviews_r1.sql`.

Do not run both copies as separate installations. The script is additive and idempotent: it creates B2B-only review storage, indexes and read/submit functions, with published schema/target checks and server-only database privileges. The API exposes bounded public review fields. It does not rewrite catalogue metadata or historical rating baselines.

No other new SQL is needed for the structured request or CRM handoff; they use the existing JSON configuration and operational reception migration. Existing native conversion/reception migrations must already be installed. Production SQL was not executed by this change.

## Verification

- `npm run b2b:approved:typecheck`
- `npm run b2b:approved:verify`
- `npm run b2b:approved:browser`

The browser harness renders the actual React components with isolated local API fixtures: three languages, five viewport widths, nine schema scenarios, missing content, Studio overrides, disabled actions, real request payloads, commit retries, invalid/expired/unavailable outcomes and review submission/error behaviour. The source fixture is a sanitised public offer snapshot; synthetic QA variations are confined to scripts and never imported by production.

Repository tests execute the actual create/update/revalidate/commit handlers against isolated adapters. SQL tests apply the actual installer twice to local PGlite and verify aggregates, public fields, idempotency, target isolation and privileges. Product/service/course regression tests remain passing. The preservation hashes for journey intent, source-aware category repository and selection transport were advanced only for the intentional B2B extensions; their non-B2B behaviour is exercised by the existing service repository and intent tests.

No Next production build, deployment or production transaction was triggered. Browser fixtures do not establish live database installation or live operational capacity.
