# JOBKIX Opportunity R8

28 November 2026. Source baseline: `af98eae9dfaf8912553c89ce0c5f65809cbecec9`, branch `upgrade/next-angelcare-upgrade`.

This release combines the approved case-study contract and the subsequent card/detail design contract. It changes the shared opportunity experience and connects its candidate, employer and internal publication contexts. It preserves the existing public shell, recruitment authorities and original records.

The frozen investigation is in [opportunity-r8/CASE_STUDY_BASELINE.md](opportunity-r8/CASE_STUDY_BASELINE.md). That file describes the pre-implementation state. The mappings and verification below describe this release.

## Contract-to-implementation mapping

| Approved requirement | Delivered source and behaviour |
| --- | --- |
| Premium professional JOBKIX identity | White foundation, JOBKIX violet, ink typography, restrained semantic colours, thin dividers, existing colour wordmark on white portal navigation. Existing homepage opening/header/footer remain owned by their current renderers. |
| One offer-card family | `OpportunityCard` uses one public-safe view model for discovery, external-source, dense search and saved/application contexts. Existing shared `JobCard` consumers receive the new design. Related offers use a compact row. |
| Field-rich cards | Employer fallback monogram, actual setting, role, location, truthful pay/bounds/period, schedule, contract, age context, provenance, date/deadline, native save command and canonical detail links. Sector photography is labelled illustrative. |
| Dense offer decision workspace | Compact identity header, five-fact strip, icon-led responsibilities/requirements, child-sector context strip, conditions/international summaries, contextual action rail and compact related rows. |
| Seven existing detail areas | Overview, Role, Profile comparison, Conditions, International, Employer and Apply remain accessible, including keyboard selection and hash restoration. No fabricated match score. |
| Clear native/external application | Native application retains document selection, answers, consent, revision and receipt. External application uses the approved official destination and states that JOBKIX cannot confirm submission there. No fake employer account or native application is created for a source listing. |
| Candidate continuity | Shared saved cards retain collection/removal controls, truthful availability and owner-only native application status/link. Candidate application dossier gains a consistent context header; its submitted snapshot, history, messages, interviews and offers remain intact. |
| Candidate aggregates | An authenticated candidate-only RPC counts all the actor’s native applications. Loaded-page charts remain explicitly scoped when the aggregate is unavailable. External clicks are excluded. |
| Employer continuity | The saved vacancy preview uses the same actual card/detail renderer, with mutations disabled and the original screening-question preview retained. Organization context, edit/readiness/moderation/history controls remain authoritative. |
| Source-to-publication dossier | Wide `SupplyDossier` keeps original evidence, normalized corrections, live readiness assessment and public preview together. Save/read-back occurs in place; explicit approve/reject/return/publish/withdraw decisions retain R4 authority. |
| Child-sector relevance | TS assessment uses the current published taxonomy; SQL assessment and public visibility independently require a published child-related setting/occupation. Supporting school roles remain eligible. Manual classification changes require review tied to the same original offer URL. New published occupations remain supported. |
| Honest facts | Explicit yes/no/unknown survives projection and presentation. Missing, invalid or reversed compensation does not become a claim. Identity review is scoped, current and native-only; no invented sponsorship, urgency, applicant totals or hiring outcomes. |
| Useful operator workspaces | All 28 formerly unbound tabs have explicit permission-owned aggregate evidence contracts, current-state totals, recorded creation history, definitions and governance links. No private record fields are exposed by these RPCs. Missing migrations/permissions display unavailable states. |
| Seven locales and mobile | New public opportunity copy has EN/FR/ES/HI/TL/ID/AR editions. Arabic keeps RTL and Latin digits. Existing authored offer language is retained. Detail tabs scroll on narrow screens and a persistent mobile apply bar reserves content space. |
| Recoverable decisions | Version conflicts preserve prepared corrections and block overwrites; an uncertain save can be reconciled by authoritative read; per-intent decision keys survive retries; busy guards prevent repeated effects. |

## Preservation boundaries

- Retain the 73 existing registered screen contracts and all 17 admin navigation destinations, including the 11 supply sections. Counts are contract inventories, not claims of individually accepted live production journeys.
- No ID remapping, deletion, mass reclassification, imported employer impersonation, source-setting reset, automatic publication activation or existing account pathway backfill.
- R4 row locks, exact source/application-host checks, audit transactions, repeat-safe receipts, source withdrawal, freshness, expiry and rights restrictions remain the publication authority.
- Existing organization/site/vacancy permissions, profile discoverability consent, file ownership/readiness, interviewer access, blocked organizations, candidate withdrawal and submitted snapshots remain in their native services.
- The native command after `profile.save` is byte-for-byte preserved from migration 003. The only command change records the already required onboarding intent; a completed/legacy account cannot self-assign a different pathway. Completed onboarding now returns to its existing pathway instead of offering a second setup form.
- Existing account-pathway values are retained. Unknown legacy accounts remain protected for authorized review. This release does not infer identity from a profile, membership or email address.
- No new provider, paid AI, worker service, credentials or infrastructure is required by the presentation/read-model changes.

