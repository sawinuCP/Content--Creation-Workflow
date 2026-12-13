# Prompt 12 evidence (v11 wrapper)

Every `.txt` file in this folder was written by `scripts/run-evidence.ps1` during the Prompt 12
reconciliation on branch `reconcile/on-origin-master`.

## Superseded Prompt 11 files (kept for history, do not cite)

- `step5-kokoro.txt` — Prompt 11. The WAV it describes was a 45 s sine-tone placeholder, not Kokoro
  output; the Kokoro model files were missing. Not Kokoro evidence.
- `step6-mix.txt` — Prompt 11. Its own index records -28.0 LUFS and -0.8 dBTP, both failing the
  Step 6 pass conditions. Superseded by Step E.
- `npm-*.txt`, `docker-version.txt`, `remotion-render.txt`, `tracker-check.txt` — Prompt 11 runs made
  on the unrelated `main` line. History only.

## Prompt 12 evidence

- Step A: `stepA-*.txt`
- Step B1: `stepB1-gitignore.txt`, `stepB1b-bom.txt`
- Step B2: `stepB2-layout.txt`
- Step B3: `stepB3-audio.txt`
- Step B4: `stepB4-archive.txt`
- Step B5: `stepB5-clips.txt`
- Step B6: `stepB6-decisions.txt`
- Step B7: `stepB7-verify.txt`
- Step C: `stepC-docker.txt` — BLOCKED_USER: Docker Desktop Linux engine returns HTTP 500, so no render was attempted
- Step D: `stepD1-kokoro-urls.txt`, `stepD2-kokoro-alt.txt`, `stepD3-download.txt`, `stepD4-narration.txt`, `stepD5-measure.txt`
- Step E: `stepE-mix.txt`
- Step F: `stepF-skipped.txt`, `stepF-tracker.txt`, `stepF-verify.txt`

## Prompt 13

- Step 1: `step1-old-duck.txt` (old sidechain implementation, 3.88 dB, fails),
  `step1-mix.txt` (volume-automation ducking, 11.00 dB, PASS). `scripts/stepE-mix.py`
  was moved to `docs/archive/stepE-mix-p12.py`; `scripts/step1-mix.ts` is the caller
  for the TypeScript mixer in `packages/media-production-tool/src/`.
- Step 2: `step2-voices.txt` (four US-English samples, `out/voice-samples/index.md`).
- Step 3: `step3-segment.txt` (10 sentences, 180 ms gaps, `out/narration-seg.wav`,
  38.972 s), `step3-timing.txt` (`out/timing-episode-d.json`, 105 words,
  mean onset error 25.4 ms, max 70.0 ms, PASS).
- Step 4: `step4-palette.txt` (k-means k=5 over 12 v8 frames,
  `docs/AUDIT_EVIDENCE/v13/palette-clips.json`), `step4-themes.txt`
  (`config/themes/{paper-office,evidence-navy,teal-office}.json`, all 9 contrast
  pairs pass in all 3 packs, safe zones 890x1210, alias resolves to paper-office,
  selector rotation verified, unknown id fails closed).
