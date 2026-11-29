# Marketplace R1 consolidated release candidate — 2026-11-29

## Authoritative source
Base: `363db9ea797f1b72b93ec5670a517071ab297fd1` (branch `upgrade/next-angelcare-upgrade`).
Included PR #31: `2547f1b68cb838ff97136c32034211987a687fa7` — Living Homepage Payload R1, disabled by default.
Included PR #32: `15befbb8340c6145c8ba863a5a23272ae6c473f9` — JobKix Supply Robot R1 + exact SQL installer + worker.
Included PR #34: `53fbfcc68c2d0862dd6733793186be8ed4fcb579` — Publisher Discovery Modern R2, disabled by default.
Legacy PR #30 is deliberately not included. PR #33 belongs to the separately deployed OPS OS app.

Exactly 83 original PR files are reproduced byte-for-byte except the 3 CI workflow files that require integration-branch support; original source code files are unchanged. No overlapping PR files; the dedicated provenance script proves every original runtime file's Git blob SHA.
Additional: this manifest, verifier, gate workflow and this document.

## Build and release
- Marketplace: `ghcr.io/angelcare-morocco/angelcare-marketplace:<exact consolidated source SHA>`.
- Worker: `ghcr.io/angelcare-morocco/jobkix-supply-robot:<same source SHA>`.
- Both image builds are triggered from this integration branch and must independently pass source verification, focused tests, production compile, browser, runtime and digest checks. Never use `latest`.
- To avoid accidental activation, `ANGELCARE_HOMEPAGE_PAYLOAD_LITE_R1` and `ANGELCARE_PUBLISHER_DISCOVERY_R2` are disabled by default. No change to existing Supabase, Shopify, DNS, payments, media, legal or layout authority.

## Production release hold
No merge, SQL execution, Coolify deployment or automatic worker launch by this source commit. Check both immutable registry digests, preserve existing Coolify Marketplace image and rollback configuration. Verify JobKix prior migrations plus complete R1 SQL installer against the actual database, private worker network and all required key variables, then deploy Marketplace and private worker in a coordinated staging rollout.
Recheck real FR/EN/AR homepage/RSC payload and filters, catalog/commerce/checkout, CMS, KidFlix, Sanila, JobKix worker health, navigation, SEO Power, Web Presence, legal pages and images. The new publisher sitemap is OFF by default; validate published DB URLs, ads.txt on both registered Shopify root and Marketplace host, robots and Search Console before enabling. AdSense low-value-content rejection needs actual site and content acceptance and cannot be solved by image deployment alone.
