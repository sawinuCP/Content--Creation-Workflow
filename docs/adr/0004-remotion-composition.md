# ADR 0004 — Visual contract 4.0.548; FFmpeg as compositor

- Status: Accepted (amended 2026-12-03, amended 2026-12-09)
- Date: 2026-12-03

## Decision

Keep the **Remotion 4.0.548 visual contract** (1080×1920, scene props, safe areas, templates) in `packages/composition-templates`.

**Compose, mix, encode, and QC use the pinned gyan.dev FFmpeg/ffprobe only.** This machine is CPU-only with limited disk; installing Remotion’s Chromium would add a second media runtime (forbidden by section 8.4).

Re-read the Remotion license before any future `@remotion/renderer` install. Until then, `renderMedia()` is out of the runtime.

## Consequences

- Preview 540×960 and final 1080×1920 share the same timeline.
- Dissolves are duration-preserving fades at scene bounds (not xfade, which shortens the show).
- Slow-push-in uses `zoompan`; snap-zoom uses a static scale crop.

## Amendment — 2026-12-09 (ADR 0008)

FFmpeg **remains the default compositor and the QC source of truth**. An optional, pinned
Remotion Docker render worker may now produce the **video-only** layer (scenes, motion, overlays).
When it is used, the host FFmpeg still burns ASS captions, mixes audio, normalizes loudness,
encodes the final file, and runs all technical QC.

This is the only allowed exception to "one media runtime": Remotion and its Chromium/FFmpeg live
inside the worker container, never on the host. The host keeps exactly one FFmpeg binary. The
worker is opt-in (`renderer=remotion` or `CONTENT_WORKFLOW_REMOTION=1`), the Remotion image
is pinned by digest, and every render report records which renderer produced the visual layer.

`renderMedia()` is still never installed on the host.
