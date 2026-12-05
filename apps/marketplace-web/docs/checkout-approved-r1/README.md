# Approved compact checkout R1 — 2026-12-04

Implementation base: `8faba7e54591f12f47a7287ad76270df8f33130c` (includes the earlier approved homepage, product-detail/reviews and JobKix consolidation).

## Delivered body design

The existing locale checkout route now uses `customer-experience/approved-checkout/CheckoutLayout.tsx` and `ContactPanel.tsx`: white/navy/teal, compact square controls, fine four-colour rules, a persistent desktop basket summary, one active stage and ordered collapsed previews. French, English and RTL Arabic share the same structure. The shared public shell, header/footer, basket page and payment component are unchanged. The stylesheet is scoped to this checkout body.

The transactional journey retains six native stages. A quotation omits payment and displays five correctly numbered stages. Forward navigation is unavailable; busy, paid and completed edit locks are preserved. The active form uses native browser validation and autocomplete. Guest checkout remains available. Account contact prefill now survives both request completion orders; restored session contact takes precedence over account defaults.

## Data and workflow contract

| Context | Authority / display |
| --- | --- |
| Contact | Full name, email and city required; phone optional. |
| Physical product | Existing `deliver` predicate determines the address requirement; postal code and notes optional. |
| Quotation | Organisation optional; payment omitted; quotation amount remains undefined until the native service provides it. |
| Saved address | Only active addresses returned by the member address service; selection populates existing delivery fields. |
| Basket | Native line media, localized title, quantity and known subtotal. First two images load eagerly; additional images load lazily. |
| Verified price | Only an unexpired valid native snapshot is labelled verified; actual discount displayed only when positive. No invented shipping, tax or savings. |
| Availability | Existing native check and request-only warning retained when unavailable. |
| Agreements | Existing three consents and conditional non-medical consent, version and evidence retained. |
| Payment | Actual returned eligible methods, Wallet comparison/split, intent authority, manual pending continuation and external redirect flow retained. Method labels localized for review. |
| Submission | Existing session update, action lock, confirmation idempotency and response validation retained. |
| Result | Actual returned reference, copy action and account/support links. Receipt is explicitly pending AngelCare validation; it never claims payment or delivery confirmation. |
| Resume / errors | Native saved session, restored identity/consents/price/payment, expiry, retries and payment-return handling retained. |

No SQL migration, payment-provider configuration, generated product imagery or new backend endpoint is required. No production data was written during validation.

## Verification

- `npm run checkout:approved:typecheck`
- `npm run checkout:approved:verify`: native field/navigation contracts and byte-identical mutation handlers, payment component, shared shell/footer, route and shared API/style files.
- `npm run checkout:approved:browser`: actual React checkout and actual payment component with explicitly labelled local fixtures. It checks FR/EN/AR at 1440/1024/768/390/320px, guest validation, retryable contact/price/confirmation errors, stable confirmation key, quotations, zero value, both account lookup orders, saved addresses, payment-method outage, captured intent locks, resumed/stale/expired/completed sessions, availability warnings and receipt-before-provider redirect. This is an isolated UI/API-contract exercise, not a live payment or production certification.

The browser harness requires esbuild and Playwright in the test environment. Set `CHECKOUT_CHROME` for a local Chromium executable, `CHECKOUT_PLAYWRIGHT` for a nonstandard Playwright module path and optionally `CHECKOUT_EVIDENCE` for screenshots/results. No Next build is invoked by these checks.

Source is delivered on `staging/checkout-approved-r1-no-build-20261204`. Build, image publication and deployment remain untriggered.
