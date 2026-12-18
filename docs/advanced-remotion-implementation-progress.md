# Advanced Remotion implementation progress

Started: 2026-12-18. Design reference: [advanced shot research](advanced-remotion-shot-research.md). Pixabay integration is being developed separately; this work accepts local assets regardless of source. Keep mock episodes usable without model keys.

| Phase | Scope | Status | Evidence / next check |
| --- | --- | --- | --- |
| 1 | Shot purpose and phrase-timed actions; storyboard validation and renderer mapping | Implemented | Action target and word-range tests pass. Cue-driven component markup changes are covered by focused tests; three new shot types were rendered as portrait stills. |
| 2 | Media source trim, focal crop and camera path on existing local media adapter | Implemented | A generated 2-second clip verified accepted and rejected trim intervals; crop-path and schema tests pass. |
| 3 | Evidence, timeline/process and before/after shot templates; responsive text | Implemented and piloted | A 38.954 s, 1080×1920 H.264/AAC watermarked fixture MP4 uses all three editorial templates. Decoded-frame QC passed. Human frame review found overlapping before/after copy; the changeover and phrase timing were corrected, rerendered, and checked again. |
| 4 | Cut/transition and grade trials | Cut audit implemented; grade trial pending | `audit-cuts` decoded three frames around each of six cuts in the new pilot. Keep current transition renderer until a cut comparison shows a reason to replace it. Grade comparison needs approved real footage from different sources; the watermarked pilot contains graphics only. |
| 5 | Episode-specific reviewer preview | Implemented | Review page shows timed beats, purposes, sources, actions and final MP4 hash. Browser verification confirmed seeking to a later scene using the included byte-range server. |

The status here records implementation evidence, not a claim of production video quality. Update it after each verified phase.

## Research item coverage

| Research item | Current disposition |
| --- | --- |
| 1. Phrase-timed actions | Implemented with validated `reveal`/`focus` targets and word-to-frame resolution. |
| 2. Directed media framing | Implemented for the existing one-media-per-scene adapter: source in-point, focal point, crop path and edge validation. |
| 3. Editorial templates | Implemented `EvidenceFocus`, `TimelineReveal`, `BeforeAfter`; `ComparisonStage` was implemented earlier. |
| 4. Responsive typography | New template headlines use `fitText()` in the browser; storyboard copy lengths are bounded. Extend to older kit components during a later layout pass. |
| 5. Layered 2D depth | Implemented. Up to three transparent portrait PNG/WebP layers per scene have independent deterministic transforms. Schema, alpha/dimension checks, offline staging, freshness hashing, package asset records, rendering and review-page source labels are covered by focused tests. The full MP4 pilot includes an original moving transparent layer. |
| 6. Cut logic/transition polish | Dense decoded cut audit implemented. `TransitionSeries` adoption remains conditional on a measured improvement and reconciliation with word-aligned boundaries. |
| 7. Color correction across media | Open. Needs approved footage from at least two visibly different sources for an honest A/B trial and Docker performance check. |
| 8. Evidence/data drawing | Evidence highlight and path-drawn timeline implemented. Production scene `claimIds` now bind visible numeric beat labels and component props to ledger numbers; compact K/M/B labels are normalized. The direct render and package path reject unmapped values. Fixture videos stay watermarked and exempt. Broader semantic checks of chart units, dates and source meaning still require creator review. |
| 9. Script-aware preview | Final-MP4 episode review page and range-enabled local server implemented. The page shows source, purpose, cue time and video hash. |
| 10. 3D/maps | Conditional by design. No approved script currently requires a 3D object or geographic claim, so adding these packages now would create unused render cost. |

The remaining open/conditional items are explicit follow-up work, not hidden as completed. The later Pixabay asset adapter can supply files to item 2 and may provide real footage for item 7, without changing their source-agnostic design.

## Verification and remaining checks

- Typecheck and changed-file ESLint pass. ESLint reports existing unused-variable warnings.
- Full `npm run verify` passed with normal Windows user and temp-directory access: **604 tests passed, 2 intentionally skipped**, all workspace builds, typecheck, skill lint, ESLint (warnings only), and tracker check (222 rows). The seven earlier failures were sandbox access errors, not repository defects; no product/test code was changed to mask them.
- Pilot: [watermarked MP4](../out/advanced-pilot/pilot.mp4), [shot review page](../out/advanced-pilot/review.html/index.html), and [six-cut audit](../out/advanced-pilot/cut-audit/index.html). The fixture's factual sources are marked unverified; this is animation evidence, not a publishable episode.
- `decoder` and `job_check` now permit a measured 35–60 s at the speech-rate guard and final QC. A 58 s gate/QC test passes. A complete 55–60 s MP4 still requires a suitable full script and narration.
- A real-media grade A/B comparison and any decision to adopt `TransitionSeries` remain open. They require approved footage or a concrete transition need; no Pixabay integration was assumed.