## Database installation

Use [INSTALL_JOBKIX_OPPORTUNITY_R8.sql](INSTALL_JOBKIX_OPPORTUNITY_R8.sql), generated from canonical migrations 034–036 and checked for exact parity. It is one outer transaction, with a 5-second lock timeout and 120-second statement timeout. Prerequisites are checked before mutation. The historic supply migrations 030–033 do not register numbered schema checkpoints; prerequisite checks therefore inspect real R4 functions and the receipt table.

| Migration | Effect |
| --- | --- |
| 034 | Adds child-sector eligibility to assessment/visibility, preserves tri-state live-in information and source observation, validates manual niche evidence. No existing offer row is rewritten. |
| 035 | Adds owner-scoped candidate aggregates and actual native application state in private saved collections; adds closed-domain, service-only operator aggregates; adds account pathway column only if absent. |
| 036 | Records the selected pathway for new canonical onboarding. Existing pathway/consent/command receipt controls remain intact. No account reassignment. |

The stricter visibility boundary intentionally hides external published records without valid child-sector classification until reviewed. They remain stored with their source and audit history. Inspect that impact before production rollout:

```sql
-- Run only after confirming the JOBKIX tables/functions exist on the intended database.
select current_database() as database_name, current_user as database_role;
select version, installed_at from public.jobkix_schema_versions order by version;
select to_regprocedure('public.jobkix_supply_r4_decide(uuid,integer,text,text,uuid,boolean)') as atomic_publication;
select count(*) as published_external_records,
       count(*) filter (where not public.jobkix_r3_external_visible(id)) as currently_unavailable
from public.jobkix_supply_vacancies where state='published';
```

Take and verify the normal database backup, apply the combined file to the intended Supabase PostgreSQL database, and require three `JOBKIX_OPPORTUNITY_R8_INSTALLED` rows for versions 34, 35 and 36. Never run `029_rollback_REVIEW_ONLY.sql` as an installation migration. The install can be reapplied.

Deploy only the image tagged with the exact final source commit. Record its registry manifest digest and deployed container revision. No production SQL or deployment is performed by this source release workflow.

## Verification

The dedicated `Verify JOBKIX Opportunity R8` workflow runs actual source/API policy checks, canonical PostgreSQL migrations and browser interaction tests against actual shared components with controlled API fixtures. It uploads screenshots and a machine-readable result for review. The Marketplace image workflow additionally typechecks JOBKIX and its real transitive imports before image compilation.

Local verification groups:

- 22 source/API checks: client-boundary placement, compensation, tri-state values, seven-language copy, RTL numeric rules, safe URLs, taxonomy/niche parity, rights/freshness, operator mappings and owner-scoped bookmark reads.
- 21 PostgreSQL checks: canonical install/reapply, combined installer/transaction failure, niche gates, exact-source evidence, publication/audit/receipt agreement, withdrawal, aggregate privileges/privacy, owner-only saved application state, counts beyond 24 rows and onboarding pathway preservation.
- 24 browser checks: card contexts, save synchronization, actual native application receipt, seven detail tabs/hash/keyboard, external application semantics, candidate/employer navigation, source correction/publication/read-only access and the complete R4 state-transition control matrix, stale revision, lost reply recovery, initial-read recovery, edits during readiness refresh, aggregate unavailable state, mobile apply/overflow and Arabic RTL/Latin digits.
- Existing domain/auth/document/panel/export/routing regression group, strategic-supply R4 group and admin navigation/access group remain separate preservation checks.

PGlite executes the actual canonical migration functions and transactions. Its fixture supplies the digest interface through PostgreSQL’s built-in SHA-256 because the packaged pgcrypto extension is unavailable there. Hosted pgcrypto installation, production schema drift and real service delivery are not certified by that fixture. The legacy local fixture now excludes review-only rollback scripts and explicitly uses candidate/hirer fixture identities.

## Production acceptance and limits

The approved design is implemented in shared components, not a separate static mockup. Browser evidence uses illustrative data and the actual local renderers; its simplified fixture header is not a homepage redesign or a live storefront screenshot.

The 28 operator tabs now expose honest aggregate evidence baselines. Forecasting, acquisition attribution, experimentation, retention cohorts, external-application outcomes and backup/disaster-recovery certification are not manufactured from those counts. Existing specialist controls remain the destinations for actions.

No claim is made that every historical English admin string has been retranslated, every native command has been reimplemented, or each external worker has been deployed. Existing recruiter workflow internals and API/worker/source configuration remain in place. This release requires real deployed acceptance after SQL/image rollout: an existing native offer and application, a rights-authorized external offer, owner-only collections, employer organization context, source refresh/withdrawal and operational aggregate access with permitted/restricted actors.

Application rollback can use the previously verified image while retaining additive schema/data. Do not drop pathway columns, restore old data wholesale or disable the niche guard as a routine UI rollback. A database function rollback requires a deliberate, reviewed change and verified backup; no destructive rollback is bundled.
