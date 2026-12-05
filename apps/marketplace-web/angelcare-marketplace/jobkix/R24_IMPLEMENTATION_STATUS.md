# JobKix R24 — foundation release candidate

Implemented: durable source default bindings (one recipe to one default source, many recipes per source); exact unique migration; auto-binding for new sources/revisions; disabled sources visible; mission planner resolves source; smart launch inherits source URL inputs; R18 SQL delimiter corrections; new R24 smart qualification retains valid test observations after native completed verification, without another full crawl. Existing R18 missions remain untouched. No source permissions or verification receipts are fabricated.

Install corrected 090 then 091, then deploy application. No migration starts collection. Use a staging database and actual worker verification before promoting.

Known boundaries: full continuous mid-mission qualification, compatibility fingerprint, canonical API/CSV reconciliation, reusable rules, new commercial inventory UI, metadata-only publication, incomplete extraction templates and comprehensive runtime certification remain outstanding. A failed/partial test does not certify a recipe. SQL and TS changes require integration tests. Existing public layouts unchanged.
