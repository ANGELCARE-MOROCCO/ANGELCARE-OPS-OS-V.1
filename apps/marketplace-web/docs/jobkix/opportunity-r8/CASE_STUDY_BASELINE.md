# JOBKIX — case study and upgrade plan R1

Date: 28 November 2026. Scope: investigation and planning only.

Repository: ANGELCARE-MOROCCO/ANGELCARE-OPS-OS-V.1. Branch: `upgrade/next-angelcare-upgrade`. Inspected head: `af98eae9dfaf8912553c89ce0c5f65809cbecec9`, confirmed against the remote branch during this study. No product code, database, publication, service or deployment was changed.

## 1. Executive assessment

JOBKIX has a much stronger recruitment foundation than its lightweight public cards suggest. The appropriate upgrade is a coordinated product programme: improve the shared offer presentation, make the two recruitment origins understandable, connect specific operational gaps, and preserve the existing identity, privacy and transactional authorities.

The current detail page already has seven working areas, a contextual sidebar, saved-job actions, profile comparison and native/external application handling. A proposal that treats it as an empty page would discard useful work. Its weak points are hierarchy, repeated information, generic imagery, sparse decision summaries, inconsistent language treatment, and insufficiently prominent source/application distinctions.

The homepage opening, existing brand and public shell should remain the baseline. Upgrade the opportunity components embedded in that homepage and the connected destination pages first. The user has asked for a case study and plan; design projections and implementation are subsequent stages.

Two correctness findings precede visual expansion:

1. The external publication assessment enforces completeness, rights, freshness and application-host approval, but does not require evidence that a role belongs to the child-related employment niche. A local synthetic industrial role with no setting or occupation classification passed that assessment. This is a demonstrated function-level gap, not evidence that an unrelated offer is currently live.
2. `VacancyTerms` renders every `liveIn` value other than `true` as “No.” External projections can return `null`, so unknown information becomes a negative declaration. The external SQL projection also collapses explicit “no” and unknown into `null`; both projection and presentation need review.

## 2. Evidence and limits

| Evidence class | What was established |
| --- | --- |
| Current repository | Route contracts, renderers, services, migrations, permission checks, supply adapters and admin source mappings inspected at the stated SHA |
| Existing visual evidence | Reviewed saved reference and browser evidence inventory; inspected the historical P02 desktop fixture screenshot. It predates the current PM7 detail renderer and is not a current production screenshot |
| Fresh offline checks | Eight strategic-supply R4 checks passed; eighteen admin navigation/access checks passed |
| Fresh isolated probe | Non-child-sector synthetic offer passed the pure publication assessment with `eligible: true`; no HTTP collection or publication occurred |
| Live browser | Public storefront navigation failed with `ERR_HTTP2_PROTOCOL_ERROR`; the subsequent browser error-page acquisition was denied. No alternate route was used to bypass that denial |
| Not verified | Deployed JOBKIX schema/migration installation, source credentials, live worker/scheduler activity, current production data quality, authenticated portal behaviour, real notification delivery or current visual acceptance |

Repository documentation includes October authoring checkpoints and limitations. These are historical leads to revalidate, not proof that each earlier blocker still exists today. Older counts and acceptance statements must not be presented as current production facts.

The admin navigation check initially lacked TypeScript resolution in the clean checkout. It passed using the already installed isolated tooling through `NODE_PATH`; no repository dependency or lockfile was changed. No full JOBKIX build or full browser suite was claimed during this investigation.

## 3. Product and authority map

JOBKIX serves adult professionals and hiring organizations across child-related sectors. Its niche includes direct child-facing roles and supporting roles in relevant settings: a school cook or school transport driver can be in scope; a generic cook or driver is not automatically in scope.

