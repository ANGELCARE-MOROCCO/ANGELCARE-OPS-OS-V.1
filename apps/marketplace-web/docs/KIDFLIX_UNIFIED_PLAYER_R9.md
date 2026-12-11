# KidFlix R9 — Unified Player Controls & Responsive Presentation
Approved scope: A01–A15 in the pre-deployment audit. This revision does not change published content, categories, core native engines, HTML sandbox, progress, download permissions, admin workflows or database schema.

| Finding | Source correction |
|---|---|
| A01/A04 | NativeViewToolbar stays in normal and immersive flow; existing HTML toolbar stays accessible. |
| A02 | Mobile grid order follows DOM: hero/cover and player, resource sidebar, contextual tabs, related. |
| A03 | Orientation is independent of expanded state; lock only reported after browser success. Unsupported orientation requests produce a manual rotation notice. |
| A05/A06 | Remove media-cloning artwork, study and slide modals; gallery selection uses existing stage. Generic dialogs remain available. |
| A07/A08 | Mixed and lesson files register real zoom. PDF native iframe unchanged; viewport-width control is explicitly not internal PDF page zoom; reset width and original document remain. |
| A09 | Active native renderers register actual current media, including shuffled/subset/flipped cards, rather than the unfiltered collection. |
| A10 | Single presentation lease, class entry waits for prior exit, class HTML uses same owner, shared reversible scroll lock and nested dialog focus routing. |
| A11/A12/A13 | Square-edged, compact controls, explicit touch targets, no full-screen toolbar overlay, remove conflicting hiding and sizing rules, preserve native content zoom. |
| A14 | Four concurrent catalogue page workers; per-request scoped release/media promise cache, bounded batch sizes and unchanged media rights checks. |
| A15 | Existing regression gates updated for approved behavior; new source/logic gate and local browser harness updated for 5 content families, 3 locales, 3 fullscreen mechanisms, 2 viewports. |

PDF zoom caveat: native browser plugin page controls are browser-owned. Viewport width scales the real iframe viewport; no claim of controlling internal page scale. Native orientation and browser video fullscreen are feature-dependent. Do not substitute another renderer.

Verification commands from apps/marketplace-web after installing the repository dependencies:
- node --test scripts/verify-kidflix-unified-player-r9.test.cjs scripts/verify-kidflix-universal-presentation-r8.test.cjs
- node --test scripts/verify-kidflix-immersive-r7.test.mjs scripts/verify-kidflix-player-skill-r1.test.mjs
- node scripts/kidflix-mobile-fullscreen/browser.cjs (requires existing QA harness dependencies esbuild, playwright, @sparticuz/chromium).
- Full TypeScript/Next compilation, real PDF/browser visual verification on desktop/mobile, Class Mode, RTL, real vault latency, rights expiry and all 16 families/64 modes before deployment.
- Refresh the existing exact-file release provenance manifest for the final approved release, including R8/R9 delta and staging ancestry.

No image build or release deployment is authorized by this staged change.
