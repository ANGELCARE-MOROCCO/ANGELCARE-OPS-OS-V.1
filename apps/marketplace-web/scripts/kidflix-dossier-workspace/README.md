# KidFlix dossier workspace R7

Implements the approved five-view Content 360 direction in the existing Marketplace dossier editor: a wide white modal, persistent section rail, dense working editor, contextual inspector, language context, and one primary footer action. Browser evidence uses controlled data and the actual Workspace → Registry → Editor components; it is not a live production acceptance.

## Workflow preservation

| Existing authority / workflow | Implementation |
| --- | --- |
| Identity, classifications and catalogue hierarchy | Existing overview renderer and field definitions |
| ZIP/folder imports, recovery, batch imports | Existing importer; dossier-specific dense mode does not change Creation Studio's workflow |
| HTML, CSS, JavaScript, assets, visual inspector, package revisions | All six source tools directly exposed inside the dossier |
| Native fields and collections for all 16 families | Existing registry, collections and specialist renderers retained |
| Experience design and educational settings | Combined working overview plus every existing specialist group |
| Presentation, journeys and prerequisites | Existing composition and journey renderers |
| FR/EN/AR content and square cover comparisons | Draft and saved references shown together; localized text editing and reviewed copy controls |
| Shared cover fallback | Preserved independently; a localized correction cannot overwrite the common image or another language |
| Access, policies, outputs and certificates | Existing access renderer and DeliveryStudio controls; certificates remain conditional on learning resources |
| Connected dossiers, team and editorial tasks | Existing authorities and renderers |
| Final checks and repairs | Prepared choices persist per actor, scope, record and locale; selected corrections save once against one revision/fingerprint |
| Editorial review, approval, release and scheduling | Native R5 checks called inside one additive database transaction for selected editions |
| Withdrawal, restoration, media and advertising operations | Individual edition operations remain accessible in Publication; history and recovery remain direct destinations |
| Draft recovery and conflicts | Existing session/server recovery and three-way reconciliation; newer asynchronous edits survive a save acknowledgement |
| Public delivery | Existing immutable release projections and Dell native cover delivery remain unchanged |

## Database activation and rollout

Apply `../../angelcare-marketplace/digital-customer-experience/database/INSTALL_DOSSIER_WORKSPACE_R7.sql` in the existing Marketplace database before enabling grouped publication. It adds two service-role-only functions, calls existing native edition functions, and changes no stored dossier, policy or release data. The transaction retains independent-review and blocking-task checks. A failure rolls back every selected edition and every child receipt.

The UI checks the installed RPC contract and disables coordinated publication until it is available. Existing individual operations remain accessible. Deploy the Marketplace image from the same source revision, then verify a real existing dossier, localized covers, specialist native settings, and permitted publication with the production identity. Local fixture success does not establish production acceptance.

For application rollback, redeploy the previous verified image. The additive unused functions can remain installed; retain every dossier revision and release. The previous verified source base is `b6e8dafdbd0ceb9692cc96d2b468aed99f6f250e`.

## Repeatable checks

Use the existing pinned tooling in `../kidflix-delivery-r2/package-lock.json`:

```sh
cd apps/marketplace-web/scripts/kidflix-delivery-r2
npm ci --ignore-scripts --no-audit --no-fund
export NODE_PATH="$PWD/node_modules"
export KIDFLIX_QA_NODE_MODULES="$PWD/node_modules"
node ../kidflix-dossier-workspace/verify-contract.cjs
node ../kidflix-dossier-workspace/verify-repairs.cjs
node ../kidflix-dossier-workspace/verify-sql.cjs
# Set KIDFLIX_QA_CHROME to your installed Chromium/Chrome binary.
node ../kidflix-dossier-workspace/verify-browser.cjs
```

The browser verifier starts and stops its local fixture server, writes screenshots to `evidence/`, and reports runtime errors, layout overflow, language isolation, prepared-decision recovery and coordinated command counts. Production image CI also typechecks `tsconfig.dce-completion.json`. Source, SQL and browser checks run independently of live credentials.

## Verified local evidence

| Gate | Passed checks |
| --- | ---: |
| Existing delivery/category contracts | 64 |
| Existing native delivery SQL and import sessions | 26 |
| Existing gate/inspector service regressions | 19 |
| Dossier navigation, registry and save reconciliation | 6 |
| Grouped repair service, receipts and cover isolation | 9 |
| Coordinated publication SQL, rollback, permissions and scheduling | 12 |
| Actual dossier browser workflow, RTL, responsive layout and recovery | 15 |
| Existing creation browser workflow and chunked ZIP import | 9 |
| Multilingual and Dell private-LAN cover delivery regressions | 15 |
| **Total** | **175** |

The DCE TypeScript scope also passes. The dossier browser verifier passes with the existing lockfile's isolated dependencies and no application `node_modules` present. These checks use isolated PostgreSQL and controlled browser/API fixtures. Production image build, database activation and live dossier acceptance are separate rollout gates.