| Layer | Existing scope | Authority and preservation requirement |
| --- | --- | --- |
| Public world | 27 registered screen contracts: homepage, search, offer detail, sectors/professions, geography, employers, salaries/reviews, resources, journeys and support | Published public projections; retain public routes and the existing shell |
| Authentication | 8 registered contracts | Existing Supabase identity, confirmed-email/account state and separate candidate/hirer pathways |
| Candidate | 14 registered contracts | Passport, CV/files, discovery, collections, applications, interviews, messages, alerts, privacy, insights and account/support |
| Employer | 16 registered contracts | Organization/site context, vacancies, applications, pipeline/comparison, opt-in talent, pools, interviews/evaluations, offers, team, verification and analytics |
| Native administration | 8 registered contracts | Employer verification, vacancy moderation, cases, reputation, taxonomy, editorial, health and audit remain the owners of sensitive operations |
| Operator administration | 7 control centres | Executive, Employment, People, Trust, Global Experience, Intelligence and Platform; read projections and links to native authorities |
| Specialist administration | 2 destinations | Strategic Supply Command and Hero & Slideshow Studio |
| Strategic supply | 11 sections | Overview, countries, sources, missions, collected offers, review, publications, audit, feeds, schedules and CSV imports |

The 73 registered screen contracts comprise 27 public + 8 authentication + 14 candidate + 16 employer + 8 native admin. They are route/product contracts, not 73 individually accepted production workflows. The 7 operator centres and 2 specialist destinations add another administrative layer and should not be added to that number as if they were the same kind of unit.

The JOBKIX domain directory contains 286 files: 122 TypeScript, 111 TSX, 34 SQL and 19 CSS. Its numbered migrations run from 001 through 033; the SQL file count also includes `029_rollback_REVIEW_ONLY.sql`. There are 22 route-handler files under `app/api/jobkix`.

Seven supported interface locales: EN, FR, ES, HI, TL, ID, AR. Arabic uses RTL. Locale, origin country, destination country, connection country and timezone remain separate concepts. The canonical setting taxonomy has 16 child-related settings and 16 built-in occupation families; native administration can add published occupations.

### The two offer origins

| Dimension | Employer-native offer | Admin-sourced external offer |
| --- | --- | --- |
| Record owner | Native employer/organization/site records | Strategic Supply source, mission and collected-offer records |
| Publisher | Authorized employer workflow plus native moderation/review | Authorized internal operator, or explicitly opted-in eligible source automation |
| Employer account | Real organization membership and scoped permissions | No fabricated employer account is created |
| Public discovery | Canonical `jobkix_search` | Same search RPC unions eligible external records before ordering and pagination |
| Public detail | `jobkix_public_vacancy` | Fallback `jobkix_r3_external_public_vacancy`, rendered by the same detail component |
| Apply | Native candidate submission, private snapshot, receipt and recruiter workflow | Approved official external application URL |
| Saved state | Native saved records | Separate external saved records merged into the collection view |
| Alerts | Native matching ledger | Separate external ledger, guarded by deployment activation |
| Employer profile | Native public employer profile | Source attribution; no invented native employer profile |

The old `discovered-jobs` routes already redirect to canonical search/detail routes. `ExternalListings` remains in source but was not found as an active consumer in the inspected JOBKIX component graph; it is a compatibility/maintenance consideration, not proof of a second live storefront.

**Product decision:** one coherent visual world, with an honest distinction between “Apply on JOBKIX” and “Apply on the official employer website.” Opening an external application destination must not be reported as a submitted application, interview or hire. Platform-managed application intake for sourced offers would be a separate workflow requiring an explicit owner, candidate consent, private-data recipient and processing authority; it does not currently follow from publication alone.

## 4. Confirmed findings and implications

