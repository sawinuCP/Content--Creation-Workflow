# Render benchmarks

Measured on the development laptop unless a row says otherwise. Re-run after any renderer or
FFmpeg/Remotion version change.

## Machine baseline

| Item | Value |
|---|---|
| CPU | Intel Core i5-11320H (4C / 8T) |
| GPU | Intel Iris Xe (no CUDA) |
| RAM | 16 GB |
| OS | Windows, Docker Desktop (WSL2) |
| Host FFmpeg | gyan.dev full build 2025-07-07 |
| Remotion contract | 4.0.548 (Docker worker, opt-in) |

## MFA alignment

Fill in after the first real run (`CONTENT_WORKFLOW_MFA=1` or `mode: on`).

| Clip | Engine | Wall time | Peak RAM | Disk delta |
|---|---|---:|---:|---:|
| 30s narration | mfa-docker | TBD | TBD | TBD |
| 60s narration | mfa-docker | TBD | TBD | TBD |
| 60s narration | energy-forced-align | TBD | TBD | TBD |

Command shape:

```bash
python python/alignment-worker/worker.py
# stdin: {"op":"align","wavPath":"...","ffmpegPath":"ffmpeg","chunks":[...]}
```

## Visual render (10s fixture)

Run the opt-in end-to-end spike (Remotion visual + host captions/audio/QC):

```bash
npm run spike:remotion
```

It needs Docker and the built image; the normal test suite skips it.

| Renderer | Mode | Resolution | Wall time | Peak RAM | Disk delta | QC |
|---|---|---|---:|---:|---:|---|
| ffmpeg | preview | 540×960 | TBD | TBD | TBD | pass |
| ffmpeg | final | 1080×1920 | TBD | TBD | TBD | pass |
| remotion-docker | preview | 540×960 | 31.6–40.0 s | 2.19 GiB (container) | 0.20 MB output | pass* |
| remotion-docker | final | 1080×1920 | 38.2–40.8 s | 2.19 GiB (container) | 0.28 MB output | pass* |

Measured over three full spike runs (2026-12-09, Docker 29.5.3). Wall time is the Remotion visual
layer only (`renderMs` in `render-report.json`); the host then burns captions, mixes audio, encodes,
and runs QC. Full preview+final spike takes 78–90 s. Peak RAM sampled from `docker stats` during the
run against a 4 GB container limit.

\* QC `passed: true` with one `frozen-frames` warning because the synthetic 10s fixture is a single
static plate. Real multi-scene projects should not emit that warning.

## Visual render (60s project)

| Renderer | Mode | Resolution | Wall time | Peak RAM | Disk delta | QC |
|---|---|---|---:|---:|---:|---|
| ffmpeg | preview | 540×960 | TBD | TBD | TBD | TBD |
| ffmpeg | final | 1080×1920 | TBD | TBD | TBD | TBD |
| remotion-docker | preview | 540×960 | TBD | TBD | TBD | TBD |
| remotion-docker | final | 1080×1920 | TBD | TBD | TBD | TBD |

## Disk budget

| Item | Approx size |
|---|---:|
| MFA image | ~1.8 GB |
| MFA English acoustic + dictionary | ~1–2 GB |
| Remotion renderer image (Node + Chromium + FFmpeg) | ~1.5 GB measured |
| Build cache / temp renders | ~2–4 GB |

Total with headroom: **~8–12 GB**. Keep projects on the local SSD, not OneDrive or a network share.

## Notes

- Remotion output is video-only; the host FFmpeg burns captions, mixes audio, normalizes loudness,
  encodes the final file, and runs QC. The Remotion number therefore covers only the visual layer.
- Host FFmpeg remains the QC source of truth even when Remotion renders the visual layer.
- If a 10s Remotion final takes longer than a 60s FFmpeg final by an order of magnitude, keep
  FFmpeg as the default and revisit the composition complexity before rolling out.
