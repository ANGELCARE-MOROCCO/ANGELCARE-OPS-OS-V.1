# JobKix Supply Robot R1 — implementation and acceptance contract

## Product boundary

The native JobKix supply workspace owns sources, recipes, missions, profiles, schedules, collection, evidence, review, publication and audit. One additional self-hosted worker contains Scrapling, its browser runtime and the private execution service. There is no runtime model, external scraping API, paid proxy service, independent queue server, Redis, n8n, or separately administered browser farm.

Sources are administrator-selected public websites: job boards, search engines, directories, associations, employer pages and other approved domains. The platform is not restricted to schools or a fixed country list. A source without an observed country remains unclassified until source-confirmed preparation; no default country is invented.

Robots prepare opportunities. An explicit human decision on an exact revision is required for publication. Collection does not register recruiter accounts, send applications, send email or impersonate an employer. A successful run means the configured workflow completed; it does not certify exhaustive worldwide coverage or access to every site. Login walls, access denials, challenges and selector changes become visible intervention states.

## Native workspaces

| Workspace | Delivered authority |
|---|---|
| Command centre | Global database counts, live runs, worker readiness and source setup |
| Recipes | Immutable drafts and active versions, source verification receipts, version comparison, recovery drafts |
| Recipe studio | Wide workflow/browser/inspector view, persistent panel widths, typed inputs, conditions, nested repetition, reusable blocks, field mapping, ordered transforms, assertions and recovery |
| Live teaching | Actual remote browser frames, navigation, marking observed elements and repeating ancestors, recording, manual takeover, replay and encrypted source-bound profiles |
| CSV import | Downloadable installed template, example, field dictionary and author instructions; UTF-8 parsing, whole-file validation, physical row errors, target revision comparison and one atomic draft commit |
| Mission planner | Pinned recipe/source/profile, typed search and location arrays, effective settings preview, explicit confirmation, verification runs and deferred start |
| Missions | Persistent queue, priority with age fairness, renewable lease, fence, pause/cancel/checkpoint/retry, effective settings, live browser and audit |
| Schedules | Continuous/interval/calendar/cron recurrence, timezone, DST, leap dates, start/end dates, blackouts, overlap and missed-occurrence policy |
| Sources | Explicit domains, route scope, publication basis, official application hosts, active/approved state and optimistic version |
| Collection and review | Source-normalized offers, original evidence, child-sector classification, proposed-change comparison, native storefront preview and atomic approve/publish |
| Publications | Current approved snapshots plus immutable publication history; crawler updates remain reviewable proposals |
| Controls | Capacity, recovery, browser, cumulative budgets, retention/storage, duplicate review and global pause |
| Profiles / dictionaries | Encrypted browser state bound to one source; typed normalization dictionaries and registered collection tags |
| Audit | Actor, time, immutable revision references, command receipts and individual batch outcomes |

All list totals are database counts. Pagination is a transport mechanism, not a collection quota. Bulk selection is explicitly the current page; each selected exact revision receives its own receipt. No unreviewed filtered population is implicitly approved.

## Runtime guarantees

- Browser and lightweight HTTP modes share the same recipe contract. HTTP recipes reject browser-only actions before execution.
- The editor, importer, server and worker execute the same versioned JavaScript validator. The worker uses the Node binary bundled with its browser driver; this is not another hosted service.
- Cumulative page/result/time quotas default to null. Administrators can set budgets, pause and later extend a mission. Processing slices and network payload bounds retain remaining work rather than declaring it collected.
- A run records progress and durable checkpoints. Bookmarkable result pages resume directly. Non-bookmarkable client-side journeys may replay navigation after browser loss; database identity/material receipts suppress duplicate commits. Scroll termination without a confirmed end is reported as partial.
- A stale worker cannot commit results after lease loss. Heartbeats do not depend on result batches. Source revocation blocks new results at the database boundary.
- A source or recipe change requires renewed verification for subsequent live missions. Existing published offers and manually confirmed enrichment are protected.
- Exact and token-similar cross-source candidates are review suggestions. They never silently merge or delete an offer.
- Browser sessions and evidence are private, actor-checked and source-scoped. Browser profiles use AES-256-GCM on the worker volume. Password-like fields are masked in frames and excluded from taught steps and extraction.
- Mandatory egress validates DNS and connects only to validated public IP addresses. Private, loopback and metadata destinations are blocked. Browser writes are blocked unless the administrator reviewed an explicit read-only POST search route.
- Existing API/RSS, Scrapy and JobSpy source configuration remains available in the legacy workspace. Robot sources route to the new native controls. Previous automatic publication is replaced by human review.

## Data preservation

Migration 037 is additive: it creates robot authority tables, adds nullable/global scope and mission fields, wraps the existing R4 transition function, and installs a published-content protection trigger. It does not drop offers, accounts, configurations, existing recipes or audit history. Previous published content is snapshotted as legacy history. The combined installer reapplies canonical R8 prerequisites followed by 037 in one transaction; any section failure rolls back the complete installation.

The original repository worktree is preserved. The feature branch contains only the JobKix robot implementation and its release/test wiring. Deployment must use the exact verified Marketplace and worker revisions together. Never substitute an older infrastructure branch's image.

## Acceptance boundaries

Repository acceptance requires shared-contract tests, PostgreSQL transactions, real Scrapling browser and HTTP execution, private-service/profile tests, native browser UI tests, focused connected-route typechecks, R8 regressions, production Marketplace compilation, and final worker image smoke tests.

Dell acceptance additionally requires: verified database backup, SQL installer, paired image digests, private worker network and volume, shared worker key, profile encryption key, readiness with contract-hash match and actual browser launch, one operator-owned source/recipe verification, one collection run and one human-approved publication visible in JobKix. Until these live steps pass, production execution is not accepted.