| ID / priority | Finding | Evidence | Required response |
| --- | --- | --- | --- |
| F01 / P0 | Child-sector relevance is not mandatory in the external publication assessment | `supply/native-gate.ts:79`; R3 SQL visibility gate; isolated non-child fixture passed | Add a separate, evidence-backed niche-eligibility gate to TS assessment, SQL assessment and public visibility. Missing/ambiguous context goes to review |
| F02 / P0 | Unknown live-in arrangement can display as “No” | `components/VacancyContent.tsx:14`; external projection in migration 032 | Preserve yes/no/unknown through normalization, projection and rendering |
| F03 / P1 | Shared cards expose only a small portion of available offer intelligence | `components/Public.tsx:19` | Replace the single shared card family with coordinated context variants; retain canonical links and return context |
| F04 / P1 | Provenance/application mode is not visible in cards and is weakly exposed in detail | Public card ignores `sourceOrigin`; original source name appears in the employer pane of the PM7 detail | Make publisher/source, review meaning, freshness and apply destination explicit in first-view decision surfaces |
| F05 / P1 | Current PM7 detail already has depth, but spends substantial first-view space on duplicated context | `VacancyExperience`; approximately half-width editorial image, five facts, repeated company/location/schedule, seven panes and several side cards | Recompose existing sections into a compact decision header, persistent navigation and a useful action/context rail |
| F06 / P1 | Visual identity fragments across shared cards, PM7 detail, portal cockpit and operations | Separate CSS/component families and alternative presentation grammars | Define shared JOBKIX tokens, status/metadata rules and reusable offer/application headers; preserve brand identity |
| F07 / P1 | Seven-language interfaces contain hardcoded English explanatory labels | PM7 pane labels such as “VACANCY INTELLIGENCE” and sidebar/admin strings | Inventory and localize user-visible copy; preserve original authored offer language and direction |
| F08 / P1–P2 | Some operator sections have no direct native source binding | 28 of 74 operator tab definitions have `null` area; UI explicitly labels source integration required | Classify each as supported, missing read model, missing command or missing telemetry; connect the authority before presenting it as operational |
| F09 / P2 | Some dashboard charts summarize loaded rows rather than the entire account/market | Candidate cockpit groups `applications.value.items`; operator charts group projected page rows | Label local scope clearly or add authorized aggregate queries with explicit cohorts/date windows. Do not extrapolate page distributions into global KPIs |
| F10 / release gate | Existing deployment-dependent workers, external alerts and SQL require live acceptance | Guarded source scheduler/outbox code and historical release notes | Verify installed version, activation flags, heartbeat, bounded mission evidence and real read-back before claiming operational completion |

F08 does not mean 28 backend functions are absent everywhere. It means those operator tabs have no direct native source mapping in the current operator contract. Some candidate/employer features already have backend support that needs an appropriately authorized administrative read model.

### Why the cards feel underdeveloped

The shared card currently shows a generic briefcase icon and employer name, title, city/country, schedule, contract, salary and date. It does not make the sector, occupation, relevant child-age context, application mode, provenance, available mobility declarations, employer review scope or saved status part of its scan hierarchy.

The improvement should make a candidate answer: What role is this? In what child-related setting? Where and under what terms? Who published it? How do I apply? It should not compensate for missing facts with decorative badges or generic stock photography.

### Why the detail feels flat despite existing features

The PM7 renderer has Overview, Role, Profile comparison, Terms, International, Employer and Apply. The issue is the distribution of information across them. It repeats the full description in the hero and overview, repeats employer/location/schedule in several blocks, places meaningful facts below a large editorial opening, and uses generic explanation panels where a compact comparison or factual summary would help more.

Profile comparison deliberately avoids a fabricated match score. Preserve this. Sector imagery is editorial context, not evidence of the actual workplace, and needs to stay distinguishable from approved employer imagery.

## 5. Proposed visual and interaction doctrine

**Direction:** a premium international employment platform specializing in the child-related professional economy. White foundation, strong typography, the existing JOBKIX violet/coral identity, controlled navy text, crisp borders, restrained shadows and purposeful photography. Borrow KidFlix's information architecture discipline, not its brand or child-facing visual language.

Density means more useful decisions per viewport, not smaller text or indiscriminate badges. Use a shared spacing/typography/icon scale, semantic statuses and clear primary actions. Reuse the existing public opening/header/footer rather than widening this into a homepage rebrand.

### Offer cards: one component system, three contexts

1. **Discovery card:** visually rich but compact, used in homepage/sector/country rails. Approved employer identity when available, otherwise a clear neutral fallback; a narrow sector cue, not a half-card photograph.
2. **Search row:** dense two-column reading order with title/employer/location on the left and salary/application mode/deadline on the right. Suitable for comparing offers, with optional detail preview that does not replace the canonical page.
3. **Saved/account card:** the same factual core plus saved collection, saved date and truthful availability. Existing submitted-application status appears only where an actual native application record is available.

