# Public indexing R1

This is the production default for AngelCare, KidFlix, Sanila and JobKix. Deploying the code requires no new environment variable, activation, SEO review, database migration or publication step. Existing native publication/access controls remain authoritative.

Submit **https://my.angelcarehub.com/sitemap.xml** in the Google Search Console **angelcarehub.com Domain property**. Verify that Domain property with Google's DNS TXT record if necessary; it covers both public entry points. In Indexing → Sitemaps, paste the full URL and submit. After replacing the previously broken sitemap, resubmit once. Routine content changes require no repeated submissions. Sitemap Success certifies retrieval/parsing, not Google indexing.

## URLs and files

`DELIVERY.json` contains the full URL manifest. The master index points directly to leaf XML URL sets, never nested indexes. Dedicated AngelCare, KidFlix, Sanila and JobKix indexes remain available; publisher and SEO POWER legacy entry points resolve the same sources.

XML is generated from current native publications. There is no manually maintained XML inventory to upload or synchronize. The actual route files are in `app/sitemap.xml`, `app/sitemaps/[world]/[part]`, `app/kidflix/sitemap.xml`, `app/sanila/sitemap.xml`, and the existing publisher/JobKix routes.

## Publication and continuity

Confirmed native Commerce, CMS, DCE, Sanila and JobKix writes invalidate the shared discovery cache. Scheduled DCE edition publication also invalidates it. Database-side writes are automatically reconciled on the next request after the five-minute origin cache expires. Shared HTTP caching lasts 60 seconds, with a 60-second stale revalidation window. Next's cache retains successful data when background revalidation fails. Cold failures retry once and return HTTP 503/Retry-After, not a false successful empty sitemap. No consent/session/visitor geography is needed to discover public content.

Native sources use bounded, ordered 500-row sections; JobKix retains its native 1,000-URL pages. KidFlix uses scoped active-edition/release joins rather than the public catalogue's 10,000-page ceiling. Only actual published languages are linked. Private, withdrawn and explicit noindex pages remain excluded. Sanila's compiled native pages retain the same fallback behavior as its renderer.

`/indexing-status.json` performs read-only reconciliation and reports each world separately. Its source row counts are not Google index counts or necessarily emitted URL counts: source rows can contain excluded languages, aliases or superseded editorial versions.

## Verification

Run from `apps/marketplace-web`:

```sh
node --test scripts/public-indexing/verify.test.cjs
node scripts/public-indexing/check-types.cjs
python3 scripts/public-indexing/verify-live.py --report public-indexing-health.json
```

The live verifier parses XML and checks all four worlds, both robots files and sample canonical/indexability responses. By default it samples up to 48 leaf sections; add `--full` to validate every section. The scheduled GitHub health workflow runs every six hours once present on the repository default branch (GitHub's scheduling requirement). This monitoring workflow is not required for automatic sitemap generation or publication refreshes.

No SQL is required. `database/OPTIONAL_PERFORMANCE_INDEXES.sql` adds online indexes to the existing production schema; execute outside a transaction as the database owner. `database/VERIFY_READ_ONLY.sql` checks native publication sources. Neither file changes content, publication status, permissions or scheduler settings.

## Release limits

Protocol guards reject more than 50,000 URLs per leaf/index or more than 50 MiB uncompressed XML. Unexpected source failures are visible. Deployment and a successful live verifier run are required before claiming the repair is live. Google decides crawling, canonical selection and indexing; this implementation does not promise a ranking or index quota.
