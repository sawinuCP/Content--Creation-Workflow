# ADR 0007 — MFA via Docker for word alignment

- Status: Accepted (amended 2026-12-09)
- Date: 2026-12-09

## Decision

Use the official Docker image `mmcauliffe/montreal-forced-aligner:v3.4.4` for forced alignment of known script text against the local narration WAV.

Enable with `CONTENT_WORKFLOW_MFA=1`. Models live under `<CONTENT_WORKFLOW_ROOT>/models/mfa/` (gitignored). Remotion and Whisper stay out of this path.

Fallback order when MFA is off or fails:

1. Energy forced-align (local WAV envelope)
2. Equal chunk-duration split

## Consequences

- Docker Desktop must be running for MFA jobs.
- First run downloads English acoustic + dictionary models into the models volume (~extra disk beyond the ~1.8 GB image).
- Tests keep the energy aligner unless an explicit MFA integration test sets the flag.
- Remotion `renderMedia()` remains deferred; FFmpeg stays the compositor.

## Amendment — 2026-12-09

- `config/mfa.json` now has a `mode` of `off` | `on` | `auto`. `auto` (the default) uses MFA only
  when Docker is running, the configured image (optionally by digest) exists, and models are
  present; otherwise it falls back to the energy aligner.
- Align runs use `--network none`; only the one-time model download needs network access.
- Containers run with explicit `--cpus`, `--memory`, and a host-mounted models directory.
- Preflight returns structured codes: `DOCKER_DOWN`, `DOCKER_MISSING`, `MFA_IMAGE_MISSING`,
  `MFA_MODELS_MISSING`, `MFA_TIMEOUT`.
- The alignment result records `alignmentEngine`, `alignmentVersion`, `mfaAttempted`, and
  `warnings` so callers can see whether MFA or a fallback produced the word timings.