Shared information order: title; employer and source; location/work mode; pay and period; schedule/contract; a small number of relevant niche attributes; freshness/deadline; save/view/apply actions. Use a proposed maximum of four primary chips plus up to two conditional decision signals, then expandable detail. Treat this as a design rule to validate, not an existing system limit.

Badges have different meanings: employment facts, editorial provenance, reviewed identity and workflow state. They must not share one ambiguous “verified” appearance. “Reviewed by JOBKIX” is not employer verification; “sourced by JOBKIX” is not paid sponsorship. Existing `jobkixSponsored` data must be reviewed semantically before introducing a public “Sponsored” badge.

### Offer detail: a structured decision workspace

| Zone | Proposed content |
| --- | --- |
| Compact identity header | Role, employer, child-related setting, location, publication state, source and application mode |
| Decision strip | Salary/period, schedule, contract, workplace, closing date; clear unknown values |
| Main workspace | Overview; responsibilities/requirements; working conditions; child-sector context; international declarations; employer/source; application |
| Persistent context rail | Primary apply action, saved state, deadline, required documents, application destination, identity review scope and source freshness |
| Continuity | Related offers, preserved search return context, private native application continuation and recovery |

The “child-sector context” section uses existing setting, occupation, ages, languages and sourced qualifications. New qualifications, safeguarding expectations or licenses require proper data fields and evidence; they must not be inferred from a title. Household jobs must not expose private household locations or identities.

Mobile uses a short factual header, collapsible section navigation and a safe persistent action bar. Primary actions must remain reachable without obscuring keyboard focus or essential content. Arabic keeps the same workflow, correct RTL placement and Latin digits per the user's established convention.

## 6. Connected portal upgrades

### Candidate portal

Preserve the fourteen route contracts and native profile/application/document authorities. Make discovery, saved offers and application dossiers read as stages in one journey. A saved offer should retain its origin and application method. A native application dossier should retain its immutable submitted snapshot, receipt, visible stage history, messages, interview responses and offers.

Upgrade the dashboard around actionable queues: incomplete profile items, upcoming interviews, messages needing attention and real application progress. Keep profile completeness distinct from employability, ranking or predicted success. Introduce all-account charts only when backed by scoped aggregate queries. Preserve account restriction, withdrawal, blocked organizations, opt-in discoverability and private CV access.

### Employer portal

Preserve organization/site/vacancy selection and role restrictions. Unify vacancy creation, preview, readiness, moderation, publication and subsequent applicant management around one vacancy dossier. The employer preview should use the same public presentation model as the storefront so the published card does not contradict the editor.

Connect applications, pipeline/comparison, interviews/evaluations, offers and messages through consistent application and candidate headers. Keep bulk stage changes explicit and permitted. Preserve private interviewer notes, panel permissions, accepted-offer prerequisites, drafts, conflict checks and idempotent receipts. No visual action may expand recruiter access or convert a stage move into an inferred hire.

### Administration

Retain all seventeen administrative destinations. The seven operator centres should become useful entry points into the eight native authorities and specialist tools. Do not create another competing command layer.

For each of the 28 tabs without a direct source mapping, record: business question, data owner, aggregate/read endpoint, permission, command if any, success evidence and unavailable state. Prioritize publication, application exceptions, source freshness, onboarding failures and delivery incidents before forecasts or decorative executive metrics.

Administrative dossiers should connect source offer, current normalized data, original evidence, review decisions, public preview, publication history and withdrawal. Sensitive candidate information remains within appropriately authorized recruitment views.

## 7. Strategic supply operating model

Existing capabilities include API collection, Scrapy and JobSpy worker adapters, RSS/Atom feeds, CSV ingestion, source configuration/rights, missions, schedules, normalization, per-source identity/deduplication, editorial enrichment, review, controlled publication and audit.

