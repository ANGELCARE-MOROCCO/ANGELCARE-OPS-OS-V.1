# JobKix R24 — foundation release candidate

Implemented: durable source default bindings (one recipe to one default source, many recipes per source); exact unique migration; auto-binding for new sources/revisions; disabled sources visible; mission planner resolves source; smart launch inherits source URL inputs; R18 SQL delimiter corrections; new R24 smart qualification retains valid test observations after native completed verification, without another full crawl. Existing R18 missions remain untouched. No source permissions or verification receipts are fabricated.

Install corrected 090 then 091, then deploy application. No migration starts collection. Use a staging database and actual worker verification before promoting.

Known boundaries: full continuous mid-mission qualification, compatibility fingerprint, canonical API/CSV reconciliation, reusable rules, new commercial inventory UI, metadata-only publication, incomplete extraction templates and comprehensive runtime certification remain outstanding. A failed/partial test does not certify a recipe. SQL and TS changes require integration tests. Existing public layouts unchanged.

Second increment: canonical review UI, cross-channel inventory, server-side suggestion preview, missing-only batch reconciliation, version protection, audit events, one-click eligible publication via native RPC, manual binding action. The UI internally chunks requests by 50 and can select all matching rows; this is not yet a durable background job and does not implement reusable rule CRUD or undo. Existing publication requirements remain unchanged.

Third increment: grouped evidence-confirmed country/sector/occupation completion, remembered source+exact-title taxonomy suggestions (not automatic factual proof), rule listing/disable, exact-version undo of last canonical correction, original-source links, and replacing duplicate review tables with the canonical workspace. Source changes and publication rights continue to use existing authority. Undo restores the vacancy fields, not previously remembered rules; rules are separately disabled. No runtime test results yet.
