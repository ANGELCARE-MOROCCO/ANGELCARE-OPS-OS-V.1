# Continuous reference logo rails R1

Two compact rails are placed immediately before the existing footer on the AngelCare Marketplace homepage and twelve canonical storefronts, in French, English and Arabic. The approved shortlist contains 35 partner prospects and 40 customer/organisation prospects. Public labels explicitly identify prospects; no relationship or endorsement is asserted.

## Behaviour and scope

The feed moves physically right to left in every locale, continuously at approximately 18 pixels per second. There are no buttons, anchors, pause controls, hover/focus/touch pauses, drag handlers, carousel timers or motion toggles. The screen animation also continues under reduced-motion preferences, as explicitly requested. Printing produces a readable static list.

Two identical, fixed-width groups form each seamless CSS transform loop. Only the first group is exposed to assistive technology; the repeated group is inert and aria-hidden. Both groups consume the same imagery setting, so replacements and hiding apply consistently throughout the loop. Full names remain readable if an image fails. Display order interleaves geographic markets without dropping, duplicating or changing the approved shortlist.

The route allowlist is the homepage (including its accueil alias), families, home-services, development, kits, academy, establishments, hospitality, health-partners, corporates, partner-os, quality-check and professionals. Detail pages, search, account, checkout, requests, admin, KidFlix and SANILA are excluded. Legacy nested public shells are handled by a context boundary so the outer footer receives one pair, not duplicates. Shared header and footer markup/style are unchanged; a reconstruction test proves the original shell is identical after removing the new boundary and insertion.

## Assets and Imagery Studio

All 75 brand identities use locally cached assets. Public rendering does not hotlink external logo services. Assets comprise pinned Simple Icons vector marks and domain-published brand icons accompanied by correctly typeset organisation names. The exact retrieval sources, dimensions and hashes are recorded in `asset-provenance.json`; these assets do not represent invented partner/client identities. Raster marks are safely embedded in local SVG image containers. No externally referenced image, script or foreignObject is accepted in the cached SVGs.

The existing Imagery Studio has 75 exact single-image identity slots on each eligible page. Existing page permissions and native-vault replacement/hiding remain in place; no new admin workspace or database schema is introduced. All logos are warmed when the section approaches the viewport. The animation remains independent of image/config loading and continues without interaction controls.

## Verification

- `npm run reference-logo-rails:typecheck`
- `npm run reference-logo-rails:test`
- `npm run reference-logo-rails:browser`

The browser harness uses the actual rails, Imagery runtime and existing corporate footer, with a local fixture only for configuration delivery. It exercises all 13 routes × 3 locales × 3 widths (1440, 390, 320), hidden clone accessibility, no overflow/controls, right-to-left motion during hover/touch/reduced-motion, loop geometry, excluded routes, nested shells, all logo decodes and Studio replacement on both copies.

Five existing preservation seals are updated only for the intentional shared-shell insertion. The new reconstruction guard separately protects the original complete shell and footer. The existing approved storefront, imagery, portal and service-configurator suites remain in use.

No SQL, production data mutation, build or deployment is required or triggered by this source delivery. The versioned implementation is committed to an isolated staging branch with `[skip ci]`.
