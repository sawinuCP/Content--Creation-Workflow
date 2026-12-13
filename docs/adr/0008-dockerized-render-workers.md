# ADR 0008 — Dockerized render workers

- Status: Accepted
- Date: 2026-12-09

## Decision

Keep the host app (Node/TypeScript state machine, CLI, local API) as the single owner of
workflow state. Move only the two environment-sensitive, heavy workers into Docker:

1. **MFA alignment** — `mmcauliffe/montreal-forced-aligner` (see ADR 0007).
2. **Remotion visual render** — an optional, pinned `content-workflow/remotion-renderer`
   image that produces **video-only** frames.

The host FFmpeg binary remains the default compositor and the **QC source of truth**. Captions,
audio mixing, loudness normalization, final encode, technical QC, and packaging always run on
the host with the pinned gyan.dev FFmpeg.

## Constraints

- The model-facing media tool is still exactly `produce_short_video({ manifestPath, mode })`.
- Manifests are compiled by code only.
- Containers never receive the Docker socket, are never privileged, and run with `--network none`
  when no download is required.
- Remotion output is video-only H.264 `yuv420p`; the host adds audio and captions.
- Every render report records renderer id, image, digest, and tool versions.
- New behavior is behind flags/config and defaults to the existing FFmpeg path.

## Consequences

- Two media runtimes exist, but only inside a worker container; the host still ships one FFmpeg.
- Preview/final renders can take minutes; the local API therefore supports async render jobs with
  progress polling and cancellation.
- Docker Desktop must be running for MFA/Remotion jobs. Both degrade gracefully:
  - MFA falls back to the energy aligner.
  - Remotion is rejected in favour of FFmpeg unless explicitly selected.
- The Remotion image must be pinned by digest before production use.
