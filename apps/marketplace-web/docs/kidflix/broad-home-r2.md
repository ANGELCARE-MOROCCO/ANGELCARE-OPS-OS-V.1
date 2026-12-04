# KidFlix broad discovery homepage R2

The previous homepage let current visual-card uploads determine its subjects and hid departments with no releases. The homepage now presents KidFlix's complete native taxonomy and audiences independently of current stock. Published releases supply native experience cards; they do not determine the commercial architecture.

## Public page

- A free-experience proposition, a photographic hero and two compact family/professional campaigns.
- A compact directory of all 16 native worlds and six audience gateways.
- A balanced selection of published resources, round-robin across available native families, capped at 20 unique resources.
- Six campaign banners alternating with category showcases: shared family discovery; classroom/workshop preparation; interactive practice; professional preparation; connected learning journeys; open/free discovery.
- Six audience contexts, 18 concrete uses, 12 cross-format subject gateways, age stages, separate FR/EN/AR editions and native search/guided discovery.
- Dense white layout, small native cards, soft rail motifs, desktop micro-dividers and narrow mobile gutters. Editorial images use existing photographs of learning materials without faces.

| Native world | Homepage placement |
| --- | --- |
| visual-cards | Visual collection showcase |
| printables | Printable practice showcase |
| stories, audio | Paired reading/listening showcases after family campaign |
| video, presentations | Paired visual explanation showcases after classroom campaign |
| learning | Learning-path showcase |
| assessments | Practice/challenge showcase |
| activities | Play/workshop showcase |
| tools | Interactive showcase after practice campaign |
| documents, planners | Paired reading/preparation showcases after professional campaign |
| forms, community | Paired reflection/shared-perspective showcases |
| commerce, bundles | Paired materials/connected-journey showcases after collection campaign |

Each showcase has its own photograph, editorial proposition, category link and three topic gateways. A family with published resources uses the existing `KidFlixExperienceCard360` in the existing `DiscoveryRail`. An empty family displays explicitly labelled theme links and a note explaining that published experiences will appear there. These links lead to native filtered discovery; they are not resources, playable experiences or fabricated inventory. Search links use concise localized keywords because the existing discovery SQL matches literal folded phrases.

No resources, publication states, prices, counters, ratings or availability are created by the homepage. Free communication applies to KidFlix experiences; physical-product offers retain their own terms. Personal questionnaires make no diagnostic claim.

## Publishing and administration

- All 16 family descriptors exist independently of library content. A newly published native release automatically enters its family rail without a template edit.
- Rails keep the original resource objects, deduplicate by key and cap at 20. The shared slow physical right-to-left feed, pause/resume, keyboard/drag controls and reduced-motion support remain unchanged.
- Deliberately hidden families remain hidden in the directory, selection, showcases and category-specific campaigns. Deliberate section subsets/order and operator-written hero text/gallery remain authoritative.
- Earlier factory section order and factory hero text migrate to the broad default; custom copy/order are retained. Existing Home Studio section identifiers remain valid.
- Imagery Studio has 24 new exact editable placements: 16 category features, six campaign banners and two opening promos. The existing main hero and 16 category-directory IDs are retained. Active slots show accurate source photos and current labels; obsolete R1 slots remain available under legacy labels.
- Existing Imagery Studio draft/live/publish authority, mobile art, focal point, slideshow and preview message channel are reused.

Shared header, footer, experience-card component, discovery rail, detail/player, publication services and database schema are not modified. No SQL is required.

## Validation

- Targeted TypeScript check covering homepage, catalogue, Imagery Studio, server imports and Home Studio.
- Existing 16 homepage tests plus 14 broad-home tests: taxonomy, translations, selection, future readiness, native-object identity, caps, migrations, operator overrides, existing images, accurate active-slot registration and search terms.
- Real-component browser checks in FR/EN/AR at 1440, 390 and 320 px with an empty catalogue and explicitly isolated simulated future releases. No test resources enter a production catalogue. Checks cover all 16 sections, native card controls, 20-card limit, physical feed motion, hover/idle/reduced motion, operator hiding, and actual Imagery Studio preview replacement.
- The public site and discovery API returned HTTP 502 from this environment during inspection. Production catalogue behavior could not be certified against live responses; empty/future readiness was verified in isolation using the actual components.

No production build, container build, workflow dispatch or deployment is performed for this change.