Collection deployment is not uniform: JSON APIs/RSS can run through the Marketplace's bounded in-process path; Scrapy/JobSpy have a separate Python worker package. The existence of those files does not establish that the worker is currently deployed or successful.

Recommended operator sequence:

1. Register the source and its content rights, official application hosts, country evidence and intended child-sector scope.
2. Preview a bounded sample and map structured fields without publishing.
3. Normalize and identify records; surface duplicates and ambiguous identities for review.
4. Apply separate gates for niche relevance, factual completeness, rights, freshness and valid application destination.
5. Review exceptions with source evidence visible beside normalized content. Preserve previously reviewed overrides through refresh only for the same source identity.
6. Preview the exact public card/detail and choose permitted individual/batch publication. Display partial batch outcomes honestly: the current R4 publication command is atomic per offer, not a promise of all-or-nothing publication across the whole selected collection.
7. Monitor new/changed/stale/expired/withdrawn records, worker heartbeats and actual public read-back.

The existing quality score is a completeness heuristic, not a trust score or niche relevance classifier. Keep those meanings separate. Child-sector eligibility can be deterministic and evidence based: approved setting/occupation plus source role/employer context, reviewed exceptions and traceable reasons. This does not require paid AI services or a new external platform.

Automatic publication already exists as an explicit source opt-in. Preserve that setting, but require the new eligibility gate before it can promote a record. No global activation, mass reclassification or automatic rewriting of previously reviewed offers should be bundled into the UI redesign.

## 8. Sequenced delivery plan

| Phase | Concrete output | Exit gate |
| --- | --- | --- |
| 0 — Baseline and correctness | Workflow/field/permission inventory; current deployed SHA/schema/worker status; niche eligibility and tri-state term fixes | Known guard gaps covered by TS/SQL tests; source/deployment differences recorded |
| 1 — Shared offer contract | Public-safe presentation model; provenance/application semantics; token and badge system | Same authoritative facts and labels across native/external cards, detail, preview and saved states |
| 2 — Approved public projections | Representative card contexts, dense desktop/mobile detail, native/external states, RTL and unavailable states | Visual review against actual field-rich fixtures; no large empty or repeated sections |
| 3 — Public implementation | Cards across homepage/search/sector/profession/geography/related/saved surfaces; detail workspace and application continuity | Route/context preservation, save/share/report, native/external apply and responsive accessibility tests |
| 4 — Candidate and employer continuity | Connected offer/application dossiers and portal consistency | Real permission-scoped candidate-to-employer journey; immutable snapshots, receipts and recovery preserved |
| 5 — Supply and admin operations | Source-to-publication dossier, explicit gate reasons, preview parity, prioritized missing operator read models | Bounded collection through publication/refresh/withdrawal, partial failures, permission loss and retries tested |
| 6 — Production acceptance | Additive SQL if needed, exact image, controlled rollout and read-back | Deployed identity verified; real existing native and sourced offers accepted across public/private/admin paths |

The public card/detail work is the first visual delivery. Portal and operations upgrades are planned as connected releases rather than one unreviewable replacement of every workflow. No calendar estimate is asserted until live schema/worker status and the selected missing read models are known.

## 9. Acceptance and preservation contract

| Area | Acceptance requirement |
| --- | --- |
| Data preservation | Existing IDs, source records, raw evidence, employer/site associations, publications, saved records, applications, files and audit history retained |
| Existing controls | Field, section, command, conditional state and permission matrix maintained; additions do not silently remove old specialist settings |
| Public truth | No invented compensation, mobility support, urgency, employer verification, match percentage, applicant counts or employment outcomes |
| Niche | In-scope supporting roles accepted with evidence; generic out-of-scope roles blocked; ambiguous roles reviewed; TS and SQL decisions agree |
| Application method | Native receipt only after actual native submission; external destination labelled before exit; no fabricated external submission tracking |
| Search | One ordering/pagination boundary for both origins; context survives language changes, detail navigation, back and authentication continuation |
| Candidate privacy | Private CV ownership/readiness/current authorization; consent and blocked organizations enforced; no new admin exposure through visual aggregation |
| Employer authority | Organization/site/vacancy scopes and independent permissions preserved; no recruiter account impersonation |
| Recovery | Duplicate clicks, timeout/unknown result, stale revision, permission loss, draft recovery and receipt replay tested |
| Supply | Disabled/rights-limited/stale/expired/changed-source records remain gated; publication and audit commit consistently |
| Localization | All seven locales, Arabic RTL/Latin digits, long titles, translated interface copy and authored content language checked |
| Accessibility | Keyboard operation, screen-reader hierarchy, focus visibility, touch targets, contrast, reduced motion and mobile sticky-action behaviour tested |
| Scale | Empty, single, full-page and multi-page records; missing images; long content; large private selectors; scoped aggregate totals |
| Release | Exact source/image/schema identity, staging transaction checks, image runtime verification, backups and a reversible application rollout |

