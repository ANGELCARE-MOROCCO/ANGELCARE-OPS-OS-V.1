# Promo Studio Nano Flush R2

Adds **Nano Flush — 1920 × 35 px**, native format ID **10**, across AngelCare, KidFlix, Sanila and JobKix exposures.

Existing format IDs 0–9 remain unchanged. In the exposure selector, Nano Flush appears beside Micro Flash. Switching between them retains the same image references and sequences. Both the admin preview and public slot use the shared Banner renderer. Only format 10 applies `object-fit: fill` inside the 1920:35 frame, including classic slides, static Stadium, moving Stadium, inserts and reduced-motion fallback. The uploaded 1920×60 source is neither rewritten nor cropped. Existing formats retain their current fit, dimensions and motion.

The native FOT catalogue and exports include all eleven formats. The additive migration extends the format check to 0–10 and reserves triple-card cardinality for IDs 8 and 9, preserving existing rows, motion, optimistic concurrency, atomic batches, media resolution and permissions.

Run `docs/PROMO_NANO_FLUSH_R2_SQL.txt` as postgres before publishing a Nano Flush exposure. No media re-upload or conversion job is required.

Build #450 stopped in `scripts/jobkix/presentation-routing.test.cjs`: its isolated module loader handled `./` imports but not the R18 repository's `../server/errors` dependency. The loader now resolves both relative forms. The origin test verifies four-world ingestion, the legacy compatible signals, privacy exclusions and existing routing/session behavior.

Validation: JobKix routing regression; Promo Studio model/motion tests; FOT PDF/ZIP generation; scoped Promo Studio TypeScript; PostgreSQL migration install/reinstall and old-row preservation; browser checks for all four worlds in classic/static/moving modes at desktop and mobile widths. Browser checks assert 1920×35 rendered dimensions, unchanged 1920×60 image source, full-slot fill and preserved legacy Micro Flash behavior.
