# Machine baseline (Phase 0)

Recorded: 3 December 2026

| Item | Value |
|---|---|
| OS | Microsoft Windows 10 Home Single Language 10.0.19045 64-bit |
| CPU | 11th Gen Intel Core i5-11320H @ 3.20 GHz (4 cores / 8 threads) |
| RAM | 15.74 GB |
| GPU | Intel Iris Xe Graphics (~2 GB shared). No discrete NVIDIA GPU. TTS and render must work CPU-only. |
| Disk (C:) | ~42.9 GB free at baseline (monitor before model/weight downloads) |
| Expected project root | `<repo>/ContentWorkflow/` (override with `CONTENT_WORKFLOW_ROOT`) |
| Node.js | v22.16.0 (pinned in `.nvmrc`) |
| npm | 9.8.1 |
| Python | 3.11.9 preferred for workers (3.14.2 also present; do not use 3.14 for Kokoro until verified) |
| FFmpeg | `C:\ffmpeg\bin\ffmpeg.exe` — 2025-07-07-git-d2828ab284-full_build (gyan.dev, GPL full build) |
| ffprobe | Same gyan.dev full build |
| Verified filters | `loudnorm`, `silencedetect` present |
| `ANTHROPIC_API_KEY` | Unset at baseline — Claude live spikes are blocked until a Console key is configured |
| Docker Desktop / WSL2 | Available (Docker 29.5.3, 8 CPUs, ~8.2 GB memory). Optional workers need ~8–12 GB free disk and capped WSL2 memory. |

## Implications

- Kokoro on CPU is the correct MVP path (no CUDA).
- Remotion preview/final will be CPU-bound; keep preview resolution low (540×960).
- Do not download large model weights until disk headroom is confirmed.
- Bind any local HTTP UI to `127.0.0.1` only.
