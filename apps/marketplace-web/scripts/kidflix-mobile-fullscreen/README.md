# KidFlix mobile fullscreen correction

The original immersive styles retained the full branding row, tools, footer and thumbnail rail. HTML sizing also deducted that chrome and kept a compact viewport basis. A denied native Fullscreen API request fell back to a fixed element still subject to ancestor clipping and stacking contexts.

The shared controller still presents the same mounted stage. Native fullscreen is requested with navigation UI hidden when supported. Otherwise the existing element enters the browser's popover top layer, with reversible ancestor unclipping for older browsers without that API. Neither fallback clones, moves or portals the iframe. Exit restores presentation, scroll and focus; the existing sandbox/channel and published runtime URL remain unchanged.

Fullscreen now removes host borders/padding/branding and collapses host tools, status/footer and thumbnails. Two small square overlay controls provide Tools and Exit. HTML available space and the initial iframe basis follow the fullscreen viewport in portrait and landscape. Native content retains its functional interactions and compact navigation; secondary card zoom/study options and reader/presentation tools follow the same on-demand control. The presentation player's own fullscreen action uses the surrounding native stage when hosted in a detail page.

## Checks

- `npm run kidflix:mobile-fullscreen:verify`
- `npm run kidflix:mobile-fullscreen:browser`
- `tsc -p tsconfig.kidflix-player-skill-r1.json --pretty false`
- `node scripts/kidflix-mobile-resource-panel/verify.cjs`
- `node scripts/verify-kidflix-easy-qr-r10.test.cjs`
- `node scripts/verify-kidflix-resource-sidebar-r81.test.cjs`

The browser harness renders the actual HTML player and native workspace with local synthetic resources only. It exercises browser fullscreen, denied fullscreen with popover support, and denied fullscreen without popover support, in FR/EN/AR portrait and landscape. It checks screen/canvas geometry, header occlusion, collapsed/expanded tools, exit/Escape, state and iframe identity/URL continuity, focus restoration and temporary ancestor-style cleanup. The native presentation action is included. Production requests and catalogue data are not written.

Fallback API availability is simulated in Chromium; these tests do not claim physical iOS/Safari verification. Where browsers do not provide native fullscreen, the fallback fills the available viewport and cannot remove browser-owned address/navigation bars. Published content itself is not rewritten.

No SQL, Next production build or deployment is required or triggered by this change. Header/footer components and the earlier mobile resource-panel correction remain intact.
