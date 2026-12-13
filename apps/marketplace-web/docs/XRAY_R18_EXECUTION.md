# X-Ray R18 execution record

Base release: `6d391b45571f1926f1b034573c27eae999795d9f`.
Scope: AngelCare, KidFlix, JobKix and Sanila. No OPS, checkout, customer, media or publishing records are rewritten.

## Working authority

The root layout mounts one four-world collector. The existing collect endpoint admits a `unified-r18` batch into `angelcare_xray_ingest_r18`. PostgreSQL writes deduplicated events, minute dimension totals and delivery counters in one transaction. `angelcare_xray_snapshot_r18` returns complete totals and a separate 100-row keyset page. The primary X-Ray tab uses this authority; existing adult dossiers, maps and historical tabs remain accessible with explicit labels.

Anonymous observations are not unique people. Child-facing KidFlix never contributes a persistent session, visitor, IP, raw user agent, click ID, form value or search query to R18. SQL additionally nulls any submitted KidFlix identity. Adult detail remains opt-in. DNT/GPC, private-route exclusion and administrative access controls remain enforced.

## Domain inventory and deployment

Repository domain conventions are `angelcarehub.com` and `my.angelcarehub.com`; the request also referred to `indicarehub.com` and `my.indicarehub.com`. R18 records the actual request hostname, not a hardcoded reporting domain. Adult same-party cookies support both parent-domain families independently. Cookies cannot join unrelated registrable domains. Actual traffic from a host requires that host to serve this updated application. DNS, proxy deployment and production domain traffic are not certified by source tests.

## Contract coverage

| ID | Requirement | Implementation / evidence |
|---|---|---|
| A01 | Domain/deployment inventory | Host dimensions, two explicit parent-domain families; live routing verification required after deployment. |
| A02 | Four-world routes | One `publicRouteR18` shared by collection, origin and ingestion; tests cover four worlds and private routes. |
| A03 | Shared aggregate authority | Transactional R18 event and bucket tables; database totals independent of register page size. |
| A04 | AngelCare reconciliation | Browser pages and origin document requests remain separate; old history preserved. |
| A05 | KidFlix analytics | Anonymous public events; no persistent child identity; server and SQL enforcement tested. |
| A06 | JobKix | Public route coverage plus existing adult dossier collection using JobKix consent. |
| A07 | Sanila | Nested Marketplace and standalone public prefixes classified as Sanila. |
| A08 | Hostname dimensions | Stored from server request context; domain filter in native workspace. |
| A09 | Authorized adult continuity | Shared parent-domain session, visitor, consent and attribution cookies; explicit local refusal wins. |
| A10 | Lifecycle | 30-minute idle session rotation, visible active heartbeat, 90-second active readout; detailed collector reopens rotated sessions. |
| A11 | Campaign persistence | Source/medium/campaign/QR dimensions; adult last meaningful attribution survives direct navigation. |
| A12 | First/last touch | Existing first touch retained; direct navigation no longer overwrites last meaningful touch. |
| A13 | QR intelligence | `qr`, `qr_id`, `utm_id`, QR-open event and campaign/QR register columns. |
| A14 | Native category intelligence | Explore routes plus a finite native KidFlix family allowlist for resource experiences. |
| A15 | Resource/player interactions | Resource opens, downloads, clicks, scroll milestones, native media lifecycle, sharing and print signals. Embedded external players expose only signals available to the parent; no inaccessible iframe contents are inferred. |
| A16 | Android/browser classification | Android browser, Android WebView, android-app referrer, iOS and desktop dimensions; TWA identified only when evidence exists. |
| A17 | Campaign aggregates | Full PostgreSQL bucket totals, source/medium/campaign rows and hourly timeline data. |
| A18 | Paginated registers | R18 event cursor pages plus existing R17 adult session/visitor registers. |
| A19 | Diagnostics | Received, accepted, rejected, deduplicated counts, stale-read state, bounded delivery retry with visible private console failures. Browser delivery failures that never reach the server cannot appear in server receipt counts. |
| A20 | Capacity | Local PostgreSQL WASM test: 100,154 events; totals reconcile by world/country; approximately 111 ms snapshot. This is not certification for one million visitors/day on production hardware. |
| A21 | Retention/privacy | 30-day raw events, 400-day anonymous buckets, daily pg_cron cleanup; explicit read privileges. Run scheduler SQL to activate automatic cleanup. |
| A22 | Native UI/UX | New primary tab inside existing X-Ray, existing Leaflet geography and flags, compact white layout, square controls, desktop/mobile tests. |
| A23 | Historical preservation | Additive migration only; R6–R17 records and workspaces preserved. |
| A24 | Regression | Four-world browser/DB tests, retries, opt-out, privacy, map, mobile overflow, stale reads, existing R14/R15 checks and scoped TypeScript. Production smoke checks require SQL installation and image deployment. |

## Execution order

1. Run `supabase/migrations/20261212235000_angelcare_xray_unified_r18.sql`.
2. Run `database/xray-r18-schedule.sql` as postgres. It requires pg_cron; an unavailable extension must be resolved, not silently skipped.
3. Deploy the final image on each intended serving application/hostname.
4. Run `database/xray-r18-verification.sql`; visit each public world with a distinct test campaign and check received hostname/world/campaign rows.

The supplied combined `.txt` contains all three SQL files in order. No legacy migrations need to be replayed for the new aggregate authority. Existing adult dossier features retain their already-installed R14–R17 dependencies.
