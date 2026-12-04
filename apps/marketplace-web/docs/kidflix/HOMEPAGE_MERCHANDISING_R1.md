# KidFlix approved homepage merchandising R1

Implements the approved living discovery magazine with smaller existing native cards in French, English and Arabic. Source-only delivery: do not start a production build, image publication, deployment or database write for this change.

## Presentation and ownership

- The shared header, footer, shell, resource-card component, engagement authority and the approved R9 detail command console are unchanged from base `df7d41f9c12377b0903b44bbf25f549cd7eaa974`.
- The public home and native Home/Imagery Studio previews render the same `MagazineHome` component through the existing `ReferenceHome` entry point.
- Approved composition: globe/fruit/shapes hero; six gateways; animal feature and rail; fundamentals; geography; everyday vocabulary; emotions/body; fruit and vegetable diptych; seasons/time; leisure/culture; two real parent-guide features; age/language gateways; two discovery rails. Additional native-family shelves appear only when actual releases exist.
- Native cards are 148 px wide on desktop and 136 px on mobile, with 3 px / 2 px gaps. They retain their original square cover, category, metadata feeds, engagement, love, bookmark, preview, share and family-colored Explore action. Homepage-only CSS supplies the compact geometry.
- Rails contain a single DOM copy of each resource, at most 20 distinct keys per shelf. Overflow advances physically from right to left at 18 px/second, including Arabic. Interaction suspends motion; the existing rail resumes after 3 seconds idle. Hover, keyboard focus, editing, background/invisible surfaces and reduced-motion preferences suspend automatic movement. Short shelves remain centered when they fit.

## Catalogue and language fidelity

The existing public host/locale/release RPC remains authoritative. The home loader now retrieves the normal public catalogue pages instead of the old six-per-family sample. Loading is bounded at 16 existing 24-row pages, plus the existing explicit featured selection. A failed page preserves available real records and flags the existing read warning.

Editorial groups reference real native experience keys, published `home:<group>` collection placements, or actual subject metadata. No resources, translations, metrics, reviews, course availability or popularity figures are invented. Unmatched resources remain reachable in the broad discovery shelves. Hidden families stay hidden throughout. All visible copy has EN/FR/AR editions, and resource links use the current published locale; the language gateways open the corresponding language home.

The home gallery supports one to twelve scenes, matching the approved single panorama and existing slideshow controls. Other storefront galleries retain their three-to-six-scene contract.

Factory-only hero copy/order upgrades to the approved presentation. Operator-edited text, ordering, visibility and deliberately published hero media retain their authority.

## Imagery Studio mapping

The existing `home.opening.hero` identity is preserved. New editable placements are:

| Slot | Editable default |
| --- | --- |
| `home.opening.hero` | Globe, fruit and shapes hero |
| `home.magazine.animals.feature` | Elephant, giraffe and zebra photograph |
| `home.magazine.world.feature` | Earth photograph |
| `home.magazine.fruits.feature` | Fruit photograph |
| `home.magazine.vegetables.feature` | Vegetable photograph |
| `home.magazine.guides.baby` | Published baby-guide cover as the feature fallback |
| `home.magazine.guides.shapes` | Published manipulation-guide cover as the feature fallback |

All seven are registered in native Imagery Studio. Replacing a banner uses its normal draft/publish flow, mobile image, focal point and slideshow contract. Experience covers remain resource-owned and open their original record authority when selected in Studio; replacing a banner does not overwrite a resource cover. Legacy placement identities are retained for compatibility.

Production background exports live in `public/kidflix/home-merchandising-r1/`; their hashes and approved-reference provenance are recorded alongside them.

## Verification without a production build

From `apps/marketplace-web`:

```sh
node --test scripts/kidflix-home-merchandising.test.mjs scripts/verify-kidflix-imagery-studio-r5.test.mjs
node ../../node_modules/typescript/bin/tsc -p tsconfig.kidflix-home-merchandising.json --pretty false
```

Browser checks use actual public shell/home/card/imagery components in an isolated local fixture harness. Set `KIDFLIX_HOME_QA_DATA` to a directory containing captured public arrays `catalogue-fr-all.json`, `catalogue-en-all.json`, `catalogue-ar-all.json`; optional cover files are `reference-assets/<resource-key>.img`. Supply `KIDFLIX_QA_PLAYWRIGHT` and `KIDFLIX_QA_CHROME` only when those tools are outside normal resolution. Then run:

```sh
node scripts/kidflix-home-merchandising/verify-browser.cjs
```

The harness compiles only isolated browser-test components into an OS temporary directory. It never runs Next production build, contacts a production database, publishes imagery or dispatches a GitHub workflow. Overflow fixtures are confined to this harness. Tests cover three locales on desktop/mobile, compact card geometry, native preview/bookmark controls, 20-key limits, right-to-left feed, hover/reduced-motion behavior, hidden families and the real Imagery Studio preview replacement channel.

Final verification: **21 unit/Studio checks + 16 browser checks + focused TypeScript no-emit validation passed**. Protected source paths were compared against the base commit and are unchanged.
