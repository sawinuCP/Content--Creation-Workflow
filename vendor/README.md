# Vendor / pinned media runtime

## FFmpeg / ffprobe (source of truth for QC and loudness)

| Field | Value |
|---|---|
| Binary | `C:\ffmpeg\bin\ffmpeg.exe` and `ffprobe.exe` (on PATH) |
| Build | gyan.dev `full_build`, git `d2828ab284`, dated 2025-07-07 |
| License of this build | GPL (`--enable-gpl --enable-version3`) — acceptable for personal local use; re-evaluate if the app is ever distributed |
| Required filters | `loudnorm`, `silencedetect` — verified present |

Do not add ffmpeg.wasm. Do not shell-concatenate untrusted strings into ffmpeg arguments; use fixed templates.

## Remotion

Visual contract **4.0.548** lives in `packages/composition-templates`. Frames are composed with the gyan.dev FFmpeg binary above so this disk does not install a second ffmpeg/Chromium. Re-read the Remotion license before adding `@remotion/renderer`.

## Python TTS / alignment

See `python/requirements.txt`. Model weights download into `ContentWorkflow/models/` (gitignored), never into `vendor/`.
