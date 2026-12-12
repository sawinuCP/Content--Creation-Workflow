# ADR 0003 — Narration engines (SAPI default, Kokoro optional)

- Status: Accepted (amended 2026-12-03)
- Date: 2026-12-03

## Decision

Production TTS on this Windows machine uses **Windows SAPI** (`System.Speech`) via `python/tts-worker/worker.py`. That is real speech, not a sine wave.

Kokoro-82M remains the optional Apache-2.0 neural engine (`CONTENT_WORKFLOW_KOKORO=1` after weights are installed). Tests and CI set `CONTENT_WORKFLOW_FORCE_PLACEHOLDER=1` so they stay on a CPU sine WAV of predicted duration.

Voice cloning is Phase 8 (`CONTENT_WORKFLOW_OPENVOICE=1`), consent-mandatory, weights not downloaded.

## Consequences

- Gate 1 auditions use SAPI duration when the placeholder flag is off, so script length is measured against spoken audio.
- Word captions prefer MFA via Docker when `CONTENT_WORKFLOW_MFA=1` (ADR 0007), else energy forced-align on the master WAV, else equal splits.
- Recheck Kokoro weight license before any download. Weights are not committed.
