# AngelCare BD Network R1
Native Marketplace catalogue reference authority. Source: VoltHub BD R1 at 92d1ca57a90f592d4fa7868ce6c0914984fef01b.
Install the three numbered ac_bd migrations in chronological order, then run database/ac-bd-network-r1-verify.sql (rollback-only).
No new environment variables or application approval workflow. Authorized existing Marketplace administrators publish references, visuals and rules directly. A rule start performs its first increment atomically. Clearing a reference stops its active rule. Invalid numeric inputs, unavailable catalogue items and unauthorized access remain rejected without partial publication.
References are commercial identifiers, not customer, order, review or sales counts. Partner-store references and scheduling are excluded. Public resolution uses the existing catalogue visibility authority.
The CI fixture is isolated; never install scripts/bd-network-r1/ci-fixture.sql into production.

## Counter R1.1
After the original three migrations, apply 20261207133000_ac_bd_counter_r1.sql. It contains rollback-only self-verification. One catalogue mode, initial static. No new environment variables. Global counter selection is in the catalogue rules workspace. All reference digits remain stored as text and only actual reference changes animate. The public mark has no visible reference prefix or hover title. Existing visual scheduling is unchanged.
