# KidFlix R7 — Capability-aware immersive native viewing

## Ownership / scope

- Application: **ANGELCARE Marketplace / KidFlix ONLY**.
- Base: `fix/kidflix-detail-horizontal-native-tabs-20261130` (R6), already descended from the paired Marketplace + JobKix baseline.
- PR: #42, draft until all release gates pass.
- No SQL, media mutations, store image replacements, runtime HTML permission changes, robot changes or production deployments.
- Never publish an isolated R7 Docker image as the final complete Marketplace release; include all accepted R6 and prior Marketplace work in the final source SHA.

## Architectural contract

1. The original `Detail.tsx` player dispatcher is unchanged: 16 resource families, 64 mode registrations, 13 native React entry points plus a published HTML package override.
2. `immersive-policy.ts` derives a presentation kind and available controls using actual PlayerProps. It never generates content, media URLs or a replacement player.
3. `use-immersive-stage.ts` presents the **same** DOM node with native fullscreen on an explicit click, responsive fixed-position fallback, optional landscape lock, reliable exit, focus confinement and scroll restoration. No automatic forced orientation.
4. R6 `Workspace.tsx` reader remains mounted; its under-player single content panel and the original `DiscoveryRails`/`ResourceCard` remain in place.
5. The published HTML `UniversalInteractivePlayer` owns its own fullscreen and landscape controls; outer host buttons do not compete. Its existing `sandbox="allow-scripts"`, origin/channel checks and iframe identity remain unchanged.
6. `ResourceSurface` keeps one stable child JSX tree inside Class Mode and normal mode. Teacher clock/timer/session actions remain, with an optional landscape button only for eligible formats. Never force the child to remount through conditional portal navigation.
7. Browser-managed PDF `Source` iframe keeps a constant URL when entering and exiting Class Mode. It no longer rewrites to `#page=1` just for class presentation.
8. Source images always come from published resource bindings. No hard-coded covers, cards or product photos.

## Family-specific policies

| Family | Visual policy | Landscape | Protected continuity |
|---|---|---|---|
| documents | Reading | Optional | PDF/reading position |
| printables | Reading | Optional | Current sheet / print rules |
| stories | Reading | Optional | Scene / optional narration |
| learning | Active media/content adaptation | Conditional | Lesson completion / assessment |
| video | Cinema (portrait vertical variant) | Wide only | Playing media position / captions |
| audio | Listening | No forced rotation | Playing media position / waveform |
| visual-cards | Visual study | Optional | Current card, zoom, known cards, flip |
| presentations | Presentation | Optional, recommended | Current frame / autoplay |
| assessments | Interactive focus | No forced rotation | Answers, clock, attempt count |
| activities | Interactive focus | Optional | Native/HTML task state, bridge messages |
| tools | Workspace | No forced rotation | Input values, calculations |
| planners | Workspace | No forced rotation | Checklist, input values |
| forms | Workspace | No forced rotation | Inputs, validation, keyboard |
| community | Workspace | No forced rotation | Reading / expanded entries |
| commerce | Workspace | No forced rotation | Native access/purchase actions |
| bundles | Workspace | No forced rotation | Child navigation / completion |

The 64 authoring modes are governed by their existing implementation; R7 does not pretend to provide 64 separate newly implemented players.

## Regression and release gates

Automated source contract:
`node --test apps/marketplace-web/scripts/verify-kidflix-immersive-r7.test.mjs`

Existing R6 contract:
`node --test apps/marketplace-web/scripts/verify-kidflix-detail-horizontal-r6.test.mjs`

HTML player security contract:
`node --test apps/marketplace-web/scripts/verify-kidflix-player-skill-r1.test.mjs`

Full TypeScript:
`cd apps/marketplace-web && npm ci --ignore-scripts --no-audit --no-fund && npx tsc -p tsconfig.vercel-production.json --noEmit --pretty false`

Browser/device acceptance MUST verify:
- Android Chrome and Samsung Internet: portrait, physical rotation, native fullscreen, fallback mode, exit, phone back gesture.
- iOS Safari and iPad Safari: fullscreen limitation, fallback stage, access to native controls and exit, safe areas.
- FR/EN/AR: localized labels, RTL keyboard arrow navigation, correct focus and return.
- 16 native families and all 64 authored modes: original published renderer behavior unaffected.
- Three interactive paths: native games, `srcDoc` authored HTML activity and packaged release HTML iframe, including saved state and uninterrupted progress.
- PDFs: real published document, bookmarks, print/download, PDF viewer's own browser-managed page position after Class Mode.
- Video/audio: uninterrupted playback after expand/collapse and Class Mode; bookmarks/captions/waveform/seek and completion events intact.
- Assessments: active timed answers, grading single submission, attempt boundaries and deadline unchanged after orientation.
- Class Mode: timer and teacher controls, entering/exiting without new child mount; same source URL on PDF iframe.
- Existing R6 horizontal Objectifs, Contenu, Conseils, Activités, Infos panels + original related `ResourceCard` rail unchanged.
- Security/privacy: existing authorized signed media bindings, script sandbox, bridge channel verification, no invented aggregate metrics.

## STOP — not an executable image tag

The PR only contains source changes and a CI workflow. Passing static assertions does NOT prove mobile-browser runtime correctness.

Do not merge into production or change Coolify images until build/typecheck and browser acceptance pass, and the **final combined Marketplace image** exists at a verified GHCR tag **and digest**. Record the current production image/digest and rollback procedure before deploying.
