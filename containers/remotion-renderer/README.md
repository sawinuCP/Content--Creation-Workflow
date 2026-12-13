# Remotion render worker

Optional, pinned **video-only** visual renderer for content-workflow. It renders scenes, motion,
and overlay text; it never mixes audio or burns captions. The host app burns ASS captions, mixes
narration/music, normalizes loudness, encodes the final file, and runs QC with host FFmpeg.

- Remotion contract: **4.0.548**
- Input: one job JSON path as the single argument
- Output: `/render/visual.mp4` (H.264 `yuv420p`, no audio track)
- Progress: JSONL events on stdout (`progress`, `warning`, `error`, `done`)

## Build

```bash
docker build -t content-workflow/remotion-renderer:4.0.548 .
```

The image installs Chromium runtime libraries and calls `ensureBrowser()` from `@remotion/renderer`
at build time, so the first build needs network access. Renders themselves run with `--network none`.

## Run by hand

```bash
docker run --rm --network none \
  --cpus 3 --memory 4g --shm-size 1g \
  -v "C:/path/to/project:/work:ro" \
  -v "C:/path/to/empty-work:/render" \
  content-workflow/remotion-renderer:4.0.548 \
  /render/remotion-job.json
```

Create `remotion-job.json` from the host renderer (`packages/media-production-tool/src/renderers/remotion-docker.ts`).
The job uses `/work` as the project root and `/render/visual.mp4` as the output.

## Fonts

`public/fonts/` is copied into the image. Use the same licensed font for host ASS captions so
overlays and captions match. `fonts-liberation` is installed as a fallback.

## Notes

- The image never receives the Docker socket and is never privileged.
- `REMOTION_CONCURRENCY` caps parallel frame rendering inside the container.
- Keep `node_modules` in the image; mount only project data.
- Re-read the Remotion license before bumping the version.
