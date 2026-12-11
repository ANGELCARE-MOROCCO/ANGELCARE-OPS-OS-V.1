# KidFlix Universal Content Presentation R8

Based on the approved R7/R2.3 Marketplace release. No database migration, no publication changes, no new player engine.

- All 16 category card adapters use the existing scoped catalogue/document/storefront RPC followed by a server-only, batched projection of authorized published release IDs and active native vault MIME. Cover and unrelated assets are not treated as content. Scope and rights checks mirror detail hydration. No raw release manifests or vault rows are exposed.
- Primary content identity is independent of download permission. Output-only documents keep verified PDF/PNG recognition; output authorization remains unchanged. Existing SQL format facets remain download-format facets (not full-content search).
- Detail hero, resource information, active player label, PDF classroom sizing and immersive policy use actual bound content. Native educational engines remain in place. Existing HTML package security and download routes are not changed.
- The PDF browser iframe retains the proven media transport and toolbar. Remove permanent Retry and explanatory warning; a real image/iframe error can expose a retry. Browser iframe HTTP failures cannot all be detected from the parent, so the explicit original-document link remains available.
- Reading uses the existing immersive stage; no expanded PDF clone. Other shared dialogs portal to the document body. Square-edged neutral command strips replace the gradient, and image zoom applies to the actual reading image. Classroom timers and native session tools remain.
- Regression test: node --test scripts/verify-kidflix-universal-presentation-r8.test.cjs (requires repository dependencies). Test all 16 families, seven source formats, permission independence, missing sources, unsafe URLs, cover-only and output-only cases.

Release validation remains required: full compilation, browser desktop/mobile/RTL and classroom/immersive regression, actual catalogue and vault latency, PDF cross-browser behavior. No build or deployment is authorized for this staging revision.
