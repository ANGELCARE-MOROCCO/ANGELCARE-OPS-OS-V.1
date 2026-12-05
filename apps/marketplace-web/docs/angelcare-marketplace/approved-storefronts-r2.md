# Eight approved commercial storefronts — R2

Scope: development, kits, Academy, health partners, corporates, Partner OS, Quality Check and professionals, in French, English and Arabic. Changes concern storefront bodies only. The common header, footer, offer cards, price authority, publication/territory rules and conversion handlers remain unchanged.

## Design and merchandising

Eight separately composed tall pages use a white base, compact square geometry, cobalt, magenta, violet, coral and yellow, editorial photography, six campaign positions per page, three campaign carousels, themed entry points, contextual audiences, photo stories, preparation tools, comparisons and five contextual FAQs. Rails preserve the approved native card design at a smaller scale, five-pixel gaps and soft background motifs. Paired rails have a desktop divider.

- Development: language, Montessori, motor/sensory exploration, family/organisation contexts, native services and clearly identified linked kits.
- Kits: formats, animals/world/counting/fine-motor themes, use contexts, published languages and linked development offers.
- Academy: educational practice, safety, family relationships, team organisation, native training cards and programme resources.
- Health partners: native partner programmes and family services, birth/reception/inclusion contexts and explicit non-medical boundaries.
- Corporates: real employer programmes, eight editorial service interests, employees/RH/management contexts and aggregated reporting boundaries.
- Partner OS: native published plans, exact published amounts and billing periods, modules, roles, organisation/network contexts and demonstration enquiries.
- Quality Check: scope preparation, six organisation contexts, method, explanatory report structure and actual enquiry. No fabricated scores, certification or audit offers.
- Professionals: professional contexts and progression preparation, clearly labelled linked Academy inventory and the existing provider access route. No invented vacancies or job guarantees.

The projections are the approved eight revised, taller images from this conversation, identified by generation IDs a44e327f, f7aee25f, ff81082a, 785d5cdb, 09d66ba6, 992accc4, 92dc37c8 and 875aab9f. Implementation remains semantic, responsive UI; the reference rasters are not pasted over live cards or fields. Native data takes precedence over any price or entitlement accidentally depicted in a projection.

## Data and interactions

The renderer consumes existing `StorefrontExperience` and `NativeContext`. Native membership and additive storefront assignments remain authoritative. Complete pagination is preserved. Linked universes are fetched in the same locale and territory, retain their source identity and expose temporary read failures separately from genuinely empty inventory. Editorial interests do not create offers or plan entitlements. All canonical own-world offers remain reachable in the filterable catalogue, including those without a thematic keyword match.

Rails use at most 20 distinct real offers, physical right-to-left feed at approximately 14 px/s, native horizontal scrolling, drag and keyboard controls. Motion pauses offscreen, when the document is hidden, on hover/focus/interaction, on explicit pause and for reduced-motion preferences. Fractional movement is accumulated to avoid integer scroll rounding stopping slow feeds. Campaigns have manual navigation, persistent pause, touch navigation and reduced-motion support.

Native save, compare, preview, share and detail actions retain their existing controller/API. Selection failures are visible. Preparation stays bounded and expresses preferences, never eligibility or activation. Real plan IDs accompany the prepared enquiry. Existing enquiry validation, consent, retry and server-confirmed references are reused. Development uses the protected family request; Academy uses its existing request route; Kits preserves product purchase journeys and the existing basket. Native French-only programme/plan data is retained as published; editorial navigation and communication are translated.

Existing explicitly published custom Studio worlds retain their existing precedence. The eight redesigned pages replace their native/builtin fallback compositions. No new publication gate is introduced.

## Imagery Studio

147 exact editable editorial placements are registered in the existing Imagery Studio registry, including heroes, campaign scenes, audience photos, module images, stories, previews and related-world illustrations. Existing optimized repository assets provide every default. Offer covers remain resource-owned. Existing hero overrides and published editorial copy/media continue to work.

The existing Studio supports up to twelve native-vault images, mobile media/focal points, sequencing, replacement, hiding and its existing publication workflow. No new admin workspace or database schema is introduced. Reproduce/verify the manifest with `approved-storefronts:r2:imagery`; regenerate it with `node scripts/approved-storefronts-r2/generate-slots.cjs` after intentionally changing placements.

## Verification and delivery boundary

Commands from `apps/marketplace-web`:

- `npm run approved-storefronts:r2:typecheck`
- `npm run approved-storefronts:r2:test`
- `npm run approved-storefronts:r2:imagery`
- `npm run approved-storefronts:r2:browser`

The browser harness runs actual production React components, native cards, Imagery runtime and enquiries against explicitly QA-only API/catalogue fixtures. It checks 8 pages × 3 languages × 1440/390/320 widths, tall compositions, internal anchors, no document overflow, the 20-card limit, filters/sort/reset/pagination, native interactions, small-screen Arabic previews, actual slow motion/pause, plan identity, enquiry error/retry/server reference, image replacement/hiding and empty/error states. Screenshots are generated only as test evidence. It does not run Next build or submit production enquiries.

Protected source hashes certify the shared shell/footer/card and existing workflows were not modified. Additional regression suites cover 66 immersive storefront checks, 45 storefront-placement checks and 11 public imagery tests. A legacy home-services harness has a pre-existing JSON-import loader limitation (`schema-contracts.json.tsx`); it is not counted as passing. Its production repository and protected source paths are unchanged by this delivery.

No SQL is required. No migration, production transaction, build or deployment is performed. This implementation is delivered on an isolated staging branch with `[skip ci]`; live release consolidation/deployment is a separate action.