Representative acceptance scenarios must include: nursery educator, private-household nanny, school cook/driver, pediatric role, hotel kids-club role, child-focused digital role, non-contact school operations, a richly mapped external offer, an incomplete external offer, an expired/withdrawn offer, an unrelated industrial role, restricted/read-only users and failed dependencies.

## 10. Implementation source map

Paths below are relative to `apps/marketplace-web/angelcare-marketplace/jobkix/` unless indicated.

| Responsibility | Principal files |
| --- | --- |
| Screen and language contract | `routes.ts`, `contracts.ts`, `taxonomy.ts`, `discovery.ts` |
| Public offer presentation | `components/Public.tsx`, `components/VacancyExperience.tsx`, `components/VacancyContent.tsx`, `client/VacancyWorkspace.tsx`, `vacancy-pm7.module.css`, `jobkix.module.css` |
| Public data/auth boundary | `pages/JobDetail.tsx`, `server/repository.ts`, `server/identity.ts`, `server/page-metadata.ts` |
| Candidate continuity | `pages/Candidate.tsx`, `pages/CandidateAccount.tsx`, `pages/SavedCollections.tsx`, `components/CandidateCockpit.tsx`, `client/ApplicationWizard.tsx`, `client/JobActions.tsx` |
| Employer continuity | `pages/Hirer.tsx`, `pages/Vacancies.tsx`, `pages/HiringOperations.tsx`, `client/VacancyEditor.tsx`, `client/VacancyPublication.tsx`, `policy.ts` |
| Admin navigation/read models | `admin-navigation/registry.ts`, `admin/global-operations/contracts.ts`, `TabRegistry.ts`, `server.ts`, `Screen.tsx`, `DeepWorkspace.tsx` |
| Supply/publication | `supply/contracts.ts`, `supply/server.ts`, `supply/native-gate.ts`, `supply/inline-api.ts`, `supply/r3/`, migrations 030–033 |
| Worker adapters | `apps/marketplace-web/workers/jobkix-supply/` |
| Existing operating contract | `docs/jobkix/AUTHORITY_MAP.md`, `KNOWN_LIMITATIONS.md`, `STRATEGIC_SUPPLY_R4_RELEASE.md`, `reference-registry.json` (historical baseline; revalidate live) |

## 11. External design references

These are supporting standards, not claims that JOBKIX should copy another brand or purchase another service.

- Indeed's own posting guide prioritizes role, compensation, location, job type, duties, qualifications and benefits. This supports the proposed decision hierarchy: https://www.indeed.com/hire/resources/howtohub/job-guide-prep-and-post?co=US
- W3C's WCAG 2.2 guidance covers focus visibility, minimum target size, alternatives to dragging and consistent help. These are acceptance requirements alongside visual density: https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/
- GOV.UK's Tag guidance distinguishes status labels from actions. Use that semantic discipline for employment facts, editorial state and verification badges: https://design-system.service.gov.uk/components/tag/

Recommended next deliverable: a field-accurate visual projection set for the shared offer card/search surface, native detail, externally sourced detail, connected candidate/employer dossier and supply publication dossier, using this investigation as the preservation baseline. No JOBKIX implementation or publication has been started by this study.
