# Marketplace homepage commerce R1

The approved two-part projection becomes one continuous homepage body in French, English and Arabic. Both the published Living Marketplace world and the locale-root fallback use `MegaCommerceHomepage`. GlobalPublicShell, the header, navigation and corporate footer are unchanged. No deployment, build workflow, database write or migration is part of this change.

## Commercial composition

The opening leads into the 12 canonical storefront gateways, selections, childcare, school support, parent–baby support, Montessori/adapted support, flashcards, learning kits and events. Targeted rails alternate with photographic campaigns. Academy leads into the professional departments: welcome resources, furniture, school gift sets, textiles and essentials, meal routines, seasonal themes, school events, pre-writing, learning follow-up, observation/inclusion and five ParentTrust ranges. Hospitality, employer benefits, non-medical health partnerships, published Partner OS plans and the Quality Check gateway complete the professional offer.

All 31 native registry families have translated discovery controls. A control filters the canonical homepage inventory; families without published offers retain a link to their native storefront. The catalogue is the inventory authority. No sample offers, claims, counters, prices, availability or cohort dates are inserted.

## Original cards at half size

The homepage reuses `ExperienceUI.OfferCard`, which delegates to the existing `ApprovedOfferCard`. A homepage-only 300 px layout canvas is displayed at 50%, giving a 150 px card and a 3 px gap. The shared card source and stylesheet are untouched. All badges, metadata, pricing, warnings, CTA, save, compare, preview, share and original resource media remain native. Preview dialogs compensate for the scale. Other storefronts retain their current card sizing.

Each rail contains at most 20 unique real offers. Overflow feeds move physically right to left at 14 px/s, only while visible and without reduced-motion preferences. Hover/focus pauses movement; other interaction holds motion for five seconds. Native touch/wheel scrolling and keyboard/arrow navigation remain available. No cloned products are used. Selection drill-down uses pages of 20, so the remaining inventory is reachable.

## Studio and data authorities

43 exact editorial placements are registered in `marketplace-imagery/home-commerce-r1-slots.json`. The existing home hero, care, development, Academy and storefront-gateway slot identifiers are retained, so existing published overrides continue to work. New commercial banners use stable `home.commerce.r1.*` identifiers and the same draft/publish permissions and slideshow runtime. Native product media is resource-owned and has no editorial override slot.

The 15 B2B ranges dispatch by declared SKU family prefixes, independent of product titles, language and order. A similar or unknown prefix does not fabricate membership. The optional lightweight payload retains SKU for this consumer. Quote-only solutions retain the native “Sur devis” treatment regardless of historic source amounts. Published campaigns, valid collections, section placements, saved selections, recent discovery and comparison are retained.

## Validation

Run `npm run homepage-megacommerce:r1:verify` and `npm run homepage-megacommerce:r1:typecheck`. The verification covers native registry parity, all 15 ranges, empty and unavailable inventory, canonical object identity, baby/care separation, quote-only pricing, lightweight-payload parity, three-language copy, registered Studio placements and local asset existence. Existing payload and Imagery Studio regressions remain applicable. Browser verification uses the real published catalogue snapshot with local API responses for interaction checks; it does not write to production.

The two approved visual projections guide section order, density, colour and commercial rhythm. Production cards always use the existing source design and real media, rather than the generated card text or fabricated artwork in the projection. Existing repository editorial photographs are used as banner defaults and can be replaced through Imagery Studio.
