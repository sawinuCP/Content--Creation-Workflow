# Quality bar (Phase 0)

Use this rubric when judging the hand-built reference short and later automated output.

## Technical (blocking)

- Container plays in at least two players (e.g. VLC and Windows Movies & TV / Chrome).
- 1080 × 1920, 30 fps, H.264 video, AAC audio, duration within project tolerance.
- File seeks; both video and audio streams present.
- Integrated loudness near −14 LUFS (tune by ear); true peak ≤ −1.0 dBTP.
- No unexpected silence on the narration stem; no clipped peaks.
- Captions stay in the configured safe area and match spoken words.

## Editorial

- Hook in the first ~2 seconds is specific, not a greeting.
- One viewer promise; payoff lands before the CTA.
- Factual claims have evidence IDs in the script artifact.
- On-screen text is shorter than narration and does not duplicate every word.
- Visuals match the spoken beat (no leftover B-roll from another topic).

## Process

- Output package includes: `final.mp4`, `final.srt`, `cover.png`, `transcript.txt`, `credits.md`, `asset-ledger.json`, `compliance-checklist.md`, `manifest.json`, `qc-report.json`.
- Every asset in the ledger has source, license, and local path.
- LLM spend for the project is visible in `logs/usage-ledger.jsonl` and under the budget cap.

## Reference fixture

Automated: `packages/media-production-tool/src/reference.test.ts` renders a 10s preview (540×960) and final (1080×1920). Golden plate color is checked from a PPM frame in `produce.test.ts`. Caption timing uses local energy forced-alignment (`python/alignment-worker`). Overlay text is burned with FFmpeg `drawtext`.
