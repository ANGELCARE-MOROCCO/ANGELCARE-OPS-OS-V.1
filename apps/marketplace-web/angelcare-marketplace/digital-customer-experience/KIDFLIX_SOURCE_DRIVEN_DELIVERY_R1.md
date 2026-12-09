# KidFlix — public media delivery R1 and source-driven delivery audit

## Implemented
The published gallery image route uses the same native signed transport as the cover route. All existing active-release, scope, asset and MIME checks remain. The authenticated opt-in publication-status binary probe now includes card fronts/backs and native image units, and uses the same signed transport. Probe remains bounded to three assets; a passing sample is not an exhaustive transport certification. Existing release IDs and draft data do not change.

The existing native cover regression fixture is extended to cover signed gallery PNG/JPEG transport, missing assets, stale releases, cross-site requests, inactive media and invalid bytes. Run with the existing Node 24 VM module test invocation. No database migration.

## Source-driven delivery — proposed next release (not implemented here)
Category is educational intent and merchandising, not file type. Maintain the existing family/subtype and original language. The administrator selects the primary delivery for each edition, separately from supplemental materials and print/download outputs. Resolve a single validated delivery plan from saved source slots and authoritative media MIME, not filename extensions, category assumptions, cover or merely the presence of outputs.

| Source | Renderer | Example |
| --- | --- | --- |
| Native image units/cards | Gallery, study or image reader | Printables, visual cards, stories |
| Primary PDF | PDF reader with page navigation | Printables, visual cards, storybooks, courses |
| Validated HTML package | Existing sandboxed interactive player | Any supported family, subject to package/locale checks |
| Audio/video | Native media renderer with supported range/streaming | Narration, lessons, demonstrations |
| Mixed native sources | Ordered units with per-unit renderer | Courses, books, mixed activities |
| Text / native assessment | Existing authored player | Native questions, text, planners |

An output-only PDF must not silently become the main experience. Provide an explicit promotion to primary source (with preview and preserved original content). Do not claim interactive flashcards from a static PDF. HTML remains package-scoped and must not run as arbitrary uploaded HTML. Maintain locale-specific media/HTML selection, access rights, expiry, scope and active published-release checks. Preserve current print/download permissions; source preview is distinct from downloadable delivery.

## Verified existing gaps
- delivery-contract.ts supports native vs HTML selection and retains native data on HTML switch; it is not a complete multi-MIME primary-source contract.
- validation.ts accepts image or PDF units for printables, but visual-card native slots and modes have independent constraints. PDF outputs do not imply a populated card gallery.
- detail/shared.tsx uses raw PDF URLs and the image proxy. The reader route redirects eligible native media URLs and otherwise uses legacy fetching; document download also uses legacy fetching. These need separate range/reader and download entitlement regression tests before changing them.
- Audio/video direct URLs need real anonymous transport/range checks, not a full-file buffered proxy intended for images or PDF.
- Storefront facts derive download formats from enabled ready outputs, so a source-only image gallery or PDF may have no format facet. Show primary source format and downloadable formats as separate facts; do not label a source as downloadable unless authorized.
- publication-status default verifies metadata and discovery, not every source byte. Its authenticated probe is sampled, not exhaustive. Add per-placement transport verification and actual browser rendering in the production acceptance workflow.

## Acceptance plan
For each supported family and EN/FR/AR edition: verify admin preview and published projection use identical selected source semantics, render actual content, preserve category/filter placement, and respect source rights. Cover and educational content are independently verified. Test all configured source IDs, image bytes and dimensions, PDF page rendering, video/audio seeking, HTML sandbox load and errors, mobile/desktop/classroom, language switching, output permission, stale release, wrong tenant, revoked asset and retry. Compare normal unfiltered category pagination and exact-key discovery; a keyed discovery pass does not certify default listing position. No auto-republication, category reclassification, root recreation or rights override.
