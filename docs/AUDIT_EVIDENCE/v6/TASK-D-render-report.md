# Task D — real Remotion render (fixture A slice)

Date: 2026-12-12
Renderer: pinned Docker image `content-workflow/remotion-renderer:4.0.548` (Remotion 4.0.548, Chromium baked in, `--network none`).

## Artifacts

| Artifact | Path | Size |
| --- | --- | --- |
| Final slice (video + audio) | `docs/AUDIT_EVIDENCE/v6/slice-fixture-a.mp4` | 326,700 bytes |
| Silent visual render | (container `/out/slice-visual.mp4`, muxed above) | 214,891 bytes (first run) |
| 12 extracted frames | `docs/AUDIT_EVIDENCE/v6/slice-frames/frame-01..12.png` | 12 PNGs |
| Contact sheet | `docs/AUDIT_EVIDENCE/v6/slice-contact-sheet.png` | 98,886 bytes |
| Measurement report | `docs/AUDIT_EVIDENCE/v6/slice-report.json` | pass: true |
| ffprobe | `docs/AUDIT_EVIDENCE/v6/slice-ffprobe.json` | — |
| Render log | `docs/AUDIT_EVIDENCE/v6/render-log.txt` | — |
| Composition source | `docs/AUDIT_EVIDENCE/v6/slice-src/` | Root.tsx, render.mjs, make-envelope.mjs, measure-slice.mjs, job.json, envelope.json |
| Placeholder narration | `docs/AUDIT_EVIDENCE/v6/placeholder-narration.wav` | 576,078 bytes (12.000 s, PCM s16le 24 kHz mono) |
| Placeholder label | `docs/AUDIT_EVIDENCE/v6/placeholder-narration.label.json` | real narration: false |
| Remotion license (first 30 lines) | `docs/AUDIT_EVIDENCE/v6/remotion-license.txt` | 30 lines |

## ffprobe (real)

```
video: h264 1080x1920, r_frame_rate=30/1, nb_frames=360
audio: aac, 283 frames
format: duration=12.000000, size=326700
```

## Render time

`renderSeconds=45.51` (final render, `docs/AUDIT_EVIDENCE/v6/render-time.txt`). The first run rendered in
35.85 s but failed the action-bar check; char B's right arm reached x≈966, breaching the 130 px right
safe zone. Char B was moved from x=760 to x=720 and the slice re-rendered. This is the real iteration,
not a tolerated failure.

## Composition contents (all real, in one 12 s render)

- 2 characters (seated/gesturing char A at x=250, standing char B at x=720), two skin tones, two outfits.
- 2 backgrounds: navy open-office (0–4 s, 8–12 s) and warm meeting-room (4–8 s).
- 3 expressions: neutral, concerned, relieved.
- 3 poses: seated, standing, gesturing (raised arm).
- Mouth driven by a real per-frame RMS envelope computed from `placeholder-narration.wav` (216 loud / 112 mid / 32 quiet frames).
- BigNumber `81%`, ChartBar (Q1–Q4), SourceCard (Bureau of Labor Statistics / Job Openings and Labor Turnover Survey / 2026-12-10), CaptionTrack (3 pages).

## Pixel measurements (from decoded frames, not metadata)

| Check | Result |
| --- | --- |
| Dimensions / fps / duration / audio | 1080x1920, 30 fps, 12.000 s, has audio — PASS |
| Caption bounding box inside safe zone (top 290, bottom 420, left 60, right 130) | x 131–877, y 1340–1469 across all 12 frames — PASS (right ≤ 950, bottom ≤ 1500) |
| Caption contrast from sampled pixels (5th/95th percentile luminance in bbox) | 21.00:1 on all 12 frames, min 4.5 — PASS |
| Source card duration frame-by-frame | 96 consecutive frames = 3.20 s (frames 180–275), need ≥ 90 — PASS |
| Right 130 px / bottom 420 px strips contain background only | 0 non-background pixels on all 12 frames (max allowed 20) — PASS |
| Mouth openness vs envelope (informational) | Pearson r = 0.957, 6 distinct mouth states |

The report fails loudly: any failed check sets `pass: false` and the script exits 1 (verified during the
first run, which failed on 4 frames before the fix).

## Remotion license (NOT MIT)

`docs/AUDIT_EVIDENCE/v6/remotion-license.txt` is the real first 30 lines of
`/app/node_modules/remotion/LICENSE.md` from the pinned image. Remotion uses a **two-tier Free
License / Company License** model (free for individuals, up to 3 employees, non-profits, and
evaluation), not the MIT license. The earlier "MIT" note was wrong and is superseded by this file.
