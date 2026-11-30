# AngelCare Publisher Discovery Modern R2 — isolated reconciliation

- Base: `363db9ea797f1b72b93ec5670a517071ab297fd1`, the newer Marketplace source, not the old divergent `infra/coolify-migration`.
- PR #30 legacy fix: `e52135c5320a3ea8d4f2c4aa86637ba62abd9ac9` (npm lock and canonical host), retained separately.
- This R2 imports the PR #30 tested publisher policy and inventory read layer, without replacing existing public layout, catalog components, storefront metadata, SEO Power, or Web Presence authorities.
- Root `robots.ts` retains Web Presence / JobKix / SEO Power sitemaps. Only if `ANGELCARE_PUBLISHER_DISCOVERY_R2=enabled` and the existing sitemap authority already contains `https://my.angelcarehub.com`, add the publisher sitemap.
- New supplemental XML endpoint: `/angelcare-marketplace/publisher-sitemap.xml`. Its optional shards are `/angelcare-marketplace/publisher-sitemaps/{part}.xml`; disabled by default and fail closed with 404.
- Existing `/sitemap.xml` continues to use Web Presence; no duplicate root route, no URL takeover.
- Existing `public/ads.txt` is preserved byte-for-byte on the Marketplace host; the Shopify root `angelcarehub.com` needs separate verification and any required Shopify-side ads.txt configuration.
- No database schema/data changes, Shopify changes, AdSense scripts, or advertising-consent changes.

## Release hold
This PR is a protected source candidate. CI must pass, and data contracts, the published inventory, robots, XML endpoints, canonical URLs, FR/EN/AR route coverage, Google Search Console and live Shopify root status must be tested before enabling the flag. Static publisher entries may refer to routes that require a live presence check. Do not activate/distribute this sitemap based on fixture tests alone. It is not an AdSense approval or content-quality remedy by itself. Rollback: leave `ANGELCARE_PUBLISHER_DISCOVERY_R2` disabled and do not deploy the candidate.
