# KidFlix + JobKix continuous pre-footer logo rails R1

Extends the existing Marketplace reference rails from base `0445b6ba8d73e5d32a1837eff8e6ac5f420d7b68`. Reuses the same component, 35 partner prospects, 40 client/organisation prospects and 75 cached SVG assets. No invented existing partnership, customer relationship, testimonial or endorsement. The visible prospect headings and disclosure remain in every locale.

## Placement and boundaries

- KidFlix: home, global explorer, and all 16 native category storefronts; EN/FR/AR. Immediately before the existing KidFlixFooter in the existing Shell/ImageryProvider.
- JobKix: homepage, jobs directory, sectors/professions directories and worlds, country/city discovery worlds, abroad, employers directory, salaries, reviews, resources library, for-jobseekers and for-employers. All seven native locales: EN/FR/AR/ES/HI/TL/ID. Uses the native screen registry to classify routes.
- No feeds on individual experience/player, job/employer/article detail, saved/account/portal, authentication, onboarding, legal or support pages. No header, footer, player, identity, robot or job-application redesign.

## Appearance and motion

The same compact straight-edged white design, four-colour hairline, transparent motifs, faded viewport edges, fixed identity cells and duplicate seamless loops as Marketplace. Physical right-to-left movement at 18 px/sec, including Arabic. No feed links, buttons, pause controls or hover/focus/touch stop handlers. The duplicate loop is aria-hidden and inert. Component-scoped CSS protects geometry and feed motion from native JobKix root resets. Existing animations elsewhere are unaffected. Print output is static.

Assets are local and warmed near the viewport; no third-party logo calls. The original source/provenance ledger remains unchanged. KidFlix uses 75 exact `shared.reference-rails.*` slots in its existing Imagery Studio, with the same override on both copies and every eligible storefront. Global explorer resolves to the existing home imagery context. JobKix uses the cached assets directly; this change creates no new admin workspace or logo editor there. Marketplace keeps its existing ManagedImage adapter and page-specific Studio slots.

## Validation

Commands from `apps/marketplace-web`:

```sh
npm run cross-world-logo-rails:test
npm run cross-world-logo-rails:typecheck
npm run cross-world-logo-rails:browser
npm run reference-logo-rails:test
REFERENCE_FUNCTIONS_ONLY=1 npm run reference-logo-rails:browser
node --test scripts/verify-kidflix-imagery-studio-r5.test.mjs scripts/angelcare-marketplace/verify-imagery-public-runtime.test.mjs scripts/angelcare-marketplace/verify-imagery-native-url-contract.test.mjs
```

Browser fixtures use actual placement components and native root CSS, the KidFlix ImageryProvider and footer, and exact extracted JobKix Footer/Brand source. Only navigation and imagery API responses are local fixtures. Route checks cover 1440/390/320 widths and native locales; interaction checks verify both feeds continue under hover/touch/reduced-motion, equal loop widths, cached asset decoding and shared KidFlix replacements. Excluded detail/portal/auth routes render zero feeds. Preservation seals reconstruct the exact original Shell sources and hash protected files.

The older `scripts/angelcare-marketplace/verify-marketplace-imagery-r1.mjs` fails at line 42: its URL-change test expects an empty slot, while the existing service reconciles the canonical asset's new URL. Reproduced against an isolated archive of unchanged base 0445 with the same assertion and result. This task does not change that service, test or behaviour. Dedicated imagery runtime/native URL tests pass.

No SQL, database migration, production build, deployment or workflow dispatch. Commit uses `[skip ci]` on a staging branch. Browser evidence summary is recorded beside the test scripts; screenshots are local review evidence, not production assets.
